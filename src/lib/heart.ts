import type { MemberId } from '@/data/types';

/** 하트를 누른 사람 목록에서 memberId를 넣거나 뺀다. 화면의 먼저 바꾸기와 저장소 구현이 같은 규칙을 쓴다 */
export function toggleHeartedBy(heartedBy: MemberId[], memberId: MemberId): MemberId[] {
  return heartedBy.includes(memberId) ? heartedBy.filter((m) => m !== memberId) : [...heartedBy, memberId];
}
