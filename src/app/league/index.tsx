import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PaperCard, Screen } from '@/components/paper';
import { PanelButton } from '@/components/BottomPanel';
import { TodayPoints } from '@/components/league/LeaguePoints';
import { LeagueTicket } from '@/components/league/LeagueTicket';
import { ScreenHeader } from '@/components/ui';
import { Waiting } from '@/components/Waiting';
import { useQuery } from '@/data/DataProvider';
import type { League, LeagueRow } from '@/data/types';
import { todayInKorea } from '@/lib/date';
import { DIVISION_LABEL, downLine, pointsToUp, standingLine, upLine } from '@/lib/league';
import { colors, text } from '@/theme/tokens';

/** L3~L5 리그. 첫 기록 전과 이번 주 순위를 한 주소에서 보여 준다. 참가는 온보딩이나 홈에서 이미 했다 */
export default function LeagueScreen() {
  const { data, error, reload, refresh } = useQuery(async (r) => {
    // 일기를 함께 읽으면 아직 못 올린 글도 이때 올라간다
    const [state, couple, entries] = await Promise.all([r.league.getLeague(), r.couple.getCouple(), r.diary.listEntriesByDate(todayInKorea())]);
    return { state, unsent: entries.some((e) => e.authorId === couple.meId && e.syncState === 'pending') };
  });
  useFocusEffect(useCallback(() => reload(), [reload]));
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const state = data?.state;
  if (state?.status !== 'joined') {
    return (
      <Screen>
        <ScreenHeader title="주간 리그" />
        <Waiting failed={error || state ? '리그를 불러오지 못했어요' : undefined} onRetry={refresh} />
      </Screen>
    );
  }

  const { league } = state;
  // 점수는 서버가 매긴다. 글이 올라가기 전에는 점수를 미리 더하지 않고 올리는 중이라고만 알린다
  const sending = !league.today.wrote && data?.unsent;
  return (
    <Screen>
      <ScreenHeader title={`${DIVISION_LABEL[league.division]} 리그`} action={{ label: '규칙', onPress: () => router.push('/league/rules') }} />
      <ScrollView contentContainerStyle={styles.body} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.gray} />}>
        {error ? <Text style={styles.stale}>최신 순위를 불러오지 못했어요. 아래로 당겨 다시 불러올 수 있어요.</Text> : null}
        {league.rows.length ? <Standings league={league} /> : <BeforeFirst league={league} />}
      </ScrollView>
      {league.today.wrote ? null : (
        <View style={styles.footer}>
          {sending ? <Text style={styles.sending}>오늘 기록을 올리는 중이에요. 올라가면 점수에 반영돼요.</Text> : <PanelButton label={league.rows.length ? '오늘 이야기 남기기' : '첫 기록 남기기'} onPress={() => router.push('/compose')} />}
        </View>
      )}
    </Screen>
  );
}

/** L3 이번 주 첫 기록 전. 월요일 오전 9시 전에는 기록이 있어도 조가 아직 없다 */
function BeforeFirst({ league }: { league: League }) {
  return (
    <>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={text('bold', 25, 37, colors.text, { letterSpacing: -0.6 })}>{league.settling ? '지난주 결과를\n정하고 있어요' : '아직 순위가\n없어요'}</Text>
          <Text style={text('regular', 13, 20, colors.text2, { paddingTop: 4 })}>{league.settling ? '오전 9시가 지나면 이번 주 순위가 보여요.' : '첫 점수를 받으면\n같은 등급과 겨뤄요.'}</Text>
        </View>
        <LeagueTicket tier={league.tier} size="medium" tilt={4} style={styles.ticket} />
      </View>
      <TodayPoints today={league.today} />
    </>
  );
}

/** L4·L5 이번 주 순위. 승급선과 강등선은 서버가 준 구역이 바뀌는 자리에 긋는다 */
function Standings({ league }: { league: League }) {
  const { rows, tier } = league;
  const gap = pointsToUp(league);
  return (
    <>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <View style={styles.place}>
            <Text style={text('numeral', 58, 64)}>{rows.find((row) => row.isMe)?.place}</Text>
            <Text style={text('regular', 14, 20, colors.text2, { paddingBottom: 8 })}>위</Text>
          </View>
          <Text style={text('bold', 15, 22, colors.text, { paddingTop: 2 })}>{gap > 0 ? `승급까지 ${gap}점` : standingLine(league)}</Text>
          <Text style={text('regular', 12, 18, colors.gray, { paddingTop: 2 })}>일요일 밤 12시 마감</Text>
        </View>
        <LeagueTicket tier={tier} size="medium" tilt={4} style={styles.ticket} />
      </View>
      <TodayPoints today={league.today} />
      <PaperCard style={styles.list}>
        {rows.map((row, i) => {
          const before = rows[i - 1]?.zone;
          return (
            <Fragment key={`${row.place}-${i}`}>
              {before === 'up' && row.zone !== 'up' ? <CutLine label={upLine(tier)} color={colors.pen} /> : null}
              {before !== 'down' && row.zone === 'down' ? <CutLine label={downLine(tier)} color="#b93a26" /> : null}
              <StandingRow row={row} line={i > 0 && before === row.zone} />
            </Fragment>
          );
        })}
      </PaperCard>
    </>
  );
}

function StandingRow({ row, line }: { row: LeagueRow; line: boolean }) {
  const family = row.isMe ? 'bold' : 'medium';
  return (
    <View accessible accessibilityLabel={`${row.place}위 ${row.nickname}${row.isMe ? ', 나' : ''}, ${row.points}점`} style={[styles.row, line && styles.rowLine, row.isMe && styles.me]}>
      <View style={styles.rank}>
        {row.isMe ? <Image source={require('@/assets/paper/pen-circle.svg')} style={styles.circle} contentFit="fill" /> : null}
        <Text style={text('numeral', 21, 28, row.isMe ? colors.pen : colors.ink)}>{row.place}</Text>
      </View>
      <Text numberOfLines={1} style={text(family, 14, 21, colors.ink, { flexShrink: 1 })}>
        {row.nickname}
      </Text>
      {row.isMe ? (
        <View style={styles.badge}>
          <Text style={text('bold', 10.5, 15, colors.white)}>나</Text>
        </View>
      ) : null}
      <Text style={text(family, 14, 21, colors.ink, { flex: 1, textAlign: 'right' })}>{row.points}점</Text>
    </View>
  );
}

function CutLine({ label, color }: { label: string; color: string }) {
  return (
    <View style={styles.cut}>
      <Text style={text('medium', 12, 18, color)}>{label}</Text>
      <View style={[styles.cutRule, { borderColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  stale: text('regular', 12.5, 18, colors.warn, { textAlign: 'center', paddingTop: 14 }),
  sending: text('regular', 13, 19, colors.text2, { textAlign: 'center', paddingVertical: 14 }),
  ticket: { marginTop: 6, marginLeft: 8 },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 8, paddingBottom: 18 },
  place: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  list: { marginTop: 20, paddingVertical: 4 },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.inkLine },
  me: { backgroundColor: 'rgba(36,82,200,0.1)' },
  rank: { width: 40, height: 30, marginRight: 4, alignItems: 'center', justifyContent: 'center' },
  circle: { position: 'absolute', width: 40, height: 30 },
  badge: { minWidth: 22, alignItems: 'center', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 9, backgroundColor: colors.pen },
  cut: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, paddingHorizontal: 18 },
  cutRule: { flex: 1, borderTopWidth: 1, borderStyle: 'dashed' },
  footer: { paddingHorizontal: 28, paddingTop: 8, paddingBottom: 16 },
});
