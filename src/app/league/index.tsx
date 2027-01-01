import { router, useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PanelButton } from '@/components/BottomPanel';
import { LeagueJoin } from '@/components/league/LeagueJoin';
import { LeaguePoints } from '@/components/league/LeaguePoints';
import { LeagueTicket } from '@/components/league/LeagueTicket';
import { LeagueWaiting } from '@/components/league/LeagueWaiting';
import { ScreenHeader } from '@/components/ui';
import { useQuery } from '@/data/DataProvider';
import type { League, LeagueRow } from '@/data/types';
import { today } from '@/lib/date';
import { DAILY_MAX, DIVISION_LABEL, downLine, standingLine, todayPoints, upLine } from '@/lib/league';
import { colors, text } from '@/theme/tokens';

/** L2~L5 리그. 참가하기, 첫 기록 전, 이번 주 순위를 한 주소에서 보여 준다 */
export default function LeagueScreen() {
  const { data, error, reload, refresh } = useQuery(async (r) => {
    // 일기를 함께 읽으면 아직 못 올린 글도 이때 올라간다
    const [state, couple, entries] = await Promise.all([r.league.getLeague(), r.couple.getCouple(), r.diary.listEntriesByDate(today())]);
    return { state, unsent: entries.some((e) => e.authorId === couple.meId && e.syncState === 'pending') };
  });
  useFocusEffect(useCallback(() => reload(), [reload]));
  const [refreshing, setRefreshing] = useState(false);
  /** 참가는 됐는데 이어서 순위를 읽지 못했을 때, 참가 화면을 다시 보여 주지 않는다 */
  const [joined, setJoined] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const state = data?.state;
  if (state?.status !== 'joined') {
    return (
      <SafeAreaView style={styles.screen}>
        <ScreenHeader title="주간 리그" />
        {state?.status === 'notJoined' && !joined ? (
          <LeagueJoin
            onJoined={() => {
              setJoined(true);
              return refresh();
            }}
          />
        ) : (
          <LeagueWaiting failed={joined && error ? '참가했어요. 순위는 아직 불러오지 못했어요' : error || state?.status === 'unavailable' ? '리그를 불러오지 못했어요' : undefined} onRetry={refresh} />
        )}
      </SafeAreaView>
    );
  }

  const { league } = state;
  // 점수는 서버가 매긴다. 글이 올라가기 전에는 점수를 미리 더하지 않고 올리는 중이라고만 알린다
  const sending = !league.today.wrote && data?.unsent;
  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title={`${DIVISION_LABEL[league.division]} 리그`} action={{ label: '규칙', onPress: () => router.push('/league/rules') }} />
      <ScrollView contentContainerStyle={styles.body} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.gray} />}>
        <View style={styles.ticket}>
          <LeagueTicket tier={league.tier} weekStart={league.weekStart} />
        </View>
        {error ? <Text style={styles.stale}>최신 순위를 불러오지 못했어요. 아래로 당겨 다시 불러올 수 있어요.</Text> : null}
        {league.rows.length ? <Standings league={league} /> : <BeforeFirst league={league} />}
      </ScrollView>
      {league.today.wrote ? null : (
        <View style={styles.footer}>
          {sending ? <Text style={styles.sending}>오늘 기록을 올리는 중이에요. 올라가면 점수에 반영돼요.</Text> : <PanelButton label="오늘 이야기 남기기" onPress={() => router.push('/compose')} />}
        </View>
      )}
    </SafeAreaView>
  );
}

/** L3 이번 주 첫 기록 전. 월요일 오전 9시 전에는 기록이 있어도 조가 아직 없다 */
function BeforeFirst({ league }: { league: League }) {
  return (
    <>
      <Text style={styles.title}>{league.settling ? '지난주 결과를 정하고 있어요' : '아직 순위가 없어요'}</Text>
      <Text style={styles.sub}>{league.settling ? '오전 9시가 지나면 이번 주 순위가 보여요.' : '첫 기록을 남기면 같은 등급과 겨뤄요.'}</Text>
      <View style={styles.todayHead}>
        <Text style={text('medium', 13, 19, colors.gray)}>오늘 받은 점수</Text>
        <Text style={text('bold', 15, 22)}>
          {todayPoints(league.today)} / {DAILY_MAX}점
        </Text>
      </View>
      <LeaguePoints today={league.today} />
    </>
  );
}

/** L4·L5 이번 주 순위. 승급선과 강등선은 서버가 준 구역이 바뀌는 자리에 긋는다 */
function Standings({ league }: { league: League }) {
  const { rows, tier } = league;
  return (
    <>
      <Text style={styles.title}>{standingLine(league)}</Text>
      <Text style={styles.sub}>일요일 밤 12시에 마감해요</Text>
      <View style={styles.list}>
        {rows.map((row, i) => {
          const before = rows[i - 1]?.zone;
          return (
            <Fragment key={`${row.place}-${i}`}>
              {before === 'up' && row.zone !== 'up' ? <CutLine label={upLine(tier)} color={colors.text2} /> : null}
              {before !== 'down' && row.zone === 'down' ? <CutLine label={downLine(tier)} color={colors.warn} /> : null}
              <StandingRow row={row} />
            </Fragment>
          );
        })}
      </View>
      <Text style={text('regular', 12, 18, colors.gray, { paddingTop: 12 })}>경계에서 점수가 같으면 유리한 쪽으로 정해요.</Text>
    </>
  );
}

function StandingRow({ row }: { row: LeagueRow }) {
  const family = row.isMe ? 'bold' : 'regular';
  return (
    <View accessible accessibilityLabel={`${row.place}위 ${row.nickname}${row.isMe ? ', 나' : ''}, ${row.points}점`} style={[styles.row, row.isMe && styles.me]}>
      <Text style={text('batangBold', 18, 24, row.isMe ? colors.white : colors.text2, { width: 34 })}>{row.place}</Text>
      <Text numberOfLines={1} style={text(family, 15, 22, row.isMe ? colors.white : colors.ink, { flex: 1 })}>
        {row.nickname}
      </Text>
      <Text style={text(family, 15, 22, row.isMe ? colors.white : colors.ink)}>{row.points}점</Text>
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
  screen: { flex: 1, backgroundColor: colors.white },
  body: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  stale: text('regular', 12.5, 18, colors.warn, { textAlign: 'center', paddingTop: 14 }),
  sending: text('regular', 13, 19, colors.text2, { textAlign: 'center', paddingVertical: 14 }),
  ticket: { alignItems: 'center' },
  title: text('bold', 20, 28, colors.ink, { textAlign: 'center', letterSpacing: -0.4, paddingTop: 20 }),
  sub: text('regular', 13, 19, colors.gray, { textAlign: 'center', paddingTop: 4 }),
  todayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 30, paddingBottom: 10 },
  list: { paddingTop: 18 },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, borderRadius: 12 },
  me: { backgroundColor: colors.ink },
  cut: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 14 },
  cutRule: { flex: 1, borderTopWidth: 1, borderStyle: 'dashed' },
  footer: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 },
});
