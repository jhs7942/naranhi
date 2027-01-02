import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';

import { isCaptionLocked } from '@/lib/caption';
import { toggleHeartedBy } from '@/lib/heart';
import { toKey } from '@/lib/date';
import { pendingPhotoFile, pendingPhotoUri, readPendingPhoto, removePendingPhoto } from '@/lib/photoFile';
import { emitDataChanged } from '../changes';
import { createSettingsStore } from '../mock/mockRepositories';
import { applyEntryEdit, type Repositories } from '../repositories';
import type { Couple, DateKey, DiaryEntry, FourCutLayout, InviteStatus, Member, MemberId, NewDiaryEntry, Photo, PhotoKind } from '../types';
import { createSupabaseLeague } from './supabaseLeague';
import { createSupabaseQuiz } from './supabaseQuiz';
import { createSupabaseShared } from './supabaseShared';

/** 앱의 두 자리. 커플에 먼저 들어온 사람이 첫 자리다 */
const SLOTS: MemberId[] = ['seo', 'do'];
/** 화면이 포커스될 때마다 서버를 부르지 않도록, 이 시간 안에는 기기 저장소만 읽는다 */
const SYNC_INTERVAL_MS = 10_000;
/** 네트워크가 느릴 때 화면이 멈추지 않도록 동기화를 기다리는 최대 시간 */
const SYNC_WAIT_MS = 5_000;
/** 비공개 사진을 볼 수 있는 주소의 유효 시간. 절반이 지나면 새로 받는다 */
const PHOTO_URL_SECONDS = 24 * 3600;

/** 기기에 기억하는 사진. 화면에 줄 때 source를 만들어 붙인다 */
type LocalPhoto = Omit<Photo, 'source'> & {
  /** 서버 보관함 안의 경로 */
  path: string;
  /** 아직 올리지 않은 사진의 기기 파일 이름 */
  file?: string;
  url?: string;
  /** url을 받은 시각 */
  urlAt?: number;
};

type OutboxItem =
  | { op: 'createEntry'; entryId: string; date: DateKey; body: string; createdAt: string; photoIds?: string[] }
  | { op: 'addPhoto'; entryId?: undefined; photo: LocalPhoto }
  | { op: 'updateEntry'; entryId: string; body?: string; removedPhotoIds?: string[] }
  | { op: 'deleteEntry'; entryId: string }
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
  /** 서버에 생일 칸이 생기기 전에는 없다 */
  birthday?: string | null;
}
interface PhotoRow {
  id: string;
  uploaded_by: string;
  storage_path: string;
  width: number;
  height: number;
  taken_on: string;
  kind: PhotoKind;
  four_cut_layout: FourCutLayout | null;
  favorite: boolean;
  created_at: string;
  /** 아래 셋은 docs/sql/2026-12-09-shared-content.sql 적용 뒤에 생긴다 */
  caption?: string | null;
  caption_by?: string | null;
  wish_id?: string | null;
}
interface EntryPhotoRow {
  entry_id: string;
  photo_id: string;
  position: number;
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
 * - 사진도 기기에 먼저 저장하고 outbox로 올린다. 글귀·별표·삭제는 서버에 바로 한다.
 * - 일정·위시리스트·알림은 supabaseShared.ts에 있다.
 */
export function createSupabaseRepositories(client: SupabaseClient, userId: string): Repositories {
  // 계정마다 따로 저장한다. 다른 계정으로 로그인해도 섞이지 않는다
  const KEY_COUPLE = `naranhi/u/${userId}/couple`;
  const KEY_ENTRIES = `naranhi/u/${userId}/diary/entries`;
  const KEY_PHOTOS = `naranhi/u/${userId}/photos`;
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
      client.from('profiles').select('*').in('id', inCouple.map((r) => r.user_id)),
    ]);
    fail('커플', coupleRes.error);
    fail('프로필', profileRes.error);
    const profiles = (profileRes.data ?? []) as ProfileRow[];

    const slotByUser: Record<string, MemberId> = {};
    const list: Member[] = inCouple.map((row, i) => {
      slotByUser[row.user_id] = SLOTS[i];
      const profile = profiles.find((p) => p.id === row.user_id);
      return { id: SLOTS[i], name: profile?.name ?? '사용자', initial: profile?.initial ?? '사', birthday: profile?.birthday ?? undefined };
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

  /** 파일을 먼저 올리고 사진 행을 만든다. 중간에 끊겨도 다시 하면 이어진다 */
  async function pushPhoto(coupleId: string, photo: LocalPhoto) {
    const bytes = photo.file ? await readPendingPhoto(photo.file) : undefined;
    if (!bytes) return; // 기기에서 파일이 사라졌다. 여기서 멈추면 뒤의 글까지 못 올라가므로 넘어간다
    const uploaded = await client.storage.from('photos').upload(photo.path, bytes, { contentType: 'image/jpeg' });
    // 409 = 지난번에 파일까지는 올라갔다
    const status = (uploaded.error as { statusCode?: string | number } | null)?.statusCode;
    if (String(status) !== '409') fail('사진 올리기', uploaded.error);
    const { error } = await client.from('photos').upsert(
      {
        id: photo.id,
        couple_id: coupleId,
        uploaded_by: userId,
        storage_path: photo.path,
        width: photo.width,
        height: photo.height,
        taken_on: photo.takenOn,
        kind: photo.kind,
        four_cut_layout: photo.fourCutLayout ?? null,
        created_at: photo.createdAt,
      },
      { onConflict: 'id', ignoreDuplicates: true },
    );
    fail('사진 저장', error);
    // 위시 칸은 서버 수정 뒤에 생긴다. 잇지 못해도 사진은 남긴다
    if (photo.wishId) await client.from('photos').update({ wish_id: photo.wishId }).eq('id', photo.id);
  }

  async function pushOutbox(coupleId: string) {
    const outbox = await readJson<OutboxItem[]>(KEY_OUTBOX, []);
    let sent = 0;
    try {
      while (sent < outbox.length) {
        const item = outbox[sent];
        if (item.op === 'addPhoto') {
          // 일기 연결보다 사진이 먼저 올라가야 한다. 연속한 사진만 세 장까지 병렬로 올린다.
          const batch: LocalPhoto[] = [];
          for (const pending of outbox.slice(sent, sent + 3)) {
            if (pending.op !== 'addPhoto') break;
            batch.push(pending.photo);
          }
          const results = await Promise.allSettled(batch.map((p) => pushPhoto(coupleId, p)));
          for (const result of results) {
            if (result.status === 'rejected') throw result.reason;
            sent++;
          }
          continue;
        } else if (item.op === 'createEntry') {
          // 같은 글을 다시 올려도 (author_id, client_id) 유일 제약으로 한 행만 남는다
          const { error } = await client.from('diary_entries').upsert(
            { id: item.entryId, client_id: item.entryId, couple_id: coupleId, author_id: userId, date: item.date, body: item.body, created_at: item.createdAt },
            { onConflict: 'author_id,client_id', ignoreDuplicates: true },
          );
          fail('일기 올리기', error);
          if (item.photoIds?.length) {
            const links = item.photoIds.map((photo_id, position) => ({ entry_id: item.entryId, photo_id, couple_id: coupleId, position }));
            const options = { onConflict: 'entry_id,photo_id', ignoreDuplicates: true };
            const result = await client.from('diary_entry_photos').upsert(links, options);
            if (result.error?.code === '23503') {
              // 그사이 지워진 사진만 건너뛴다.
              for (const link of links) {
                const single = await client.from('diary_entry_photos').upsert(link, options);
                if (single.error?.code !== '23503') fail('사진 잇기', single.error);
              }
            } else fail('사진 잇기', result.error);
          }
        } else if (item.op === 'updateEntry') {
          if (item.body !== undefined) {
            const { error } = await client.from('diary_entries').update({ body: item.body }).eq('id', item.entryId).eq('author_id', userId);
            fail('일기 고치기', error);
          }
          if (item.removedPhotoIds?.length) {
            const { error } = await client.from('diary_entry_photos').delete()
              .eq('entry_id', item.entryId).eq('couple_id', coupleId).in('photo_id', item.removedPhotoIds);
            fail('일기에서 사진 빼기', error);
          }
        } else if (item.op === 'deleteEntry') {
          const { error } = await client.from('diary_entries').delete().eq('id', item.entryId).eq('author_id', userId);
          fail('일기 지우기', error);
        } else if (item.on) {
          const { error } = await client
            .from('diary_hearts')
            .upsert({ entry_id: item.entryId, user_id: userId, couple_id: coupleId }, { onConflict: 'entry_id,user_id', ignoreDuplicates: true });
          // 그사이 상대가 글을 지웠으면 하트를 달 곳이 없다. 여기서 멈추면 뒤의 글까지 못 올라가므로 넘어간다
          if (error?.code !== '23503') fail('하트 올리기', error);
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
    const [entryRes, heartRes, photoRes, linkRes] = await Promise.all([
      client.from('diary_entries').select('id,author_id,date,body,created_at'),
      client.from('diary_hearts').select('entry_id,user_id'),
      client.from('photos').select('*'),
      client.from('diary_entry_photos').select('entry_id,photo_id,position').order('position'),
    ]);
    fail('일기 받기', entryRes.error);
    fail('하트 받기', heartRes.error);
    fail('사진 받기', photoRes.error);
    fail('사진 연결 받기', linkRes.error);
    await savePhotos((photoRes.data ?? []) as PhotoRow[], slotByUser);
    const photoIdsByEntry = new Map<string, string[]>();
    for (const link of (linkRes.data ?? []) as EntryPhotoRow[]) photoIdsByEntry.set(link.entry_id, [...(photoIdsByEntry.get(link.entry_id) ?? []), link.photo_id]);
    const hearts = (heartRes.data ?? []) as HeartRow[];
    const remote: DiaryEntry[] = ((entryRes.data ?? []) as EntryRow[]).flatMap((row) => {
      const authorId = slotByUser[row.author_id];
      if (!authorId) return []; // 구성원 정보가 아직 갱신되지 않은 글. 다음 동기화 때 보인다
      const heartedBy = hearts.filter((h) => h.entry_id === row.id).flatMap((h) => slotByUser[h.user_id] ?? []);
      return [{ id: row.id, date: row.date, authorId, body: row.body, createdAt: row.created_at, photoIds: photoIdsByEntry.get(row.id) ?? [], heartedBy, syncState: 'synced' as const }];
    });

    // 아직 올리지 못한 글과, 올리지 못한 수정·삭제·하트 변경은 기기 쪽 상태를 유지한다
    const [local, outbox] = await Promise.all([readJson<DiaryEntry[]>(KEY_ENTRIES, []), readJson<OutboxItem[]>(KEY_OUTBOX, [])]);
    const remoteIds = new Set(remote.map((e) => e.id));
    const pendingIds = new Set(outbox.filter((i) => i.op === 'createEntry').map((i) => i.entryId));
    const unsent = local.filter((e) => pendingIds.has(e.id) && !remoteIds.has(e.id));
    const me = slotByUser[userId];
    const deletedIds = new Set(outbox.filter((i) => i.op === 'deleteEntry').map((i) => i.entryId));
    const merged = [...remote, ...unsent].filter((e) => !deletedIds.has(e.id)).map((original) => {
      let entry = original;
      for (const edit of outbox) {
        if (edit.op === 'updateEntry' && edit.entryId === entry.id) entry = applyEntryEdit(entry, edit.body, edit.removedPhotoIds);
      }
      const change = outbox.findLast((i) => i.op === 'setHeart' && i.entryId === entry.id);
      if (!change || change.op !== 'setHeart') return entry;
      const others = entry.heartedBy.filter((m) => m !== me);
      return { ...entry, heartedBy: change.on ? [...others, me] : others };
    });
    await AsyncStorage.setItem(KEY_ENTRIES, JSON.stringify(merged));
  }

  /** 서버의 사진 목록을 기기에 저장한다. 비공개 보관함이라 볼 수 있는 주소를 함께 받는다 */
  async function savePhotos(rows: PhotoRow[], slotByUser: Record<string, MemberId>) {
    const before = new Map((await readJson<LocalPhoto[]>(KEY_PHOTOS, [])).map((p) => [p.id, p]));
    const now = Date.now();
    const isFresh = (p?: LocalPhoto) => !!p?.url && now - (p.urlAt ?? 0) < (PHOTO_URL_SECONDS * 1000) / 2;
    const stale = rows.filter((row) => !isFresh(before.get(row.id))).map((row) => row.storage_path);
    const urls = new Map<string, string>();
    if (stale.length > 0) {
      const { data, error } = await client.storage.from('photos').createSignedUrls(stale, PHOTO_URL_SECONDS);
      fail('사진 주소', error);
      for (const item of data ?? []) if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
    }
    const remote = rows.map((row): LocalPhoto => {
      const old = before.get(row.id);
      const url = urls.get(row.storage_path);
      return {
        id: row.id,
        path: row.storage_path,
        width: row.width,
        height: row.height,
        takenOn: row.taken_on,
        kind: row.kind,
        fourCutLayout: row.four_cut_layout ?? undefined,
        favorite: row.favorite,
        uploadedBy: slotByUser[row.uploaded_by],
        createdAt: row.created_at,
        caption: row.caption ?? undefined,
        captionBy: row.caption_by ? slotByUser[row.caption_by] : undefined,
        wishId: row.wish_id ?? undefined,
        url: url ?? old?.url,
        urlAt: url ? now : old?.urlAt,
      };
    });
    // 주소를 받는 사이에 새로 고른 사진이 있을 수 있어 기기 목록을 다시 읽는다
    const [latest, outbox] = await Promise.all([readJson<LocalPhoto[]>(KEY_PHOTOS, []), readJson<OutboxItem[]>(KEY_OUTBOX, [])]);
    const remoteIds = new Set(remote.map((p) => p.id));
    const waiting = new Set(outbox.flatMap((i) => (i.op === 'addPhoto' ? [i.photo.id] : [])));
    await AsyncStorage.setItem(KEY_PHOTOS, JSON.stringify([...remote, ...latest.filter((p) => waiting.has(p.id) && !remoteIds.has(p.id))]));
    // 서버에 올라간 사진의 기기 파일은 더 필요 없다
    for (const p of latest) if (p.file && remoteIds.has(p.id)) removePendingPhoto(p.file);
  }

  /** 최신 순. cacheKey 덕분에 주소가 바뀌거나 인터넷이 없어도 한 번 본 사진은 보인다 */
  async function localPhotos(): Promise<Photo[]> {
    const list = await readJson<LocalPhoto[]>(KEY_PHOTOS, []);
    return list
      .map(({ path, file, url, urlAt: _urlAt, ...photo }): Photo => ({ ...photo, source: file ? { uri: pendingPhotoUri(file) } : { uri: url, cacheKey: path } }))
      .sort((a, b) => (a.takenOn !== b.takenOn ? (a.takenOn < b.takenOn ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1));
  }

  /** 서버에 있는 사진만 글귀·별표·삭제를 할 수 있다. 아직 기기에만 있으면 먼저 올려 본다 */
  async function uploadedPhoto(photoId: string): Promise<LocalPhoto> {
    const find = async () => (await readJson<LocalPhoto[]>(KEY_PHOTOS, [])).find((p) => p.id === photoId);
    let photo = await find();
    if (photo?.file) {
      await syncQuietly(true);
      photo = await find();
    }
    if (!photo || photo.file) throw new Error('사진이 아직 올라가지 않았어요');
    return photo;
  }

  /** 기기에 저장한 사진 한 장을 바꾼다. null이면 뺀다 */
  async function patchPhoto(photoId: string, change: Partial<LocalPhoto> | null) {
    const list = await readJson<LocalPhoto[]>(KEY_PHOTOS, []);
    await AsyncStorage.setItem(KEY_PHOTOS, JSON.stringify(change ? list.map((p) => (p.id === photoId ? { ...p, ...change } : p)) : list.filter((p) => p.id !== photoId)));
  }

  /** outbox를 먼저 올리고 받아 온다. 동시에 한 번만 돈다 */
  function sync(): Promise<void> {
    running ??= (async () => {
      try {
        const { couple, slotByUser } = await fetchCouple();
        await pushOutbox(couple.id);
        await pull(slotByUser);
        lastSyncAt = Date.now();
        // 받아 온 내용으로 화면들이 다시 그리게 알린다
        emitDataChanged();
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

  /** 기다리지 않고 뒤에서 동기화한다. 끝나면 emitDataChanged로 화면이 새로 그린다 */
  function syncInBackground(force = false) {
    if (!force && Date.now() - lastSyncAt < SYNC_INTERVAL_MS) return;
    sync().catch(() => undefined);
  }

  /**
   * 목록을 읽기 전에 부른다. 기기에 저장된 게 있으면 기다리지 않고 바로 보여 주고 뒤에서 동기화한다.
   * 처음 켜서 기기에 아무것도 없을 때만 동기화를 (최대 5초) 기다린다. 빈 화면이 잠깐 보였다 바뀌지 않게
   */
  async function syncBeforeRead(hasLocal: boolean) {
    if (!hasLocal && lastSyncAt === 0) await syncQuietly();
    else syncInBackground();
  }

  /** 올리는 사이에 더해진 것까지 지금 올린다 */
  async function uploadPending() {
    const left = async () => (await readJson<OutboxItem[]>(KEY_OUTBOX, [])).length > 0;
    await sync();
    if (await left()) await sync();
    if (await left()) throw new Error('아직 올리지 못한 기록이 있어요');
  }

  async function localEntries(): Promise<DiaryEntry[]> {
    return (await readJson<DiaryEntry[]>(KEY_ENTRIES, [])).sort(byNewest);
  }

  /** 기기의 글을 바꾸고 할 일을 outbox 끝에 더한다. 올리는 중에 앞 항목을 건드리면 순서가 어긋나므로 더하기만 한다 */
  async function enqueue(item: OutboxItem, entries: DiaryEntry[]) {
    const outbox = await readJson<OutboxItem[]>(KEY_OUTBOX, []);
    // 글과 outbox를 한 번에 쓴다
    await AsyncStorage.multiSet([
      [KEY_ENTRIES, JSON.stringify(entries)],
      [KEY_OUTBOX, JSON.stringify([...outbox, item])],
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

  /** 커플이 바뀌면 이 기기에 남은 둘의 기록을 지운다. 아직 올리지 못한 내 글(outbox)은 남긴다 */
  async function clearShared() {
    const outbox = await readJson<OutboxItem[]>(KEY_OUTBOX, []);
    const myUnsent = new Set(outbox.flatMap((i) => (i.op === 'createEntry' ? [i.entryId] : i.op === 'addPhoto' ? [i.photo.id] : [])));
    const [entries, photos] = await Promise.all([readJson<DiaryEntry[]>(KEY_ENTRIES, []), readJson<LocalPhoto[]>(KEY_PHOTOS, [])]);
    await AsyncStorage.multiSet([
      [KEY_ENTRIES, JSON.stringify(entries.filter((e) => myUnsent.has(e.id)))],
      [KEY_PHOTOS, JSON.stringify(photos.filter((p) => myUnsent.has(p.id)))],
    ]);
    await AsyncStorage.removeItem(KEY_COUPLE);
    await shared.clear();
    lastSyncAt = 0;
  }

  const shared = createSupabaseShared(client, userId, loadCouple);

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
      async setName(name) {
        const { error } = await client.from('profiles').update({ name, initial: Array.from(name)[0] }).eq('id', userId);
        fail('이름 저장', error);
      },
      async disconnect() {
        const { error } = await client.rpc('disconnect_couple');
        fail('연결 해제', error);
        // 함께 쓰던 기록을 이 기기에서도 비운다. 남은 내 기록은 다음 동기화 때 다시 받는다
        await clearShared();
      },
      async requestAccountDeletion() {
        const { error } = await client.rpc('request_account_deletion');
        fail('계정 삭제', error);
        await clearShared();
      },
      async getAccountDeletion() {
        const { data, error } = await client.rpc('get_account_deletion_status');
        fail('계정 상태', error);
        const row = (Array.isArray(data) ? data[0] : data) as { pending: boolean; scheduled_for: string | null } | undefined;
        return row?.pending && row.scheduled_for ? { scheduledFor: toKey(new Date(row.scheduled_for)) } : undefined;
      },
      async cancelAccountDeletion() {
        const { error } = await client.rpc('cancel_account_deletion');
        fail('삭제 취소', error);
        lastSyncAt = 0;
      },
    },
    diary: {
      uploadPending,
      async listEntries() {
        await syncBeforeRead((await localEntries()).length > 0);
        return localEntries();
      },
      async listEntriesByDate(date) {
        await syncBeforeRead((await localEntries()).length > 0);
        return (await localEntries()).filter((e) => e.date === date);
      },
      async createEntry(input: NewDiaryEntry) {
        const created: DiaryEntry = {
          id: Crypto.randomUUID(),
          date: input.date,
          authorId: input.authorId,
          body: input.body,
          createdAt: new Date().toISOString(),
          photoIds: input.photoIds ?? [],
          heartedBy: [],
          syncState: 'pending',
        };
        const local = await readJson<DiaryEntry[]>(KEY_ENTRIES, []);
        await enqueue(
          { op: 'createEntry', entryId: created.id, date: created.date, body: created.body, createdAt: created.createdAt, photoIds: created.photoIds },
          [...local, created],
        );
        // 올리기는 뒤에서 한다. 글은 기기에 이미 저장됐으니 화면은 바로 돌아간다
        syncInBackground(true);
        return created;
      },
      async updateEntry(entryId, body, removedPhotoIds) {
        const local = await readJson<DiaryEntry[]>(KEY_ENTRIES, []);
        await enqueue(
          { op: 'updateEntry', entryId, body, removedPhotoIds },
          local.map((e) => (e.id === entryId ? applyEntryEdit(e, body, removedPhotoIds) : e)),
        );
        syncInBackground(true);
      },
      async deleteEntry(entryId) {
        const local = await readJson<DiaryEntry[]>(KEY_ENTRIES, []);
        await enqueue({ op: 'deleteEntry', entryId }, local.filter((e) => e.id !== entryId));
        syncInBackground(true);
      },
      async toggleHeart(entryId, memberId) {
        const local = await readJson<DiaryEntry[]>(KEY_ENTRIES, []);
        const target = local.find((e) => e.id === entryId);
        if (!target) throw new Error(`entry not found: ${entryId}`);
        const updated: DiaryEntry = { ...target, heartedBy: toggleHeartedBy(target.heartedBy, memberId) };
        // 서버에 보낼 값도 바뀐 목록에서 읽어 판단을 한 곳에서만 한다
        const on = updated.heartedBy.includes(memberId);
        await enqueue({ op: 'setHeart', entryId, on }, local.map((e) => (e.id === entryId ? updated : e)));
        syncInBackground(true);
        return updated;
      },
    },
    photos: {
      async listPhotos() {
        await syncBeforeRead((await readJson<LocalPhoto[]>(KEY_PHOTOS, [])).length > 0);
        return localPhotos();
      },
      getPhoto: async (id) => (await localPhotos()).find((p) => p.id === id),
      // TODO: 보관함에서 네컷을 찾는 기능. 아직 찾지 않는다
      countFourCutCandidates: async () => 0,
      async addPhotos(input) {
        // 일기 작성 화면에서 이미 받은 내 자리를 사용한다. 업로드는 동기화 때 다시 확인한다.
        const { couple } = (await readJson<CoupleCache | null>(KEY_COUPLE, null)) ?? await loadCouple();
        const added = input.map(({ uri, ...rest }): LocalPhoto => {
          const id = Crypto.randomUUID();
          return { ...rest, id, path: `${userId}/${id}.jpg`, file: pendingPhotoFile(uri), uploadedBy: couple.meId, createdAt: new Date().toISOString() };
        });
        const [photos, outbox] = await Promise.all([readJson<LocalPhoto[]>(KEY_PHOTOS, []), readJson<OutboxItem[]>(KEY_OUTBOX, [])]);
        await AsyncStorage.multiSet([
          [KEY_PHOTOS, JSON.stringify([...photos, ...added])],
          [KEY_OUTBOX, JSON.stringify([...outbox, ...added.map((photo): OutboxItem => ({ op: 'addPhoto', photo }))])],
        ]);
        // 올리는 것은 뒤에서 한다. 사진이 많아도 화면은 기다리지 않는다
        syncInBackground(true);
        return added.map((p) => p.id);
      },
      async setCaption(photoId, caption, memberId) {
        const photo = await uploadedPhoto(photoId);
        // 누가 썼는지(caption_by)는 서버가 로그인한 사람으로 적는다. 상대의 글귀면 서버도 거절한다
        const { data, error } = await client.from('photos').update({ caption }).eq('id', photo.id).select('id');
        fail('글귀 저장', error);
        if (!data?.length) throw new Error('사진을 찾지 못했어요');
        await patchPhoto(photoId, { caption, captionBy: memberId });
      },
      async setFavorite(photoId, favorite) {
        const photo = await uploadedPhoto(photoId);
        const { error } = await client.from('photos').update({ favorite }).eq('id', photo.id);
        fail('별표', error);
        await patchPhoto(photoId, { favorite });
      },
      async deletePhoto(photoId) {
        const photo = await uploadedPhoto(photoId);
        const { couple } = await loadCouple();
        if (isCaptionLocked(photo, couple.meId, couple.members)) throw new Error('상대가 글귀를 쓴 사진은 지울 수 없어요');
        // 사진 행이 있어야 파일을 지울 권한이 있으므로 파일부터 지운다
        const file = await client.storage.from('photos').remove([photo.path]);
        fail('사진 파일 지우기', file.error);
        const { data, error } = await client.from('photos').delete().eq('id', photo.id).select('id');
        fail('사진 지우기', error);
        if (!data?.length) throw new Error('지울 수 없는 사진이에요');
        await patchPhoto(photoId, null);
      },
    },
    schedule: shared.schedule,
    wishlist: shared.wishlist,
    notices: shared.notices,
    league: createSupabaseLeague(client, userId),
    quiz: createSupabaseQuiz(client),
    settings: createSettingsStore(userId),
  };
}
