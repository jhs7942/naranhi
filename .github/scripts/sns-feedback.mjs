#!/usr/bin/env node
/*
 * 나란히 공식 Threads·Instagram 계정에 달린 답글·댓글을 모아 Notion "피드백 인박스"에 기록한다.
 * .github/workflows/sns-feedback.yml 이 매시간 실행한다.
 *
 *   node sns-feedback.mjs check            토큰·API 연결만 확인하고 개수만 출력 (PR에서 실행)
 *   node sns-feedback.mjs fetch <out.json> Notion에 아직 없는 새 글만 골라 파일로 저장
 *   node sns-feedback.mjs write <items.json> <labels.json>  Claude 분류 결과와 합쳐 Notion에 기록
 *
 * 저장소가 공개라서 Actions 로그도 공개다. 글 내용·작성자 아이디는 절대 로그에 찍지 않고, 개수만 찍는다.
 *
 * 환경 변수: META_THREADS_TOKEN, META_IG_TOKEN, IG_USER_ID, NOTION_TOKEN, NOTION_DATABASE_ID
 */
import { readFileSync, writeFileSync } from 'node:fs';

const THREADS = 'https://graph.threads.net/v1.0';
const IG_LOGIN = 'https://graph.instagram.com/v23.0';
const FB_GRAPH = 'https://graph.facebook.com/v23.0';
const NOTION = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';

/** 최근 며칠 안에 올린 게시물의 답글만 본다 */
const POST_WINDOW_DAYS = 30;
/** 한 번에 분류할 최대 개수. 남은 글은 다음 실행에서 처리한다 */
const MAX_ITEMS = 40;

const env = (name) => process.env[name]?.trim() || undefined;
const since = Date.now() - POST_WINDOW_DAYS * 24 * 60 * 60 * 1000;

/** 토큰이 오류 메시지에 섞여 로그에 남지 않도록 응답 본문은 코드·메시지만 남긴다 */
async function getJson(url, label) {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const e = body.error ?? {};
    throw new Error(`${label} 실패 (HTTP ${res.status}${e.code ? `, code ${e.code}` : ''}): ${e.message ?? '응답 없음'}`);
  }
  return body;
}

/** 커서 페이징을 따라가며 data를 모은다. 최대 pages 쪽까지 */
async function paged(firstUrl, label, pages = 5) {
  const out = [];
  let url = firstUrl;
  for (let i = 0; url && i < pages; i++) {
    const body = await getJson(url, label);
    out.push(...(body.data ?? []));
    url = body.paging?.next;
  }
  return out;
}

const withToken = (url, token) => `${url}${url.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token)}`;

// ---------- Threads ----------

async function fetchThreads(token) {
  const me = await getJson(withToken(`${THREADS}/me?fields=id,username`, token), 'Threads 내 계정');
  const posts = await paged(withToken(`${THREADS}/me/threads?fields=id,timestamp,permalink&limit=50`, token), 'Threads 게시물 목록', 3);
  const recent = posts.filter((p) => Date.parse(p.timestamp) >= since);
  const items = [];
  for (const post of recent) {
    const replies = await paged(
      withToken(`${THREADS}/${post.id}/conversation?fields=id,text,username,timestamp,permalink,is_reply_owned_by_me&limit=100`, token),
      'Threads 답글',
    );
    for (const r of replies) {
      if (r.is_reply_owned_by_me || r.username === me.username || !r.text) continue;
      items.push({ key: `threads:${r.id}`, channel: 'Threads', text: r.text, author: r.username ?? '', time: r.timestamp, url: r.permalink ?? post.permalink });
    }
  }
  return { posts: recent.length, items };
}

// ---------- Instagram ----------

/** Instagram 로그인 토큰이면 graph.instagram.com, 비즈니스(Facebook) 토큰이면 graph.facebook.com을 쓴다 */
async function instagramBase(token) {
  try {
    const me = await getJson(withToken(`${IG_LOGIN}/me?fields=user_id,username`, token), 'Instagram 내 계정');
    return { base: IG_LOGIN, userId: me.user_id ?? me.id, username: me.username };
  } catch (first) {
    const userId = env('IG_USER_ID');
    if (!userId) throw first;
    const me = await getJson(withToken(`${FB_GRAPH}/${userId}?fields=id,username`, token), 'Instagram 내 계정 (Facebook Graph)');
    return { base: FB_GRAPH, userId: me.id, username: me.username };
  }
}

async function fetchInstagram(token) {
  const { base, userId, username } = await instagramBase(token);
  const media = await paged(withToken(`${base}/${userId}/media?fields=id,timestamp,permalink,comments_count&limit=50`, token), 'Instagram 게시물 목록', 3);
  const recent = media.filter((m) => Date.parse(m.timestamp) >= since);
  const items = [];
  const push = (c, permalink) => {
    if (!c.text || c.username === username) return;
    items.push({ key: `instagram:${c.id}`, channel: 'Instagram', text: c.text, author: c.username ?? '', time: c.timestamp, url: permalink });
  };
  for (const m of recent) {
    if (m.comments_count === 0) continue;
    const comments = await paged(
      withToken(`${base}/${m.id}/comments?fields=id,text,username,timestamp,replies{id,text,username,timestamp}&limit=50`, token),
      'Instagram 댓글',
    );
    for (const c of comments) {
      push(c, m.permalink);
      for (const r of c.replies?.data ?? []) push(r, m.permalink);
    }
  }
  return { posts: recent.length, items, host: base === IG_LOGIN ? 'graph.instagram.com' : 'graph.facebook.com' };
}

// ---------- Notion ----------

async function notion(path, method, token, body) {
  const res = await fetch(`${NOTION}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Notion-Version': NOTION_VERSION, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Notion ${path} 실패 (HTTP ${res.status}): ${json.code ?? ''} ${json.message ?? ''}`);
  return json;
}

/** 인박스에 이미 있는 원문 ID 모음 */
async function knownKeys(token, dbId) {
  const keys = new Set();
  let cursor;
  do {
    const page = await notion(`/databases/${dbId}/query`, 'POST', token, { page_size: 100, start_cursor: cursor });
    for (const row of page.results) {
      const t = row.properties?.['원문 ID']?.rich_text?.map((r) => r.plain_text).join('');
      if (t) keys.add(t);
    }
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  return keys;
}

const rich = (s) => [{ type: 'text', text: { content: String(s ?? '').slice(0, 1900) } }];

const KINDS = ['버그', '기능 요청', '불편 사항', '질문', '칭찬', '스팸·무관'];
const SEVERITIES = ['높음', '보통', '낮음'];
const SCREENS = ['로그인', '커플 연결', '홈', '기록', '사진', '일정', '위시리스트', '알림', '설정', '기타'];

function pageFor(dbId, item, label) {
  const kind = KINDS.includes(label?.kind) ? label.kind : undefined;
  const severity = SEVERITIES.includes(label?.severity) ? label.severity : undefined;
  const screens = (label?.screens ?? []).filter((s) => SCREENS.includes(s));
  return {
    parent: { database_id: dbId },
    properties: {
      요약: { title: rich(label?.summary || item.text.slice(0, 60)) },
      ...(kind ? { 종류: { select: { name: kind } } } : {}),
      ...(severity ? { 심각도: { select: { name: severity } } } : {}),
      '관련 화면': { multi_select: screens.map((name) => ({ name })) },
      채널: { select: { name: item.channel } },
      원문: { rich_text: rich(item.text) },
      작성자: { rich_text: rich(item.author) },
      ...(item.time ? { '작성 시각': { date: { start: new Date(item.time).toISOString() } } } : {}),
      ...(item.url ? { '원문 링크': { url: item.url } } : {}),
      묶음: { rich_text: rich(label?.group ?? '') },
      '답글 초안': { rich_text: rich(label?.reply ?? '') },
      '원문 ID': { rich_text: rich(item.key) },
    },
  };
}

// ---------- 명령 ----------

async function collect() {
  const results = { items: [], report: [] };
  const sources = [
    ['Threads', env('META_THREADS_TOKEN'), fetchThreads],
    ['Instagram', env('META_IG_TOKEN'), fetchInstagram],
  ];
  let failed = false;
  for (const [name, token, fn] of sources) {
    if (!token) {
      results.report.push(`- ${name}: 토큰 없음 (건너뜀)`);
      continue;
    }
    try {
      const r = await fn(token);
      results.items.push(...r.items);
      results.report.push(`- ${name}: 최근 ${POST_WINDOW_DAYS}일 게시물 ${r.posts}개, 답글·댓글 ${r.items.length}개${r.host ? ` (${r.host})` : ''}`);
    } catch (e) {
      failed = true;
      results.report.push(`- ${name}: ❌ ${e.message}`);
    }
  }
  return { ...results, failed };
}

function summary(lines) {
  const text = lines.join('\n');
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`, { flag: 'a' });
}

const [cmd, ...args] = process.argv.slice(2);

if (cmd === 'check') {
  const { report, failed } = await collect();
  summary(['## SNS 피드백 연결 확인', ...report]);
  if (failed) process.exit(1);
} else if (cmd === 'fetch') {
  const notionToken = env('NOTION_TOKEN');
  const dbId = env('NOTION_DATABASE_ID');
  if (!notionToken || !dbId) {
    console.error('::error::NOTION_TOKEN 시크릿 또는 NOTION_DATABASE_ID가 없습니다.');
    process.exit(1);
  }
  const { items, report, failed } = await collect();
  const known = await knownKeys(notionToken, dbId);
  const fresh = items
    .filter((i) => !known.has(i.key))
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time))
    .slice(0, MAX_ITEMS);
  writeFileSync(args[0], JSON.stringify(fresh.map((i, n) => ({ n, ...i })), null, 1));
  summary(['## SNS 피드백 수집', ...report, `- 새로 분류할 글: ${fresh.length}개 (최대 ${MAX_ITEMS}개씩)`]);
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `count=${fresh.length}\n`, { flag: 'a' });
  if (failed && fresh.length === 0) process.exit(1);
} else if (cmd === 'write') {
  const notionToken = env('NOTION_TOKEN');
  const dbId = env('NOTION_DATABASE_ID');
  const items = JSON.parse(readFileSync(args[0], 'utf8'));
  let labels = [];
  try {
    labels = JSON.parse(readFileSync(args[1], 'utf8')).labels ?? [];
  } catch {
    console.error('::warning::Claude 분류 결과를 읽지 못했습니다. 분류 없이 원문만 기록합니다.');
  }
  const byN = new Map(labels.map((l) => [l.n, l]));
  let ok = 0;
  for (const item of items) {
    await notion('/pages', 'POST', notionToken, pageFor(dbId, item, byN.get(item.n)));
    ok++;
  }
  summary([`- Notion에 기록: ${ok}개 (분류됨 ${items.filter((i) => byN.has(i.n)).length}개)`]);
} else {
  console.error('사용법: node .github/scripts/sns-feedback.mjs <check|fetch <out>|write <items> <labels>>');
  process.exit(2);
}
