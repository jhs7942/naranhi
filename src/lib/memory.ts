import type { Photo } from '@/data/types';

/** 홈 추억으로 쓰는 사진. 네컷은 사진첩에서 따로 모아 보므로 뺀다 */
export function memoryPhotos(photos: readonly Photo[]): Photo[] {
  return photos.filter((p) => p.kind === 'photo');
}

/**
 * 홈에서 다음에 보여 줄 추억을 고른다.
 * - 글귀가 없는 사진을 먼저, 글귀가 있는 사진은 그다음에 보여 준다. 같은 조건 안에서는 무작위다.
 * - seenIds(이미 보여 준 사진)는 건너뛴다. 모두 봤으면 방금 본 사진만 빼고 처음부터 다시 고른다.
 * - 네컷은 사진첩에서 따로 모아 보므로 뺀다.
 */
export function pickMemory(photos: readonly Photo[], seenIds: readonly string[] = []): Photo | undefined {
  const all = memoryPhotos(photos);
  const unseen = all.filter((p) => !seenIds.includes(p.id));
  const others = all.filter((p) => p.id !== seenIds.at(-1));
  // 사진이 한 장뿐이면 others도 비므로 같은 사진을 그대로 쓴다
  const pool = [unseen, others, all].find((list) => list.length > 0) ?? [];
  const withoutCaption = pool.filter((p) => !p.caption);
  const candidates = withoutCaption.length > 0 ? withoutCaption : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/** 필름 보기에서 한 줄로 이어 붙일 사진들. 오래된 사진이 위, 최근 사진이 아래다 */
export function filmRoll(photos: readonly Photo[]): Photo[] {
  return memoryPhotos(photos).sort((a, b) => a.takenOn.localeCompare(b.takenOn));
}

/** 사진이 필름에서 몇 번째인지 (1부터). 필름에 없으면 0 */
export function filmNumber(roll: readonly Photo[], photo: Photo): number {
  return roll.findIndex((p) => p.id === photo.id) + 1;
}

/**
 * 필름 띠에서 지금 사진의 위아래에 놓을 사진.
 * 위에는 방금까지 본 사진을 가까운 순서로 두어 '다른 추억'을 누르면 띠가 한 칸 올라가는 것처럼 보이게 하고,
 * 모자라면 필름에서 앞선 사진으로 채운다. 아래에는 필름에서 뒤따르는 사진을 둔다.
 */
export function filmNeighbors(roll: readonly Photo[], current: Photo, seenIds: readonly string[], count: number) {
  const at = roll.findIndex((p) => p.id === current.id);
  const byId = new Map(roll.map((p) => [p.id, p]));
  const seen = seenIds.slice(0, -1).reverse().flatMap((id) => (id === current.id || !byId.has(id) ? [] : [byId.get(id)!]));
  const before = roll.slice(0, Math.max(at, 0)).reverse();
  const after = roll.slice(at + 1).concat(roll.slice(0, Math.max(at, 0)));
  const above = [...new Map([...seen, ...before].map((p) => [p.id, p])).values()].slice(0, count);
  const below = after.filter((p) => !above.some((a) => a.id === p.id)).slice(0, count);
  return { above, below };
}
