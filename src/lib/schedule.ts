import type { ScheduleColor, ScheduleEvent, ScheduleKind } from '@/data/types';

/** '만나는 날'을 나타내는 일정 색. 일정을 이 색으로 고르면 만나는 날이 되고, 다음 만남 D-day가 이 일정을 센다 */
export const MEET_COLOR: ScheduleColor = 'black';

/** 사람이 고른 색으로 정하는 일정 종류. 기념일(anniversary)은 앱이 만들므로 여기서 나오지 않는다 */
export function kindOfColor(color: ScheduleColor): Extract<ScheduleKind, 'meet' | 'normal'> {
  return color === MEET_COLOR ? 'meet' : 'normal';
}

/** 색 칸이 없던 때 만든 일정의 색 (kindOfColor의 반대 방향) */
export const COLOR_OF_KIND: Record<ScheduleKind, ScheduleColor> = { meet: MEET_COLOR, normal: 'blue', anniversary: 'red' };

/** 날짜 오름차순 */
export const byDate = (a: ScheduleEvent, b: ScheduleEvent) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
