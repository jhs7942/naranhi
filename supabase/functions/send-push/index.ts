/**
 * 상대가 남긴 소식을 휴대폰 알림으로 보내기 (Supabase Edge Function, Deno에서 돈다).
 *
 * 하는 일은 두 가지다.
 * - { notification_id }: 그 소식을 받을 폰에 푸시를 보낸다. notifications에 행이 생기면 DB 트리거가 부른다
 * - { receipts: true }: 보낸 푸시의 전달 결과를 확인한다. pg_cron이 15분마다 부른다
 *
 * 흐름: DB → x-push-key를 붙여 이 함수 → Expo 푸시 서비스 → FCM(안드로이드)·APNs(아이폰) → 폰
 * 열쇠는 DB(Vault)에만 있고, 맞는지도 DB 함수가 확인한다. 그래서 'JWT 검증'을 꺼서 배포한다.
 * 기록에는 개수와 오류 종류만 남긴다. 토큰과 이름은 남기지 않는다.
 * 관련 SQL: docs/sql/2026-12-27-send-push.sql
 */
import { createClient } from 'npm:@supabase/supabase-js@2';

import { pushText, type PushTarget } from './message.ts';

const EXPO_API = 'https://exp.host/--/api/v2/push';
/** 앱의 src/lib/push.ts(NEWS_CHANNEL)와 같아야 한다. 폰에 없는 채널이면 안드로이드가 알림을 보여 주지 않는다 */
const NEWS_CHANNEL = 'news';
/** 잠깐 막혔을 때 다시 보내기 전에 기다리는 시간 */
const RETRY_WAITS_MS = [2_000, 5_000];
const REQUEST_TIMEOUT_MS = 10_000;

/** Expo의 접수 결과(ticket)와 전달 결과(receipt). 모양이 거의 같다 */
interface ExpoResult {
  status: 'ok' | 'error';
  id?: string;
  details?: { error?: string };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** 서버 권한 키. 새 방식의 키가 있으면 쓰고, 없으면 예전 service_role 키를 쓴다. 둘 다 Supabase가 넣어 준다 */
function adminKey(): string {
  const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}') as Record<string, string>;
  return keys.default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, adminKey(), { auth: { persistSession: false, autoRefreshToken: false } });

/** Expo를 부른다. 연결 실패·429·5xx처럼 잠깐일 수 있는 오류만 다시 해 본다 */
async function callExpo<T>(path: 'send' | 'getReceipts', body: unknown): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    let reason: string;
    let temporary = true;
    try {
      const res = await fetch(`${EXPO_API}/${path}`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const result = (await res.json().catch(() => undefined)) as { data?: T; errors?: { code?: string }[] } | undefined;
      if (res.ok && result?.data) return result.data;
      reason = `${res.status} ${result?.errors?.[0]?.code ?? ''}`.trim();
      temporary = res.status === 429 || res.status >= 500;
    } catch (e) {
      reason = e instanceof Error ? e.name : 'unknown';
    }
    const wait = RETRY_WAITS_MS[attempt];
    if (!temporary || wait === undefined) throw new Error(`Expo ${path} 실패: ${reason}`);
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

/** 앱을 지웠거나 알림을 끈 폰을 지운다. 앱을 다시 켜고 알림을 허용하면 다시 등록된다 */
async function forgetDevices(tokens: string[]) {
  if (!tokens.length) return;
  const { error } = await admin.from('push_devices').delete().in('token', tokens);
  if (error) console.error('없어진 폰을 지우지 못함', error.message);
}

/** 오류 종류별 개수. DeviceNotRegistered는 흔한 일이라 따로 처리하고 여기서는 뺀다 */
function logErrors(label: string, results: ExpoResult[]) {
  const counts: Record<string, number> = {};
  for (const { status, details } of results) {
    const code = details?.error ?? 'unknown';
    if (status === 'error' && code !== 'DeviceNotRegistered') counts[code] = (counts[code] ?? 0) + 1;
  }
  if (Object.keys(counts).length) console.error(label, JSON.stringify(counts));
}

const isGone = (result: ExpoResult | undefined) => result?.status === 'error' && result.details?.error === 'DeviceNotRegistered';

async function send(targets: PushTarget[], notificationId: string) {
  const messages = targets.map((target) => {
    const { title, body, url } = pushText(target, Date.now());
    return {
      to: target.token,
      title,
      body,
      data: { url },
      sound: 'default',
      priority: 'high',
      channelId: NEWS_CHANNEL,
      // 다시 보내다 두 번 가더라도 폰에는 하나만 보이게 한다 (tag는 안드로이드, collapseId는 아이폰)
      tag: notificationId,
      collapseId: notificationId,
    };
  });
  // 접수 결과는 보낸 순서대로 온다
  const tickets = await callExpo<ExpoResult[]>('send', messages);
  logErrors('푸시 접수 오류', tickets);
  await forgetDevices(targets.filter((_, i) => isGone(tickets[i])).map((t) => t.token));

  const accepted = targets.flatMap(({ token }, i) => {
    const ticket = tickets[i];
    return ticket?.status === 'ok' && ticket.id ? [{ id: ticket.id, token }] : [];
  });
  if (accepted.length) {
    const { error } = await admin.from('push_tickets').insert(accepted);
    // 푸시는 이미 나갔으므로 실패로 돌려주지 않는다. 전달 결과만 확인하지 못한다
    if (error) console.error('접수 번호를 저장하지 못함', error.message);
  }
  return accepted.length;
}

async function checkReceipts(tickets: { id: string; token: string }[]) {
  const receipts = await callExpo<Record<string, ExpoResult>>('getReceipts', { ids: tickets.map((t) => t.id) });
  logErrors('푸시 전달 오류', Object.values(receipts));
  await forgetDevices(tickets.filter((t) => isGone(receipts[t.id])).map((t) => t.token));

  // 아직 결과가 없는 것은 남겨 두고 다음에 다시 확인한다
  const checked = tickets.filter((t) => receipts[t.id]).map((t) => t.id);
  if (checked.length) {
    const { error } = await admin.from('push_tickets').delete().in('id', checked);
    if (error) console.error('확인한 접수 번호를 지우지 못함', error.message);
  }
  return checked.length;
}

/** DB 함수가 돌려준 오류를 응답으로 바꾼다. 42501 = 열쇠가 틀림 */
function dbFailure(error: { code: string; message: string }) {
  if (error.code === '42501') return json({ error: 'invalid_key' }, 401);
  console.error('DB를 읽지 못함', error.message);
  return json({ error: 'db_failed' }, 500);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const key = req.headers.get('x-push-key');
  if (!key) return json({ error: 'missing_key' }, 401);
  const body = (await req.json().catch(() => undefined)) as { notification_id?: unknown; receipts?: unknown } | undefined;

  try {
    if (body?.receipts === true) {
      const { data, error } = await admin.rpc('take_due_push_tickets', { p_key: key });
      if (error) return dbFailure(error);
      return json({ checked: data.length ? await checkReceipts(data) : 0 });
    }
    if (typeof body?.notification_id === 'string') {
      const { data, error } = await admin.rpc('push_targets', { p_key: key, p_notification_id: body.notification_id });
      if (error) return dbFailure(error);
      return json({ sent: data.length ? await send(data as PushTarget[], body.notification_id) : 0 });
    }
    return json({ error: 'bad_request' }, 400);
  } catch (e) {
    console.error(e instanceof Error ? e.message : '알 수 없는 오류');
    return json({ error: 'push_failed' }, 502);
  }
});
