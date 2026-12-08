import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';

import { createSchedule, createSettingsStore, createWishlist } from '../mock/mockRepositories';
import type { Repositories } from '../repositories';
import type { Couple, DateKey, DiaryEntry, InviteStatus, Member, MemberId, NewDiaryEntry } from '../types';

/** 앱의 두 자리. 커플에 먼저 들어온 사람이 첫 자리다 */
const SLOTS: MemberId[] = ['seo', 'do'];
/** 화면이 포커스될 때마다 서버를 부르지 않도록, 이 시간 안에는 기기 저장소만 읽는다 */
const SYNC_INTERVAL_MS = 10_000;
/** 네트워크가 느릴 때 화면이 멈추지 않도록 동기화를 기다리는 최대 시간 */
const SYNC_WAIT_MS = 5_000;

type OutboxItem =
  | { op: 'createEntry'; entryId: string; date: DateKey; body: string; createdAt: string }
  | { op: 'setHeart'; entryId: string; on: boolean };

interface CoupleCache {
  couple: Couple;
  /** 사용자 uuid → 자리 */
  slotByUser: Record<string, MemberId>;
}

interface SavedBirthday {
  date: DateKey;
  /** 서버에 올렸는지 */
  sent: boolean;
}

interface MemberRow {
  couple_id: string;
  user_id: string;
  joined_at: string;
}
interface ProfileRow {
  id: string;
  name: string;
  initial: string;
}
interface EntryRow {
  id: string;
  author_id: string;
  date: string;
  body: string;
  created_at: string;
}
interface HeartRow {
  entry_id: string;
  user_id: string;
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function byNewest(a: DiaryEntry, b: DiaryEntry) {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return a.createdAt < b.createdAt ? -1 : 1; // 같은 날은 먼저 쓴 글이 위
}

function fail(what: string, error: { message: string } | null): asserts error is null {
  if (error) throw new Error(`${what}: ${error.message}`);
}

/**
 * Supabase에 연결된 저장소.
 * - 일기는 기기(AsyncStorage)에 먼저 쓰고 outbox로 서버에 올린다. 네트워크가 없어도 쓰기는 성공한다.
 * - 받아 올 때는 커플의 일기와 하트를 통째로 다시 읽는다. 올리지 못한 글은 기기에 그대로 둔다.
 * - 사진·일정·위시리스트는 아직 서버에 연결하지 않았다. 빈 상태로 시작하고 기기 안에서만 동작한다.
 */
export function createSupabaseRepositories(client: SupabaseClient, userId: string): Repositories {
  // 계정마다 따로 저장한다. 다른 계정으로 로그인해도 섞이지 않는다
  const KEY_COUPLE = `naranhi/u/${userId}/couple`;
  const KEY_ENTRIES = `naranhi/u/${userId}/diary/entries`;
  const KEY_OUTBOX = `naranhi/u/${userId}/sync/outbox`;
  const KEY_BIRTHDAY = `naranhi/u/${userId}/birthday`;

  let lastSyncAt = 0;
  let running: Promise<void> | undefined;

  async function fetchCouple(): Promise<CoupleCache> {
    // 권한 규칙이 내 커플의 구성원만 돌려준다
    const members = await client.from('couple_members').select('couple_id,user_id,joined_at').is('left_at', null).order('joined_at');
    fail('커플 구성원', members.error);
    const rows = (members.data ?? []) as MemberRow[];
    const mine = rows.find((r) => r.user_id === userId);
    if (!mine) throw new Error('커플 정보를 찾지 못했어요');
    const inCouple = rows.filter((r) => r.couple_id === mine.couple_id).slice(0, SLOTS.length);

    const [coupleRes, profileRes] = await Promise.all([
      client.from('couples').select('id,start_date').eq('id', mine.couple_id).single(),
      client.from('profiles').select('id,name,initial').in('id', inCouple.map((r) => r.user_id)),
    ]);
    fail('커플', coupleRes.error);
    fail('프로필', profileRes.error);
    const profiles = (profileRes.data ?? []) as ProfileRow[];

    const slotByUser: Record<string, MemberId> = {};
    const list: Member[] = inCouple.map((row, i) => {
      slotByUser[row.user_id] = SLOTS[i];
      const profile = profiles.find((p) => p.id === row.user_id);
      return { id: SLOTS[i], name: profile?.name ?? '사용자', initial: profile?.initial ?? '사' };
    });
    const couple: Couple = {
      id: mine.couple_id,
      members: list,
      startDate: (coupleRes.data as { start_date: string | null }).start_date ?? undefined,
      meId: slotByUser[userId],
    };
    const cache: CoupleCache = { couple, slotByUser };
    await AsyncStorage.setItem(KEY_COUPLE, JSON.stringify(cache));
    return cache;
  }

  /** 서버에서 읽고, 안 되면 마지막으로 읽어 둔 값을 쓴다 */
  async function loadCouple(): Promise<CoupleCache> {
    try {
      return await fetchCouple();
    } catch (error) {
      const cached = await readJson<CoupleCache | null>(KEY_COUPLE, null);
      if (cached) return cached;
      throw error;
    }
  }

  async function pushOutbox(coupleId: string) {
    const outbox = await readJson<OutboxItem[]>(KEY_OUTBOX, []);
    let sent = 0;
    try {
      for (const item of outbox) {
        if (item.op === 'createEntry') {
          // 같은 글을 다시 올려도 (author_id, client_id) 유일 제약으로 한 행만 남는다
          const { error } = await client.from('diary_entries').upsert(
            { id: item.entryId, client_id: item.entryId, couple_id: coupleId, author_id: userId, date: item.date, body: item.body, created_at: item.createdAt },
            { onConflict: 'author_id,client_id', ignoreDuplicates: true },
          );
          fail('일기 올리기', error);
        } else if (item.on) {
          const { error } = await client
            .from('diary_hearts')
            .upsert({ entry_id: item.entryId, user_id: userId, couple_id: coupleId }, { onConflict: 'entry_id,user_id', ignoreDuplicates: true });
          fail('하트 올리기', error);
        } else {
          const { error } = await client.from('diary_hearts').delete().eq('entry_id', item.entryId).eq('user_id', userId);
          fail('하트 지우기', error);
        }
        sent += 1;
      }
    } finally {
      // 올린 만큼만 지운다. 그 사이에 새로 쌓인 항목은 뒤에 남는다
      if (sent > 0) {
        const latest = await readJson<OutboxItem[]>(KEY_OUTBOX, []);
        await AsyncStorage.setItem(KEY_OUTBOX, JSON.stringify(latest.slice(sent)));
      }
    }
  }

  async function pull(slotByUser: Record<string, MemberId>) {
    const [entryRes, heartRes] = await Promise.all([
      client.from('diary_entries').select('id,author_id,date,body,created_at'),
      client.from('diary_hearts').select('entry_id,user_id'),
    ]);
    fail('일기 받기', entryRes.error);
    fail('하트 받기', heartRes.error);
    const hearts = (heartRes.data ?? []) as HeartRow[];
    const remote: DiaryEntry[] = ((entryRes.data ?? []) as EntryRow[]).flatMap((row) => {
      const authorId = slotByUser[row.author_id];
      if (!authorId) return []; // 구성원 정보가 아직 갱신되지 않은 글. 다음 동기화 때 보인다
      const heartedBy = hearts.filter((h) => h.entry_id === row.id).flatMap((h) => slotByUser[h.user_id] ?? []);
      return [{ id: row.id, date: row.date, authorId, body: row.body, createdAt: row.created_at, photoIds: [], heartedBy, syncState: 'synced' as const }];
    });

    // 아직 올리지 못한 글과, 올리지 못한 하트 변경은 기기 쪽 상태를 유지한다
    const [local, outbox] = await Promise.all([readJson<DiaryEntry[]>(KEY_ENTRIES, []), readJson<OutboxItem[]>(KEY_OUTBOX, [])]);
    const remoteIds = new Set(remote.map((e) => e.id));
    const pendingIds = new Set(outbox.filter((i) => i.op === 'createEntry').map((i) => i.entryId));
    const unsent = local.filter((e) => pendingIds.has(e.id) && !remoteIds.has(e.id));
    const me = slotByUser[userId];
    const merged = [...remote, ...unsent].map((entry) => {
      const change = outbox.findLast((i) => i.op === 'setHeart' && i.entryId === entry.id);
      if (!change || change.op !== 'setHeart') return entry;
      const others = entry.heartedBy.filter((m) => m !== me);
      return { ...entry, heartedBy: change.on ? [...others, me] : others };
    });
    await AsyncStorage.setItem(KEY_ENTRIES, JSON.stringify(merged));
  }

  /** outbox를 먼저 올리고 받아 온다. 동시에 한 번만 돈다 */
  function sync(): Promise<void> {
    running ??= (async () => {
      try {
        const { couple, slotByUser } = await fetchCouple();
        await pushOutbox(couple.id);
        await pull(slotByUser);
        lastSyncAt = Date.now();
      } finally {
        running = undefined;
      }
    })();
    return running;
  }

  /** 동기화를 시도하되 실패하거나 오래 걸려도 화면은 기기 저장소로 계속 간다 */
  async function syncQuietly(force = false) {
    if (!force && Date.now() - lastSyncAt < SYNC_INTERVAL_MS) return;
    const wait = new Promise<void>((resolve) => setTimeout(resolve, SYNC_WAIT_MS));
    await Promise.race([sync().catch(() => undefined), wait]);
  }

  async function localEntries(): Promise<DiaryEntry[]> {
    return (await readJson<DiaryEntry[]>(KEY_ENTRIES, [])).sort(byNewest);
  }

  async function enqueue(change: (outbox: OutboxItem[]) => OutboxItem[], entries: DiaryEntry[]) {
    const outbox = await readJson<OutboxItem[]>(KEY_OUTBOX, []);
    // 글과 outbox를 한 번에 쓴다
    await AsyncStorage.multiSet([
      [KEY_ENTRIES, JSON.stringify(entries)],
      [KEY_OUTBOX, JSON.stringify(change(outbox))],
    ]);
  }

  /** 기기에만 있는 생일을 서버에 올린다. 서버에 생일 칸이 아직 없거나 연결이 안 되면 다음 실행 때 다시 올린다 */
  async function pushBirthday() {
    const saved = await readJson<SavedBirthday | null>(KEY_BIRTHDAY, null);
    if (!saved || saved.sent) return;
    const { error } = await client.from('profiles').update({ birthday: saved.date }).eq('id', userId);
    if (error) return;
    // 올리는 사이에 다시 바꿨으면 그 값은 아직 올라가지 않은 것으로 둔다
    const latest = await readJson<SavedBirthday | null>(KEY_BIRTHDAY, null);
    if (latest?.date === saved.date) await AsyncStorage.setItem(KEY_BIRTHDAY, JSON.stringify({ date: saved.date, sent: true }));
  }

  return {
    couple: {
      async getMyBirthday() {
        const saved = await readJson<SavedBirthday | null>(KEY_BIRTHDAY, null);
        if (saved) {
          pushBirthday().catch(() => undefined);
          return saved.date;
        }
        // 다른 기기에서 넣었을 수 있다. 서버에 생일 칸이 아직 없으면 오류가 나므로 없는 것으로 본다
        const { data, error } = await client.from('profiles').select('birthday').eq('id', userId).maybeSingle();
        if (error) return undefined;
        return (data as { birthday: string | null } | null)?.birthday ?? undefined;
      },
      async setBirthday(date) {
        await AsyncStorage.setItem(KEY_BIRTHDAY, JSON.stringify({ date, sent: false }));
        pushBirthday().catch(() => undefined);
      },
      getCouple: async () => (await loadCouple()).couple,
      async setStartDate(date) {
        const { couple } = await loadCouple();
        const { error } = await client.from('couples').update({ start_date: date }).eq('id', couple.id);
        fail('처음 만난 날 저장', error);
      },
      async getInvite(options) {
        const { data, error } = await client.rpc('create_invite', { p_sent_via: options?.sentVia ?? null, p_renew: options?.renew ?? false });
        fail('초대 코드', error);
        const row = data as { code: string; expires_at: string };
        return { code: row.code, expiresAt: row.expires_at };
      },
      async previewInvite(code) {
        let { data, error } = await client.rpc('preview_invite_with_date', { p_code: code });
        // 서버 수정(docs/sql/2026-12-09-couple-connect.sql) 전이면 새 함수가 없다. 날짜 없이 기존 함수를 쓴다
        if (error?.code === 'PGRST202') ({ data, error } = await client.rpc('preview_invite', { p_code: code }));
        fail('코드 확인', error);
        const row = (data as { status: InviteStatus; inviter_name: string | null; start_date?: string | null }[])[0];
        return { status: row?.status ?? 'not_found', inviterName: row?.inviter_name ?? undefined, startDate: row?.start_date ?? undefined };
      },
      async redeemInvite(code) {
        const { data, error } = await client.rpc('redeem_invite', { p_code: code });
        fail('연결', error);
        const status = (data as { status: InviteStatus }[])[0]?.status ?? 'not_found';
        // 연결되면 내 커플이 바뀐다. 다음 읽기에서 바로 다시 받아 온다
        if (status === 'connected') lastSyncAt = 0;
        return status;
      },
      async cancelInvite() {
        const { error } = await client.rpc('cancel_invite');
        fail('초대 취소', error);
      },
    },
    diary: {
      async listEntries() {
        await syncQuietly();
        return localEntries();
      },
      async listEntriesByDate(date) {
        await syncQuietly();
        return (await localEntries()).filter((e) => e.date === date);
      },
      async createEntry(input: NewDiaryEntry) {
        const created: DiaryEntry = {
          id: Crypto.randomUUID(),
          date: input.date,
          authorId: input.authorId,
          body: input.body,
          createdAt: new Date().toISOString(),
          photoIds: [],
          heartedBy: [],
          syncState: 'pending',
        };
        const local = await readJson<DiaryEntry[]>(KEY_ENTRIES, []);
        await enqueue(
          (outbox) => [...outbox, { op: 'createEntry', entryId: created.id, date: created.date, body: created.body, createdAt: created.createdAt }],
          [...local, created],
        );
        await syncQuietly(true);
        return (await localEntries()).find((e) => e.id === created.id) ?? created;
      },
      async toggleHeart(entryId, memberId) {
        const local = await readJson<DiaryEntry[]>(KEY_ENTRIES, []);
        const target = local.find((e) => e.id === entryId);
        if (!target) throw new Error(`entry not found: ${entryId}`);
        const on = !target.heartedBy.includes(memberId);
        const updated: DiaryEntry = { ...target, heartedBy: on ? [...target.heartedBy, memberId] : target.heartedBy.filter((m) => m !== memberId) };
        await enqueue(
          // 같은 글의 하트 변경은 마지막 상태만 남긴다
          (outbox) => [...outbox.filter((i) => !(i.op === 'setHeart' && i.entryId === entryId)), { op: 'setHeart', entryId, on }],
          local.map((e) => (e.id === entryId ? updated : e)),
        );
        await syncQuietly(true);
        return (await localEntries()).find((e) => e.id === entryId) ?? updated;
      },
    },
    photos: {
      listPhotos: async () => [],
      getPhoto: async () => undefined,
      // TODO(4단계): 서버에 글귀 칸(caption, caption_by)이 생기면 연결한다. 지금은 사진이 없어 불릴 일이 없다
      setCaption: async () => {
        throw new Error('사진이 아직 서버에 연결되지 않았어요');
      },
    },
    schedule: createSchedule([]),
    wishlist: createWishlist([]),
    settings: createSettingsStore(),
  };
}
