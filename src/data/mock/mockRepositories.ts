import AsyncStorage from '@react-native-async-storage/async-storage';

import type { PhotoRepository, Repositories, ScheduleRepository, SettingsStore, WishlistRepository } from '../repositories';
import type { AlbumTheme, DiaryEntry, MemberId, NewDiaryEntry, Photo, ScheduleEvent, WishItem } from '../types';
import { couple, seedEntries, seedEvents, seedPhotos, seedWishes } from './seed';

const KEY_LOCAL_ENTRIES = 'naranhi/diary/localEntries';
const KEY_OUTBOX = 'naranhi/sync/outbox';
const KEY_ALBUM_THEME = 'naranhi/settings/albumTheme';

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

  async function all(): Promise<DiaryEntry[]> {
    const local = await readJson<DiaryEntry[]>(KEY_LOCAL_ENTRIES, []);
    return [...seedEntries, ...local]
      .map((e) => (heartOverrides[e.id] ? { ...e, heartedBy: heartOverrides[e.id] } : e))
      .sort(byNewest);
  }

  return {
    listEntries: all,
    async listEntriesByDate(date: string) {
      return (await all()).filter((e) => e.date === date);
    },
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
    async toggleHeart(entryId: string, memberId: MemberId) {
      const target = (await all()).find((e) => e.id === entryId);
      if (!target) throw new Error(`entry not found: ${entryId}`);
      const has = target.heartedBy.includes(memberId);
      const next = has ? target.heartedBy.filter((m) => m !== memberId) : [...target.heartedBy, memberId];
      heartOverrides = { ...heartOverrides, [entryId]: next };
      // TODO(sync): 하트도 outbox에 넣어 서버와 동기화
      return { ...target, heartedBy: next };
    },
  };
}

export function createSettingsStore(): SettingsStore {
  return {
    async getAlbumTheme() {
      const v = await AsyncStorage.getItem(KEY_ALBUM_THEME);
      return v === 'polaroid' || v === 'film' || v === 'grid' ? (v as AlbumTheme) : 'grid';
    },
    async setAlbumTheme(theme) {
      await AsyncStorage.setItem(KEY_ALBUM_THEME, theme);
    },
  };
}

/** 위시리스트 (메모리). 앱을 다시 켜면 initial로 돌아간다. TODO(sync): 로컬 DB + outbox */
export function createWishlist(initial: WishItem[] = seedWishes): WishlistRepository {
  let items: WishItem[] = initial;
  let seq = 0;
  const nextId = (prefix: string) => `${prefix}-local-${Date.now()}-${(seq += 1)}`;
  const update = (wishId: string, fn: (w: WishItem) => WishItem) => {
    items = items.map((w) => (w.id === wishId ? fn(w) : w));
  };

  return {
    listItems: async () => items,
    async toggleItem(wishId) {
      update(wishId, (w) => ({ ...w, done: !w.done }));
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
      const created: WishItem = { id: nextId('w'), title: input.title, link: input.link, done: false, addedBy: input.addedBy, subGoals: added };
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

/** 일정 (메모리). 앱을 다시 켜면 initial로 돌아간다 */
export function createSchedule(initial: ScheduleEvent[] = seedEvents): ScheduleRepository {
  let events: ScheduleEvent[] = initial;
  return {
    listEvents: async () => events,
    async createEvent(input) {
      const created: ScheduleEvent = { id: `ev-local-${Date.now()}`, allDay: true, ...input };
      events = [...events, created].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
      return created;
    },
  };
}

/** 사진 (메모리). 앱을 다시 켜면 글귀가 seedPhotos 상태로 돌아간다 */
function createPhotos(): PhotoRepository {
  let photos: Photo[] = seedPhotos;
  return {
    listPhotos: async () => photos,
    getPhoto: async (id) => photos.find((p) => p.id === id),
    async setCaption(photoId, caption, memberId) {
      const target = photos.find((p) => p.id === photoId);
      if (!target) throw new Error(`photo not found: ${photoId}`);
      // 글귀는 쓴 사람만 고칠 수 있다
      if (target.caption && target.captionBy !== memberId) throw new Error('상대가 쓴 글귀는 고칠 수 없어요');
      photos = photos.map((p) => (p.id === photoId ? { ...p, caption, captionBy: memberId } : p));
    },
  };
}

export function createMockRepositories(): Repositories {
  let birthday: string | undefined;
  return {
    // 목업: 연결 화면을 눌러 볼 수 있을 만큼만 흉내 낸다
    couple: {
      getCouple: async () => couple,
      getMyBirthday: async () => birthday,
      setBirthday: async (date) => {
        birthday = date;
      },
      setStartDate: async () => {},
      getInvite: async () => ({ code: 'SY-0315', expiresAt: new Date(Date.now() + 24 * 3_600_000 - 19 * 60_000).toISOString() }),
      previewInvite: async (code) => (code === 'DH-2503' ? { status: 'ok', inviterName: '현승', startDate: couple.startDate } : { status: 'not_found' }),
      redeemInvite: async (code) => (code === 'DH-2503' ? 'connected' : 'not_found'),
      cancelInvite: async () => {},
    },
    diary: createLocalFirstDiary(),
    photos: createPhotos(),
    schedule: createSchedule(),
    wishlist: createWishlist(),
    settings: createSettingsStore(),
  };
}
