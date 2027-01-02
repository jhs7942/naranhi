import type { Repositories } from '@/data/repositories';
import type { Couple, DateKey, DiaryEntry, NewsRead, Notice, NotifySettings, ScheduleEvent } from '@/data/types';
import { addDays, dayCount, diffDays, fmt, parse, toKey } from './date';
import { withParticle } from './korean';

/** 기념일과 이전 버전에서 설정한 알림의 기본 시각 */
export const REMIND_HOUR = 10;

export function eventReminder(event: ScheduleEvent): Date | undefined {
  if (event.reminderAt) return new Date(event.reminderAt);
  if (event.remindDaysBefore !== undefined) return remindAt(addDays(event.date, -event.remindDaysBefore));
}

export function remindLabel(event: ScheduleEvent): string {
  const at = eventReminder(event);
  return at ? `${fmt.fullDay(toKey(at))} ${fmt.time(at.toISOString())}` : '알림 없음';
}

/** 앱이 스스로 알리는 일: 일정 알림과 기념일 */
export interface Reminder {
  id: string;
  /** 알리는 날과 직접 지정한 시각 */
  on: DateKey;
  at?: string;
  title: string;
  body: string;
  /** 누르면 열 화면 */
  url: string;
  type: 'schedule' | 'anniversary';
}

const when = (days: number) => (days === 0 ? '오늘' : days === 1 ? '내일' : days < 0 ? `${-days}일 전` : `${days}일 뒤`);

/** from 날짜부터 days일 안에 울릴 알림. 설정에서 끈 종류는 뺀다 */
export function remindersBetween(couple: Couple, events: ScheduleEvent[], notify: NotifySettings, from: DateKey, days: number): Reminder[] {
  const until = addDays(from, days);
  const list: Reminder[] = [];
  for (const event of events) {
    const at = eventReminder(event);
    if (!at) continue;
    const on = toKey(at);
    list.push({
      id: `event-${event.id}-${event.date}-${event.reminderAt ? at.getTime() : event.remindDaysBefore}`,
      on,
      at: event.reminderAt,
      title: `${when(diffDays(on, event.date))} ${event.title}`,
      body: event.memo ?? fmt.longDay(event.date),
      url: `/event/${event.id}`,
      type: event.kind === 'anniversary' ? 'anniversary' : 'schedule',
    });
  }
  // 기념일: 100일 단위, 매년 처음 만난 날, 두 사람의 생일. 당일에 알린다
  for (let date = from; date <= until; date = addDays(date, 1)) {
    const count = dayCount(couple.startDate, date);
    const url = `/schedule?date=${date}`;
    if (count !== undefined && count > 1 && couple.startDate) {
      const years = parse(date).getFullYear() - parse(couple.startDate).getFullYear();
      if (count % 100 === 0) list.push({ id: `day-${count}`, on: date, title: `오늘은 ${count}일째 되는 날`, body: '둘의 하루를 남겨볼까요?', url, type: 'anniversary' });
      if (years > 0 && date.slice(5) === couple.startDate.slice(5)) list.push({ id: `year-${years}`, on: date, title: `오늘은 만난 지 ${years}년 되는 날`, body: '둘의 하루를 남겨볼까요?', url, type: 'anniversary' });
    }
    for (const member of couple.members) {
      if (member.birthday?.slice(5) !== date.slice(5)) continue;
      list.push({ id: `birthday-${member.id}-${date}`, on: date, title: `오늘은 ${member.name}의 생일`, body: member.id === couple.meId ? '생일 축하해요!' : '축하 한마디를 전해볼까요?', url, type: 'anniversary' });
    }
  }
  return list.filter((r) => r.on >= from && r.on <= until && notify[r.type]);
}

/** 알림함의 한 줄 */
export interface NewsItem {
  id: string;
  kind: Notice['kind'] | 'schedule';
  title: string;
  body: string;
  /** body가 상대가 직접 쓴 글이면 true. 손글씨로 보여 준다 */
  written?: boolean;
  /** ISO 시각 */
  at: string;
  /** 누르면 열 화면. 보고 싶어는 없고, 누르면 답장을 묻는다 */
  url?: string;
  unread: boolean;
}

/** 알림함에 지난 일정 알림을 보여 주는 기간 */
const REMINDER_DAYS = 7;

/** 상대가 한 일과 지난 일정 알림을 합쳐 최신 순으로 돌려준다 */
/** 저장소에서 소식에 필요한 것을 읽어 소식 목록을 만든다. 홈 종 아이콘·알림함·배너가 같은 기준을 쓰도록 여기서만 읽는다 */
export async function loadNews(repos: Repositories, now: number, todayKey: DateKey): Promise<{ news: NewsItem[]; read: NewsRead; notify: NotifySettings }> {
  const [couple, events, entries, notices, notify, read] = await Promise.all([
    repos.couple.getCouple(),
    repos.schedule.listEvents(),
    repos.diary.listEntries(),
    repos.notices.listNotices(),
    repos.settings.getNotify(),
    repos.settings.getNewsRead(),
  ]);
  return { news: buildNews({ couple, events, entries, notices, notify, read, now, today: todayKey }), read, notify };
}

export function buildNews(input: { couple: Couple; events: ScheduleEvent[]; entries: DiaryEntry[]; notices: Notice[]; notify: NotifySettings; read: NewsRead; now: number; today: DateKey }): NewsItem[] {
  const { couple, events, entries, notices, notify, read, now, today: todayKey } = input;
  const partner = couple.members.find((m) => m.id !== couple.meId);
  const who = partner ? withParticle(partner.name, '가') : '상대가';

  const fromPartner = notices.flatMap((n): Omit<NewsItem, 'unread'>[] => {
    const base = { id: n.id, kind: n.kind, at: n.createdAt };
    const entry = entries.find((e) => e.id === n.entryId);
    switch (n.kind) {
      case 'entry':
        // 아직 받지 못했거나 지운 글은 열 수 없으므로 뺀다
        if (!entry) return [];
        return [{ ...base, title: entry.date === todayKey ? `${who} 오늘 얘기를 남겼어요` : `${who} ${fmt.monthDay(entry.date)} 얘기를 남겼어요`, body: entry.body || '사진을 남겼어요', written: !!entry.body, url: `/story/${entry.id}` }];
      case 'heart':
        return entry ? [{ ...base, title: `${who} 하트를 눌렀어요`, body: `${fmt.monthDay(entry.date)}에 남긴 내 기록`, url: `/record/${entry.date}` }] : [];
      case 'miss':
        return [{ ...base, title: `${who} 보고 싶대요`, body: '나도 보고 싶다고 전해볼까요?' }];
      case 'photo_deleted':
        return [{ ...base, title: `${who} 내가 올린 사진을 삭제했어요`, body: n.date ? `${fmt.monthDay(n.date)} 사진` : '사진첩에서 사라졌어요', url: '/album' }];
      case 'disconnected':
        return [{ ...base, title: '커플 연결이 해제됐어요', body: '한 달 안에 다시 연결하면 기록이 돌아와요', url: '/connect/invite' }];
    }
  });

  const past = remindersBetween(couple, events, notify, addDays(todayKey, -REMINDER_DAYS), REMINDER_DAYS).flatMap((r): Omit<NewsItem, 'unread'>[] => {
    const at = remindAt(r.on, r.at);
    if (at.getTime() > now) return [];
    // 알림이 온 날이 지나면 '내일', '오늘'이 맞지 않으므로 날짜로 바꿔 보여 준다
    const title = diffDays(r.on, todayKey) === 0 ? r.title : r.title.replace(/^(오늘은|오늘|내일|\d+일 [전뒤]) /, `${fmt.monthDay(r.on)} 알림 · `);
    return [{ id: r.id, kind: 'schedule', title, body: r.body, at: at.toISOString(), url: r.url }];
  });

  return [...fromPartner, ...past]
    .map((item) => ({ ...item, unread: !read.ids.includes(item.id) && new Date(item.at).getTime() > new Date(read.readAllAt ?? 0).getTime() }))
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

/** 알림이 울리는 시각 */
export function remindAt(date: DateKey, custom?: string): Date {
  if (custom) return new Date(custom);
  const at = parse(date);
  at.setHours(REMIND_HOUR, 0, 0, 0);
  return at;
}
