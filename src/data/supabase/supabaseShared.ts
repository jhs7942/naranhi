import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';

import { byDate, kindOf } from '../mock/mockRepositories';
import type { NoticeRepository, ScheduleRepository, WishlistRepository } from '../repositories';
import type { Couple, MemberId, NewScheduleEvent, Notice, NoticeKind, ScheduleColor, ScheduleEvent, ScheduleKind, WishItem, WishSubGoal } from '../types';

/** 이 시간 안에 다시 읽으면 기기에 저장한 목록을 쓴다 */
const FRESH_MS = 10_000;
/** 네트워크가 느리면 이만큼만 기다리고 저장한 목록을 보여 준다 */
const WAIT_MS = 5_000;

/** '?'가 붙은 칸은 docs/sql/2026-12-09-shared-content.sql을 적용한 뒤에 생긴다 */
interface EventRow {
  id: string;
  date: string;
  title: string;
  kind: ScheduleKind;
  all_day: boolean;
  remind_days_before: number | null;
  reminder_at?: string | null;
  color?: ScheduleColor | null;
  memo?: string | null;
  end_date?: string | null;
  wish_id?: string | null;
}
interface WishRow {
  id: string;
  title: string;
  done: boolean;
  added_by: string;
  created_at: string;
  link?: string | null;
  sub_goals?: WishSubGoal[];
  done_at?: string | null;
}
interface NoticeRow {
  id: string;
  kind: NoticeKind;
  created_at: string;
  entry_id: string | null;
  photo_date: string | null;
}

/** 색 칸이 없던 때 만든 일정의 색 */
const COLOR_OF_KIND: Record<ScheduleKind, ScheduleColor> = { meet: 'black', normal: 'blue', anniversary: 'red' };

function fail(what: string, error: { message: string } | null): asserts error is null {
  if (error) throw new Error(`${what}: ${error.message}`);
}

/**
 * 일정·위시리스트·알림. 읽기는 서버가 안 되면 마지막으로 받은 목록을 보여 주고,
 * 쓰기는 서버에 바로 한다(인터넷이 없으면 실패하고 화면이 알린다).
 * 서버 수정 전에도 기본 기능은 되도록, 새로 생길 칸은 값이 있을 때만 보낸다.
 */
export function createSupabaseShared(client: SupabaseClient, userId: string, loadCouple: () => Promise<{ couple: Couple; slotByUser: Record<string, MemberId> }>) {
  /** 목록 하나를 읽고 기기에 저장해 둔다 */
  function cached<T>(name: string, load: () => Promise<T[]>) {
    const key = `naranhi/u/${userId}/${name}`;
    let at = 0;
    const saved = async (): Promise<T[] | undefined> => {
      const raw = await AsyncStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T[]) : undefined;
    };
    const fetchNow = async () => {
      const list = await load();
      await AsyncStorage.setItem(key, JSON.stringify(list));
      at = Date.now();
      return list;
    };
    return {
      async list(): Promise<T[]> {
        const before = await saved();
        if (before && Date.now() - at < FRESH_MS) return before;
        const wait = new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), WAIT_MS));
        return (await Promise.race([fetchNow().catch(() => undefined), wait])) ?? before ?? [];
      },
      /** 바꾼 뒤에 부른다. 다음에 읽을 때 서버에서 다시 받는다 */
      expire: () => {
        at = 0;
      },
      clear: async () => {
        at = 0;
        await AsyncStorage.removeItem(key);
      },
    };
  }

  // reminder_at 열을 아직 추가하지 않은 서버에서도 이 기기의 알림 시각은 보존한다.
  const reminderKey = `naranhi/u/${userId}/event-reminders`;
  const localReminders = async (): Promise<Record<string, string>> => JSON.parse((await AsyncStorage.getItem(reminderKey)) ?? '{}');
  async function setLocalReminder(id: string, at?: string) {
    const times = await localReminders();
    if (at) times[id] = at;
    else delete times[id];
    await AsyncStorage.setItem(reminderKey, JSON.stringify(times));
  }
  const events = cached<ScheduleEvent>('events', async () => {
    const { data, error } = await client.from('schedule_events').select('*').order('date').order('created_at');
    fail('일정 받기', error);
    const local = await localReminders();
    return ((data ?? []) as EventRow[]).map((row) => toEvent(row, local[row.id])).sort(byDate);
  });
  const wishes = cached<WishItem>('wishes', async () => {
    const [{ slotByUser }, { data, error }] = await Promise.all([loadCouple(), client.from('wish_items').select('*').order('created_at', { ascending: false })]);
    fail('위시 받기', error);
    return ((data ?? []) as WishRow[]).map((row) => toWish(row, slotByUser));
  });
  const notices = cached<Notice>('notices', async () => {
    const { data, error } = await client.from('notifications').select('id,kind,created_at,entry_id,photo_date').order('created_at', { ascending: false }).limit(50);
    fail('알림 받기', error);
    return ((data ?? []) as NoticeRow[]).map((row) => ({ id: row.id, kind: row.kind, createdAt: row.created_at, entryId: row.entry_id ?? undefined, date: row.photo_date ?? undefined }));
  });

  async function getWishRow(wishId: string): Promise<WishRow> {
    const { data, error } = await client.from('wish_items').select('*').eq('id', wishId).single();
    fail('위시 읽기', error);
    return data as WishRow;
  }
  async function updateWish(wishId: string, change: Partial<WishRow>) {
    const { error } = await client.from('wish_items').update(change).eq('id', wishId);
    fail('위시 저장', error);
    wishes.expire();
  }

  const schedule: ScheduleRepository = {
    listEvents: events.list,
    async createEvent(input) {
      const { couple } = await loadCouple();
      const insert = (includeTime: boolean) => client
        .from('schedule_events')
        .insert({ ...eventRow(input, false), ...(includeTime ? { reminder_at: input.reminderAt } : {}), couple_id: couple.id, created_by: userId })
        .select('*')
        .single();
      let result = await insert(!!input.reminderAt);
      const legacy = input.reminderAt && result.error?.code === 'PGRST204' && result.error.message.includes('reminder_at');
      if (legacy) result = await insert(false);
      fail('일정 저장', result.error);
      const row = result.data as EventRow;
      if (legacy) await setLocalReminder(row.id, input.reminderAt);
      events.expire();
      return toEvent(row, input.reminderAt);
    },
    async updateEvent(eventId, input) {
      const current = await client.from('schedule_events').select('*').eq('id', eventId).single();
      fail('일정 읽기', current.error);
      const row = current.data as EventRow;
      const hasTime = 'reminder_at' in row;
      const { error } = await client.from('schedule_events').update({
        ...eventRow(input, 'color' in row),
        ...(hasTime ? { reminder_at: input.reminderAt ?? null } : {}),
      }).eq('id', eventId);
      fail('일정 저장', error);
      await setLocalReminder(eventId, hasTime ? undefined : input.reminderAt);
      events.expire();
    },
    async deleteEvent(eventId) {
      const { error } = await client.from('schedule_events').delete().eq('id', eventId);
      fail('일정 지우기', error);
      await setLocalReminder(eventId);
      events.expire();
    },
  };

  const wishlist: WishlistRepository = {
    listItems: wishes.list,
    async toggleItem(wishId) {
      // 이룬 시각(done_at)은 서버가 적는다
      await updateWish(wishId, { done: !(await getWishRow(wishId)).done });
    },
    async toggleSubGoal(wishId, subGoalId) {
      const { sub_goals = [] } = await getWishRow(wishId);
      await updateWish(wishId, { sub_goals: sub_goals.map((s) => (s.id === subGoalId ? { ...s, done: !s.done } : s)) });
    },
    async saveGoal(input) {
      const { couple, slotByUser } = await loadCouple();
      const added: WishSubGoal[] = input.newSubGoals.map((s) => ({ id: Crypto.randomUUID(), title: s.title, done: false, link: s.link }));
      if (input.wishId) {
        const row = await getWishRow(input.wishId);
        const subGoals = [...(row.sub_goals ?? []), ...added];
        const full = 'sub_goals' in row;
        await updateWish(input.wishId, {
          title: input.title,
          ...(full || input.link ? { link: input.link ?? null } : null),
          ...(full || added.length ? { sub_goals: subGoals } : null),
        });
        return toWish({ ...row, title: input.title, link: input.link, sub_goals: subGoals }, slotByUser);
      }
      const { data, error } = await client
        .from('wish_items')
        .insert({ couple_id: couple.id, added_by: userId, title: input.title, ...(input.link ? { link: input.link } : null), ...(added.length ? { sub_goals: added } : null) })
        .select('*')
        .single();
      fail('위시 저장', error);
      wishes.expire();
      return toWish(data as WishRow, slotByUser);
    },
    async remove(selection) {
      if (selection.wishIds.length > 0) {
        const { error } = await client.from('wish_items').delete().in('id', selection.wishIds);
        fail('위시 지우기', error);
      }
      const remaining = selection.subGoals.filter((s) => !selection.wishIds.includes(s.wishId));
      for (const wishId of new Set(remaining.map((s) => s.wishId))) {
        const removed = new Set(remaining.filter((s) => s.wishId === wishId).map((s) => s.subGoalId));
        const { sub_goals = [] } = await getWishRow(wishId);
        await updateWish(wishId, { sub_goals: sub_goals.filter((s) => !removed.has(s.id)) });
      }
      wishes.expire();
    },
  };

  const noticeRepository: NoticeRepository = {
    listNotices: notices.list,
    async sendMiss() {
      const { error } = await client.rpc('send_miss_you');
      fail('보고 싶어', error);
    },
  };

  return {
    schedule,
    wishlist,
    notices: noticeRepository,
    /** 커플이 바뀌면 저장해 둔 목록을 지운다 */
    clear: async () => {
      await Promise.all([events.clear(), wishes.clear(), notices.clear(), AsyncStorage.removeItem(reminderKey)]);
    },
  };
}

function toEvent(row: EventRow, localTime?: string): ScheduleEvent {
  return {
    id: row.id,
    date: row.date,
    endDate: row.end_date ?? undefined,
    title: row.title,
    kind: row.kind,
    color: row.color ?? COLOR_OF_KIND[row.kind],
    allDay: row.all_day,
    reminderAt: row.reminder_at ?? localTime,
    remindDaysBefore: row.remind_days_before ?? undefined,
    memo: row.memo ?? undefined,
    wishId: row.wish_id ?? undefined,
  };
}

/** full이면 새 칸을 모두 보내 지운 값도 반영한다. 아니면 값이 있는 칸만 보낸다 */
function eventRow(input: NewScheduleEvent, full: boolean) {
  return {
    title: input.title,
    date: input.date,
    kind: kindOf(input),
    remind_days_before: input.remindDaysBefore ?? null,
    ...(full || input.color !== 'black' ? { color: input.color } : null),
    ...(full || input.memo ? { memo: input.memo ?? null } : null),
    ...(full || input.endDate ? { end_date: input.endDate ?? null } : null),
    ...(full || input.wishId ? { wish_id: input.wishId ?? null } : null),
  };
}

function toWish(row: WishRow, slotByUser: Record<string, MemberId>): WishItem {
  return {
    id: row.id,
    title: row.title,
    done: row.done,
    addedBy: slotByUser[row.added_by] ?? 'seo',
    createdAt: row.created_at,
    doneAt: row.done_at ?? undefined,
    link: row.link ?? undefined,
    subGoals: row.sub_goals ?? [],
  };
}
