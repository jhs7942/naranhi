import type { QuizRecords } from '@/lib/quiz';
import type { Repositories } from './repositories';

/** 퀴즈를 낼 기록을 한꺼번에 읽는다 (홈) */
export async function readQuizRecords(r: Repositories): Promise<QuizRecords> {
  const [couple, photos, entries, events, wishes] = await Promise.all([r.couple.getCouple(), r.photos.listPhotos(), r.diary.listEntries(), r.schedule.listEvents(), r.wishlist.listItems()]);
  return { couple, photos, entries, events, wishes };
}
