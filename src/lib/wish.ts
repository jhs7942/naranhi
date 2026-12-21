import type { DateKey, Photo, ScheduleEvent, WishItem } from '@/data/types';
import { toKey } from '@/lib/date';

/**
 * 이룬 날짜가 없는 예전 위시는 연결된 사진이나 지난 약속의 날짜를 쓴다.
 * 오늘은 부르는 쪽이 넘긴다. 날짜가 바뀌면 다시 계산되도록 화면이 todayKey를 의존성에 넣는다.
 */
export function completedWishDate(wish: WishItem, todayKey: DateKey, photo?: Photo, event?: ScheduleEvent) {
  if (wish.doneAt) return toKey(new Date(wish.doneAt));
  return photo?.takenOn ?? (event && event.date <= todayKey ? event.date : undefined);
}
