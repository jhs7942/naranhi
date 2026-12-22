import type { Photo } from '@/data/types';

/**
 * 홈에서 다음에 보여 줄 추억을 고른다.
 * - 글귀가 없는 사진을 먼저, 글귀가 있는 사진은 그다음에 보여 준다. 같은 조건 안에서는 무작위다.
 * - seenIds(이미 보여 준 사진)는 건너뛴다. 모두 봤으면 방금 본 사진만 빼고 처음부터 다시 고른다.
 * - 네컷은 사진첩에서 따로 모아 보므로 뺀다.
 */
export function pickMemory(photos: readonly Photo[], seenIds: readonly string[] = []): Photo | undefined {
  const all = photos.filter((p) => p.kind === 'photo');
  const unseen = all.filter((p) => !seenIds.includes(p.id));
  const others = all.filter((p) => p.id !== seenIds.at(-1));
  // 사진이 한 장뿐이면 others도 비므로 같은 사진을 그대로 쓴다
  const pool = [unseen, others, all].find((list) => list.length > 0) ?? [];
  const withoutCaption = pool.filter((p) => !p.caption);
  const candidates = withoutCaption.length > 0 ? withoutCaption : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
