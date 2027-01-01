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
      const league = data as League | null;
      if (!league) return { status: 'notJoined' };
      const seen = await AsyncStorage.getItem(seenKey);
      return { status: 'joined', league, resultSeen: !league.lastResult || seen === league.lastResult.weekStart };
    },
    async drawNickname() {
      const { data, error } = await client.rpc('draw_league_nickname');
      if (error) throw new Error(`별명 뽑기: ${error.message}`);
      return data as string;
    },
    async join(division, nickname) {
      const { error } = await client.rpc('join_league', { p_division: division, p_nickname: nickname });
      if (error) throw new Error(`리그 참가: ${error.message}`);
    },
    async leave() {
      const { error } = await client.rpc('leave_league');
      if (error) throw new Error(`리그 그만두기: ${error.message}`);
    },
    markResultSeen: (weekStart) => AsyncStorage.setItem(seenKey, weekStart),
  };
}
