import type { Member, MemberId, Photo } from '@/data/types';

/**
 * 상대가 글귀를 쓴 사진인지. 글귀는 쓴 사람만 고치고, 그 사진도 그 사람만 지운다.
 * 커플을 떠난 사람(지금 멤버가 아닌 사람)의 글귀는 막지 않는다.
 */
export function isCaptionLocked(photo: Pick<Photo, 'caption' | 'captionBy'>, me: MemberId, members: readonly Pick<Member, 'id'>[]): boolean {
  if (!photo.caption || photo.captionBy === undefined || photo.captionBy === me) return false;
  return members.some((m) => m.id === photo.captionBy);
}
