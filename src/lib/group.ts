import type { DateKey, DiaryEntry, MemberId } from '@/data/types';

/** 이미 정렬된 목록에서 key가 같은 이웃끼리 묶는다 */
export function groupBy<T>(items: readonly T[], key: (item: T) => string): { key: string; items: T[] }[] {
  const out: { key: string; items: T[] }[] = [];
  for (const item of items) {
    const k = key(item);
    const last = out[out.length - 1];
    if (last?.key === k) last.items.push(item);
    else out.push({ key: k, items: [item] });
  }
  return out;
}

/** 날짜마다 글을 쓴 사람 */
export function authorsByDate(entries: readonly DiaryEntry[]): Map<DateKey, Set<MemberId>> {
  const map = new Map<DateKey, Set<MemberId>>();
  for (const e of entries) map.set(e.date, (map.get(e.date) ?? new Set()).add(e.authorId));
  return map;
}
