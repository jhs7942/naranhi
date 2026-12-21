import type { DateKey, ScheduleEvent } from '@/data/types';
import { MOCK_TODAY } from '@/data/mock/seed';
import { supabase } from '@/lib/supabase';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;
const WEEKDAYS_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

/**
 * 앱 기준 '오늘'. 목업 모드(Supabase 설정 없음)에서는 피그마와 같은 2026-12-03으로 고정하고,
 * 실제 데이터를 쓸 때는 기기의 오늘 날짜다.
 */
export function today(): DateKey {
  return supabase ? toKey(new Date()) : MOCK_TODAY;
}

export function parse(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function toKey(date: Date): DateKey {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

export function addDays(key: DateKey, days: number): DateKey {
  const d = parse(key);
  d.setDate(d.getDate() + days);
  return toKey(d);
}

/** 한 달 뒤 같은 날. 그 달에 없는 날이면 마지막 날 (1월 31일 → 2월 28일) */
export function addMonth(key: DateKey): DateKey {
  const d = parse(key);
  const last = new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate();
  return toKey(new Date(d.getFullYear(), d.getMonth() + 1, Math.min(d.getDate(), last)));
}

/** b - a (일) */
export function diffDays(a: DateKey, b: DateKey): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000);
}

/** 사귄 지 N일째 (시작일 = 1일째). 처음 만난 날을 아직 정하지 않았으면 undefined */
export function dayCount(startDate: DateKey | undefined, date: DateKey): number | undefined {
  return startDate ? diffDays(startDate, date) + 1 : undefined;
}

export function weekday(key: DateKey): string {
  return WEEKDAYS[parse(key).getDay()];
}

export function isSunday(key: DateKey): boolean {
  return parse(key).getDay() === 0;
}

export const fmt = {
  /** 12월 3일 목요일 */
  longDay: (k: DateKey) => `${parse(k).getMonth() + 1}월 ${parse(k).getDate()}일 ${weekday(k)}요일`,
  /** 2026년 12월 5일 */
  fullDay: (k: DateKey) => `${parse(k).getFullYear()}년 ${parse(k).getMonth() + 1}월 ${parse(k).getDate()}일`,
  /** 12월 5일 */
  monthDay: (k: DateKey) => `${parse(k).getMonth() + 1}월 ${parse(k).getDate()}일`,
  /** 12월 5일 토 */
  monthDayW: (k: DateKey) => `${parse(k).getMonth() + 1}월 ${parse(k).getDate()}일 ${weekday(k)}`,
  /** 2026년 12월 */
  yearMonth: (k: DateKey) => `${parse(k).getFullYear()}년 ${parse(k).getMonth() + 1}월`,
  /** 12.5 */
  /** 2026.12.02 */
  dotDate: (k: DateKey) => k.replaceAll('-', '.'),
  dotMonthDay: (k: DateKey) => `${parse(k).getMonth() + 1}.${parse(k).getDate()}`,
  /** 12.19 토 */
  dotMonthDayW: (k: DateKey) => `${fmt.dotMonthDay(k)} ${weekday(k)}`,
  /** 12.19 SAT */
  ticketDay: (k: DateKey) => `${fmt.dotMonthDay(k)} ${WEEKDAYS_EN[parse(k).getDay()]}`,
  /** 12.12–13 (같은 달) / 12.31–1.1 / 하루면 12.12 */
  dotRange: (a: DateKey, b?: DateKey) => {
    const start = `${parse(a).getMonth() + 1}.${parse(a).getDate()}`;
    if (!b || b === a) return start;
    const sameMonth = parse(a).getMonth() === parse(b).getMonth() && parse(a).getFullYear() === parse(b).getFullYear();
    return `${start}–${sameMonth ? parse(b).getDate() : `${parse(b).getMonth() + 1}.${parse(b).getDate()}`}`;
  },
  /** '26.12.02 */
  filmLabel: (k: DateKey) => `'${k.slice(2, 4)}.${k.slice(5, 7)}.${k.slice(8, 10)}`,
  /** '26 12 02 */
  filmStamp: (k: DateKey) => `'${k.slice(2, 4)} ${k.slice(5, 7)} ${k.slice(8, 10)}`,
  /** 26.12 */
  roll: (k: DateKey) => `${k.slice(2, 4)}.${k.slice(5, 7)}`,
  /** 오후 9:40 (한국 시간 기준. TODO: 기기 시간대 설정 반영) */
  time: (iso: string) => {
    const d = new Date(new Date(iso).getTime() + 9 * 3_600_000);
    const h = d.getUTCHours();
    const ampm = h < 12 ? '오전' : '오후';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${ampm} ${h12}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  },
};

/** 방금 / 12분 전 / 오후 9:40 */
export function ago(iso: string, now = Date.now()): string {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 0 || minutes >= 60) return fmt.time(iso);
  return minutes === 0 ? '방금' : `${minutes}분 전`;
}

/** 시각이 속한 날짜. fmt.time과 같은 한국 시간 기준 (TODO: 기기 시간대 설정 반영) */
export function dayOf(iso: string): DateKey {
  const d = new Date(new Date(iso).getTime() + 9 * 3_600_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** 오늘 / 어제 / 12월 1일 */
export function dayLabel(iso: string, todayKey: DateKey): string {
  const day = dayOf(iso);
  if (day === todayKey) return '오늘';
  return day === addDays(todayKey, -1) ? '어제' : fmt.monthDay(day);
}

/** 방금 / 12분 전 / 3시간 전 / 오후 9:40 (어제부터) */
export function newsTime(iso: string, todayKey: DateKey, now: number): string {
  const hours = Math.floor((now - new Date(iso).getTime()) / 3_600_000);
  return hours >= 1 && hours < 24 && dayOf(iso) === todayKey ? `${hours}시간 전` : ago(iso, now);
}

/** D-2 / D-day / D+1 */
export function dDay(from: DateKey, to: DateKey): string {
  const n = diffDays(from, to);
  if (n === 0) return 'D-day';
  return n > 0 ? `D-${n}` : `D+${-n}`;
}

/** 오늘이거나 그 뒤의 첫 만남(events는 날짜 오름차순). 여러 날 이어지는 만남은 끝나는 날까지 다음 만남이다 */
export function nextMeet(events: readonly ScheduleEvent[], now: DateKey): ScheduleEvent | undefined {
  return events.find((e) => e.kind === 'meet' && (e.endDate ?? e.date) >= now);
}

/** 만남까지 남은 날. 이미 시작한(진행 중인) 만남은 D-day */
export function meetDDay(meet: ScheduleEvent, now: DateKey): string {
  return meet.date <= now ? 'D-day' : dDay(now, meet.date);
}

export function monthKey(k: DateKey): string {
  return k.slice(0, 7);
}
