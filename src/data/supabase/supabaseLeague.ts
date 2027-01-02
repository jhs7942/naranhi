import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { LeagueRepository } from '../repositories';
import type { League } from '../types';

/** 함수가 서버에 없을 때의 오류. docs/sql/2027-01-01-weekly-league.sql을 적용하기 전이다 */
const NO_FUNCTION = 'PGRST202';

/** 주간 리그. 서버 함수만 부르고, 순위는 늘 최신이어야 하므로 기기에 저장하지 않는다 */
export function createSupabaseLeague(client: SupabaseClient, userId: string): LeagueRepository {
  const seenKey = `naranhi/u/${userId}/leagueResultSeen`;
  return {
    async getLeague() {
      const { data, error } = await client.rpc('get_league');
      if (error?.code === NO_FUNCTION) return { status: 'unavailable' };
      if (error) throw new Error(`리그: ${error.message}`);
      const saved = data as League | null;
      if (!saved) return { status: 'notJoined' };
      // 퀴즈 점수를 더하기 전의 서버는 quiz를 주지 않는다
      const league: League = { ...saved, today: { ...saved.today, quiz: saved.today.quiz ?? 0 } };
      const seen = await AsyncStorage.getItem(seenKey);
      return { status: 'joined', league, resultSeen: !league.lastResult || seen === league.lastResult.weekStart };
    },
    async join(division) {
      const { data: current, error: readError } = await client.rpc('get_league');
      // 서버에 리그가 아직 없으면 고른 것을 둘 곳이 없다. 온보딩을 막지 않고 넘어간다
      if (readError?.code === NO_FUNCTION) return;
      if (readError) throw new Error(`리그: ${readError.message}`);
      const joined = (current as League | null)?.division;
      if (joined === division) return;
      if (joined) {
        const { error } = await client.rpc('leave_league');
        if (error) throw new Error(`리그 바꾸기: ${error.message}`);
      }
      const { data: nickname, error: drawError } = await client.rpc('draw_league_nickname');
      if (drawError) throw new Error(`별명 뽑기: ${drawError.message}`);
      const { error } = await client.rpc('join_league', { p_division: division, p_nickname: nickname });
      if (error) throw new Error(`리그 참가: ${error.message}`);
    },
    markResultSeen: (weekStart) => AsyncStorage.setItem(seenKey, weekStart),
  };
}
