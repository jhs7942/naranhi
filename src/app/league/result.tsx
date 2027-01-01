import { router } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PanelButton } from '@/components/BottomPanel';
import { LeagueTicket } from '@/components/league/LeagueTicket';
import { LeagueWaiting } from '@/components/league/LeagueWaiting';
import { Icon, ScreenHeader } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import { addDays, fmt } from '@/lib/date';
import { resultOf } from '@/lib/league';
import { colors, text } from '@/theme/tokens';

/** L7~L9 지난주 결과 (승급, 유지, 강등) */
export default function LeagueResultScreen() {
  const repos = useRepositories();
  const { data, error, refresh } = useQuery((r) => r.league.getLeague());
  const result = data?.status === 'joined' ? data.league.lastResult : undefined;
  const week = result?.weekStart;
  // 결과를 화면에 띄웠으면 본 것으로 적는다. 홈의 '결과가 나왔어요'가 사라진다
  useEffect(() => {
    if (week) repos.league.markResultSeen(week).catch(() => undefined);
  }, [repos, week]);

  if (!result) {
    return (
      <SafeAreaView style={styles.screen}>
        <ScreenHeader title="지난주 결과" />
        {data && !error ? (
          <View style={styles.none}>
            <Text style={text('regular', 15, 22, colors.text2)}>지난주 결과가 없어요</Text>
          </View>
        ) : (
          <LeagueWaiting failed={error ? '결과를 불러오지 못했어요' : undefined} onRetry={refresh} />
        )}
      </SafeAreaView>
    );
  }
  const { tier, title, body } = resultOf(result);
  const moved = tier !== result.tier;
  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title="지난주 결과" />
      <ScrollView contentContainerStyle={styles.body}>
        {moved ? (
          <>
            <LeagueTicket tier={result.tier} weekStart={result.weekStart} faded />
            <Icon name="chevronDownMd" size={20} style={{ marginVertical: 10 }} />
          </>
        ) : null}
        <LeagueTicket tier={tier} weekStart={moved ? addDays(result.weekStart, 7) : result.weekStart} />
        <Text style={text('bold', 24, 34, colors.ink, { letterSpacing: -0.5, paddingTop: 28 })}>{title}</Text>
        <Text style={text('regular', 14, 22, colors.text2, { paddingTop: 6 })}>{body}</Text>
        <Text style={text('regular', 13, 19, colors.gray, { paddingTop: 32, paddingBottom: 10 })}>{fmt.dotRange(result.weekStart, addDays(result.weekStart, 6))}</Text>
        <View style={styles.stats}>
          <Stat label="순위" value={`${result.place}위`} />
          <Stat label="점수" value={`${result.points}점`} />
          <Stat label="기록한 날" value={`${result.days}일`} />
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <PanelButton label="이번 주 순위 보기" onPress={() => router.replace('/league')} />
      </View>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={text('regular', 12, 18, colors.gray)}>{label}</Text>
      <Text style={text('bold', 20, 28)}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  none: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 36, paddingBottom: 24 },
  stats: { flexDirection: 'row', alignSelf: 'stretch', paddingVertical: 16, borderRadius: 16, backgroundColor: colors.surface },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  footer: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 },
});
