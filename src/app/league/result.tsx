import { router } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PaperCard, Screen } from '@/components/paper';
import { PanelButton } from '@/components/BottomPanel';
import { LeagueTicket } from '@/components/league/LeagueTicket';
import { ScreenHeader } from '@/components/ui';
import { Waiting } from '@/components/Waiting';
import { useQuery, useRepositories } from '@/data/DataProvider';
import { addDays, parse } from '@/lib/date';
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
      <Screen>
        <ScreenHeader title="지난주 결과" />
        {data && !error ? (
          <View style={styles.none}>
            <Text style={text('regular', 15, 22, colors.text2)}>지난주 결과가 없어요</Text>
          </View>
        ) : (
          <Waiting failed={error ? '결과를 불러오지 못했어요' : undefined} onRetry={refresh} />
        )}
      </Screen>
    );
  }
  const { tier, title, body } = resultOf(result);
  const moved = tier !== result.tier;
  return (
    <Screen>
      <ScreenHeader title="지난주 결과" />
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={text('bold', 26, 37, colors.text, { letterSpacing: -0.6 })}>{title}</Text>
        <Text style={text('regular', 14, 22, colors.text2, { paddingTop: 6 })}>{body}</Text>
        <View style={styles.tickets}>
          {moved ? <LeagueTicket tier={result.tier} tilt={-7} faded style={{ marginRight: 46, marginBottom: -30, transform: [{ rotate: '-7deg' }, { scale: 0.8 }] }} /> : null}
          <LeagueTicket tier={tier} tilt={4} />
        </View>
        <PaperCard tilt={-0.5} style={styles.stats}>
          <Text style={text('mono', 11, 16, colors.inkSoft)}>
            {twoDigits(result.weekStart)} ~ {twoDigits(addDays(result.weekStart, 6))}
          </Text>
          <View style={styles.statRow}>
            <Stat label="순위" value={result.place} unit="위" />
            <Stat label="점수" value={result.points} unit="점" />
            <Stat label="기록한 날" value={result.days} unit="일" />
          </View>
        </PaperCard>
      </ScrollView>
      <View style={styles.footer}>
        <PanelButton label="이번 주 순위 보기" onPress={() => router.replace('/league')} />
      </View>
    </Screen>
  );
}

/** 12.14 */
const twoDigits = (key: string) => `${parse(key).getMonth() + 1}.${String(parse(key).getDate()).padStart(2, '0')}`;

function Stat({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <View accessible style={styles.stat}>
      <Text style={text('regular', 12, 18, colors.inkSoft)}>{label}</Text>
      <View style={styles.value}>
        <Text style={text('numeral', 42, 50, colors.ink)}>{value}</Text>
        <Text style={text('medium', 13, 19, colors.ink, { paddingBottom: 8 })}>{unit}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  none: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 28, paddingTop: 20, paddingBottom: 24 },
  tickets: { minHeight: 290, alignItems: 'center', justifyContent: 'center' },
  stats: { paddingHorizontal: 20, paddingVertical: 18 },
  statRow: { flexDirection: 'row', marginTop: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.inkLine },
  stat: { flex: 1, gap: 2 },
  value: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  footer: { paddingHorizontal: 28, paddingTop: 8, paddingBottom: 16 },
});
