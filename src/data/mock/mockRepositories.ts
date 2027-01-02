import AsyncStorage from '@react-native-async-storage/async-storage';

import { applyEntryEdit, type PhotoRepository, type Repositories, type ScheduleRepository, type SettingsStore, type WishlistRepository } from '../repositories';
import { TEXT_SCALES, type AlbumTheme, type DiaryEntry, type MemberId, type NewDiaryEntry, type NotifySettings, type Photo, type ScheduleEvent, type WishItem } from '../types';
import { isCaptionLocked } from '@/lib/caption';
import { toggleHeartedBy } from '@/lib/heart';
import { byDate, kindOfColor } from '@/lib/schedule';

import { createMockLeague } from './mockLeague';
import { createMockQuiz } from './mockQuiz';
import { couple as seedCouple, MOCK_TODAY, seedEntries, seedEvents, seedNotices, seedPhotos, seedWishes } from './seed';

const KEY_LOCAL_ENTRIES = 'naranhi/diary/localEntries';
const KEY_OUTBOX = 'naranhi/sync/outbox';
const KEY_ALBUM_THEME = 'naranhi/settings/albumTheme';
const KEY_TEXT_SIZE = 'naranhi/settings/textSize';
const KEY_NOTIFY = 'naranhi/settings/notify';

const NOTIFY_ALL: NotifySettings = { miss: true, entry: true, heart: true, schedule: true, anniversary: true };

export interface OutboxItem {
  id: string;
  op: 'createEntry' | 'toggleHeart';
  entryId: string;
  payload: unknown;
  queuedAt: string;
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

/**
 * 오프라인 우선 일기 저장소 (목업).
 * - 새 글은 로컬(AsyncStorage)에 바로 저장되고 syncState='pending' + outbox에 기록된다.
 * - 글과 outbox를 multiSet 한 번으로 같이 쓴다.
 *   TODO(sync): 로컬 DB를 SQLite로 바꾸면 entry insert + outbox insert를 한 트랜잭션으로 묶는다.
 * - TODO(sync): 네트워크가 원활할 때 outbox를 서버로 flush하고 syncState를 'synced'로 바꾼다.
 */
function createLocalFirstDiary() {
  let heartOverrides: Record<string, MemberId[]> = {};
  /** 예시 글을 고친 내용. null은 지운 글. 앱을 다시 켜면 예시 글은 처음으로 돌아간다 */
  const edits = new Map<string, DiaryEntry | null>();

  async function all(): Promise<DiaryEntry[]> {
    const local = await readJson<DiaryEntry[]>(KEY_LOCAL_ENTRIES, []);
    return [...seedEntries.filter((e) => edits.get(e.id) !== null).map((e) => edits.get(e.id) ?? e), ...local]
      .map((e) => (heartOverrides[e.id] ? { ...e, heartedBy: heartOverrides[e.id] } : e))
      .sort(byNewest);
  }

  return {
    listEntries: all,
    async listEntriesByDate(date: string) {
      return (await all()).filter((e) => e.date === date);
    },
    // 목업은 보낼 서버가 없다
    async uploadPending() {},
    async createEntry(input: NewDiaryEntry) {
      const now = new Date();
      const created: DiaryEntry = {
        id: `local-${now.getTime()}`,
        date: input.date,
        authorId: input.authorId,
        body: input.body,
        createdAt: now.toISOString(),
        photoIds: input.photoIds ?? [],
        heartedBy: [],
        syncState: 'pending',
      };
      const [local, outbox] = await Promise.all([
        readJson<DiaryEntry[]>(KEY_LOCAL_ENTRIES, []),
        readJson<OutboxItem[]>(KEY_OUTBOX, []),
      ]);
      const item: OutboxItem = {
        id: `ob-${now.getTime()}`,
        op: 'createEntry',
        entryId: created.id,
        payload: created,
        queuedAt: now.toISOString(),
      };
      await AsyncStorage.multiSet([
        [KEY_LOCAL_ENTRIES, JSON.stringify([...local, created])],
        [KEY_OUTBOX, JSON.stringify([...outbox, item])],
      ]);
      return created;
    },
    async updateEntry(entryId: string, body: string | undefined, removedPhotoIds?: string[]) {
      const local = await readJson<DiaryEntry[]>(KEY_LOCAL_ENTRIES, []);
      if (local.some((e) => e.id === entryId)) {
        await AsyncStorage.setItem(KEY_LOCAL_ENTRIES, JSON.stringify(local.map((e) => (e.id === entryId ? applyEntryEdit(e, body, removedPhotoIds) : e))));
      } else {
        const entry = edits.get(entryId) ?? seedEntries.find((e) => e.id === entryId);
        if (entry) edits.set(entryId, applyEntryEdit(entry, body, removedPhotoIds));
      }
    },
    async deleteEntry(entryId: string) {
      const local = await readJson<DiaryEntry[]>(KEY_LOCAL_ENTRIES, []);
      if (local.some((e) => e.id === entryId)) {
        await AsyncStorage.setItem(KEY_LOCAL_ENTRIES, JSON.stringify(local.filter((e) => e.id !== entryId)));
      } else edits.set(entryId, null);
    },
    async toggleHeart(entryId: string, memberId: MemberId) {
      const target = (await all()).find((e) => e.id === entryId);
      if (!target) throw new Error(`entry not found: ${entryId}`);
      const next = toggleHeartedBy(target.heartedBy, memberId);
      heartOverrides = { ...heartOverrides, [entryId]: next };
      // TODO(sync): 하트도 outbox에 넣어 서버와 동기화
      return { ...target, heartedBy: next };
    },
  };
}

/** scope: 계정마다 따로 기억해야 하는 값(읽은 소식)의 자리 */
export function createSettingsStore(scope = 'mock'): SettingsStore {
  const keyNewsRead = `naranhi/u/${scope}/newsRead`;
  return {
    async getAlbumTheme() {
      const v = await AsyncStorage.getItem(KEY_ALBUM_THEME);
      return v === 'polaroid' || v === 'film' || v === 'grid' ? (v as AlbumTheme) : 'film';
    },
    async setAlbumTheme(theme) {
      await AsyncStorage.setItem(KEY_ALBUM_THEME, theme);
    },
    async getTextSize() {
      const index = Number(await AsyncStorage.getItem(KEY_TEXT_SIZE));
      return index in TEXT_SCALES ? index : 0;
    },
    async setTextSize(index) {
      await AsyncStorage.setItem(KEY_TEXT_SIZE, String(index));
    },
    getNotify: async () => ({ ...NOTIFY_ALL, ...(await readJson<Partial<NotifySettings>>(KEY_NOTIFY, {})) }),
    setNotify: (value) => AsyncStorage.setItem(KEY_NOTIFY, JSON.stringify(value)),
    getNewsRead: () => readJson(keyNewsRead, { ids: [] }),
    setNewsRead: (value) => AsyncStorage.setItem(keyNewsRead, JSON.stringify(value)),
  };
}

/** 위시리스트 (메모리). 앱을 다시 켜면 initial로 돌아간다. TODO(sync): 로컬 DB + outbox */
function createWishlist(initial: WishItem[] = seedWishes): WishlistRepository {
  let items: WishItem[] = initial;
  let seq = 0;
  const nextId = (prefix: string) => `${prefix}-local-${Date.now()}-${(seq += 1)}`;
  const update = (wishId: string, fn: (w: WishItem) => WishItem) => {
    items = items.map((w) => (w.id === wishId ? fn(w) : w));
  };

  return {
    listItems: async () => items,
    async toggleItem(wishId) {
      update(wishId, (w) => ({ ...w, done: !w.done, doneAt: w.done ? undefined : `${MOCK_TODAY}T12:00:00+09:00` }));
    },
    async toggleSubGoal(wishId, subGoalId) {
      update(wishId, (w) => ({ ...w, subGoals: w.subGoals.map((s) => (s.id === subGoalId ? { ...s, done: !s.done } : s)) }));
    },
    async saveGoal(input) {
      const added = input.newSubGoals.map((s) => ({ id: nextId('sg'), title: s.title, done: false, link: s.link }));
      if (input.wishId) {
        update(input.wishId, (w) => ({ ...w, title: input.title, link: input.link, subGoals: [...w.subGoals, ...added] }));
        const saved = items.find((w) => w.id === input.wishId);
        if (!saved) throw new Error(`wish not found: ${input.wishId}`);
        return saved;
      }
      const created: WishItem = { id: nextId('w'), title: input.title, link: input.link, done: false, addedBy: input.addedBy, createdAt: `${MOCK_TODAY}T12:00:00+09:00`, subGoals: added };
      // 새 위시는 '하고 싶은 것' 맨 위에
      items = [created, ...items];
      return created;
    },
    async remove(selection) {
      const wishIds = new Set(selection.wishIds);
      const subIds = new Set(selection.subGoals.map((s) => `${s.wishId}/${s.subGoalId}`));
      items = items
        .filter((w) => !wishIds.has(w.id))
        .map((w) => ({ ...w, subGoals: w.subGoals.filter((s) => !subIds.has(`${w.id}/${s.id}`)) }));
    },
  };
}

/** 일정 (메모리). 앱을 다시 켜면 seedEvents로 돌아간다 */
function createSchedule(): ScheduleRepository {
  let events: ScheduleEvent[] = seedEvents;
  return {
    listEvents: async () => events,
    async createEvent(input) {
      const created: ScheduleEvent = { id: `ev-local-${Date.now()}`, allDay: true, kind: kindOfColor(input.color), ...input };
      events = [...events, created].sort(byDate);
      return created;
    },
    async updateEvent(eventId, input) {
      events = events.map((e) => (e.id === eventId ? { id: e.id, allDay: e.allDay, kind: kindOfColor(input.color), ...input } : e)).sort(byDate);
    },
    async deleteEvent(eventId) {
      events = events.filter((e) => e.id !== eventId);
    },
  };
}

/** 사진 (메모리). 앱을 다시 켜면 seedPhotos 상태로 돌아간다 */
function createPhotos(): PhotoRepository {
  let photos: Photo[] = seedPhotos;
  let seq = 0;
  const me = seedCouple.meId;
  return {
    listPhotos: async () => photos,
    // 피그마 시안처럼 배너를 보여 주려고 4장을 찾은 것으로 한다
    countFourCutCandidates: async () => 4,
    getPhoto: async (id) => photos.find((p) => p.id === id),
    async setCaption(photoId, caption, memberId) {
      const target = photos.find((p) => p.id === photoId);
      if (!target) throw new Error(`photo not found: ${photoId}`);
      if (isCaptionLocked(target, memberId, seedCouple.members)) throw new Error('상대가 쓴 글귀는 고칠 수 없어요');
      photos = photos.map((p) => (p.id === photoId ? { ...p, caption, captionBy: memberId } : p));
    },
    async addPhotos(input) {
      const added = input.map(({ uri, ...rest }): Photo => ({ ...rest, id: `ph-local-${Date.now()}-${(seq += 1)}`, source: { uri }, uploadedBy: me, createdAt: new Date().toISOString() }));
      photos = [...added, ...photos].sort((a, b) => (a.takenOn < b.takenOn ? 1 : a.takenOn > b.takenOn ? -1 : 0));
      return added.map((p) => p.id);
    },
    async setFavorite(photoId, favorite) {
      photos = photos.map((p) => (p.id === photoId ? { ...p, favorite } : p));
    },
    async deletePhoto(photoId) {
      const target = photos.find((p) => p.id === photoId);
      if (target && isCaptionLocked(target, me, seedCouple.members)) throw new Error('상대가 글귀를 쓴 사진은 지울 수 없어요');
      photos = photos.filter((p) => p.id !== photoId);
    },
  };
}

export function createMockRepositories(): Repositories {
  let birthday: string | undefined = '2000-05-20';
  let couple = seedCouple;
  const diary = createLocalFirstDiary();
  const photos = createPhotos();
  const schedule = createSchedule();
  const wishlist = createWishlist();
  const quiz = createMockQuiz(async () => ({
    couple,
    photos: await photos.listPhotos(),
    entries: await diary.listEntries(),
    events: await schedule.listEvents(),
    wishes: await wishlist.listItems(),
  }));
  return {
    // 목업: 연결 화면을 눌러 볼 수 있을 만큼만 흉내 낸다
    couple: {
      getCouple: async () => couple,
      getMyBirthday: async () => birthday,
      setBirthday: async (date) => {
        birthday = date;
      },
      setStartDate: async (date) => {
        couple = { ...couple, startDate: date };
      },
      getInvite: async () => ({ code: 'SY-0315', expiresAt: new Date(Date.now() + 24 * 3_600_000 - 19 * 60_000).toISOString() }),
      previewInvite: async (code) => (code === 'DH-2503' ? { status: 'ok', inviterName: '현승', startDate: couple.startDate } : { status: 'not_found' }),
      redeemInvite: async (code) => (code === 'DH-2503' ? 'connected' : 'not_found'),
      cancelInvite: async () => {},
      setName: async (name) => {
        couple = { ...couple, members: couple.members.map((m) => (m.id === couple.meId ? { ...m, name, initial: name.charAt(0) } : m)) };
      },
      // 목업에서는 실제로 끊거나 지우지 않는다
      disconnect: async () => {},
      requestAccountDeletion: async () => {},
      getAccountDeletion: async () => undefined,
      cancelAccountDeletion: async () => {},
    },
    diary,
    photos,
    schedule,
    wishlist,
    notices: { listNotices: async () => seedNotices, sendMiss: async () => {} },
    league: createMockLeague(
      async () => (await readJson<DiaryEntry[]>(KEY_LOCAL_ENTRIES, [])).length > 0,
      async () => (await quiz.getDay(MOCK_TODAY))?.answers.filter((a) => a.correct).length ?? 0,
    ),
    quiz,
    settings: createSettingsStore(),
  };
}
