import type { Photo, ScheduleEvent, WishItem } from '@/data/types';
import { today, toKey } from '@/lib/date';

/** 이룬 날짜가 없는 예전 위시는 연결된 사진이나 지난 약속의 날짜를 쓴다. */
export function completedWishDate(wish: WishItem, photo?: Photo, event?: ScheduleEvent) {
  if (wish.doneAt) return toKey(new Date(wish.doneAt));
  return photo?.takenOn ?? (event && event.date <= today() ? event.date : undefined);
}
