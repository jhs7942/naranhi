import type { SupabaseClient } from '@supabase/supabase-js';

import type { QuizRepository } from '../repositories';
import type { QuizAnswer, QuizDay } from '../types';

/** 함수가 서버에 없을 때의 오류. docs/sql/2027-01-02-solo-quiz.sql을 적용하기 전이다 */
const NO_FUNCTION = 'PGRST202';

/** 오늘의 퀴즈. 정답은 서버가 기록을 보고 정하므로 인터넷이 필요하다 */
export function createSupabaseQuiz(client: SupabaseClient): QuizRepository {
  return {
    async getDay(day) {
      const { data, error } = await client.rpc('get_quiz', { p_day: day });
      if (error?.code === NO_FUNCTION) return undefined;
      if (error) throw new Error(`퀴즈: ${error.message}`);
      return data as QuizDay;
    },
    async answer(day, question, pick) {
      const { data, error } = await client.rpc('answer_quiz', { p_day: day, p_question: question, p_pick: pick });
      if (error) throw new Error(`퀴즈 답: ${error.message}`);
      return data as QuizAnswer;
    },
  };
}
