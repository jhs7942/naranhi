import { router } from 'expo-router';
import { Text, View } from 'react-native';

import type { LeagueState } from '@/data/types';
import { homeLine } from '@/lib/league';
import { colors, text } from '@/theme/tokens';
import { HOME_LINE_HEIGHT, HomeLine } from './HomeLine';

/** 홈 맨 아래의 이번 주 리그(L1). 늦게 와도 위의 노트 크기가 바뀌지 않게 자리를 비워 둔다 */
export function HomeLeague({ league, loading }: { league?: LeagueState; loading: boolean }) {
  if (loading) return <View style={{ height: HOME_LINE_HEIGHT }} />;
  const line = league && homeLine(league);
  if (!line) return null;
  return (
    <HomeLine label="이번 주 리그" value={line.value} dot={line.href === '/league/result'} onPress={() => router.push(line.href)}>
      {line.note ? <Text style={text('regular', 13, 20, colors.note.creamDim)}>{line.note}</Text> : null}
    </HomeLine>
  );
}
