import type { DateKey, Photo } from '@/data/types';

/** 한 롤은 스물네 장 */
export const ROLL_SIZE = 24;

export interface RollFrame {
  photo: Photo;
  /** 날이 바뀌는 칸에 찍히는 날짜와 그날의 장수. 롤이 새로 시작하는 칸에도 찍는다 */
  stamp?: { date: DateKey; count: number };
}

/**
 * 한 달 사진을 찍은 순서대로 24장씩 롤에 감는다 (피그마 C6 '롤은 이렇게 감겨요').
 * 날짜별로 칸을 나누지 않아서 하루 중간에서도 다음 롤로 넘어간다.
 */
export function windRolls(photos: readonly Photo[]): RollFrame[][] {
  const ordered = [...photos].sort((a, b) => a.takenOn.localeCompare(b.takenOn) || a.createdAt.localeCompare(b.createdAt));
  const counts = new Map<DateKey, number>();
  for (const p of ordered) counts.set(p.takenOn, (counts.get(p.takenOn) ?? 0) + 1);
  const rolls: RollFrame[][] = [];
  ordered.forEach((photo, i) => {
    if (i % ROLL_SIZE === 0) rolls.push([]);
    const stamped = i % ROLL_SIZE === 0 || ordered[i - 1].takenOn !== photo.takenOn;
    rolls[rolls.length - 1].push({ photo, stamp: stamped ? { date: photo.takenOn, count: counts.get(photo.takenOn) ?? 1 } : undefined });
  });
  return rolls;
}
