import AsyncStorage from '@react-native-async-storage/async-storage';

import { questionOf, type QuizRecords } from '@/lib/quiz';
import type { QuizRepository } from '../repositories';
import type { QuizAnswer } from '../types';

const KEY = 'naranhi/quiz/day';

/** 목업 퀴즈. 서버 대신 기록을 보고 채점하고 이 기기에만 적어 둔다 */
export function createMockQuiz(readRecords: () => Promise<QuizRecords>): QuizRepository {
  const read = async (day: string): Promise<QuizAnswer[]> => {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as { day: string; answers: QuizAnswer[] } | null;
    return saved?.day === day ? saved.answers : [];
  };
  return {
    getDay: async (day) => ({ answers: await read(day), recent: [] }),
    async answer(day, question, pick) {
      const target = questionOf(question, await readRecords(), day);
      if (!target) throw new Error('기록이 지워져 채점할 수 없어요');
      const answer: QuizAnswer = { question, pick, answer: target.answer, correct: pick === target.answer };
      await AsyncStorage.setItem(KEY, JSON.stringify({ day, answers: [...(await read(day)), answer] }));
      return answer;
    },
  };
}
