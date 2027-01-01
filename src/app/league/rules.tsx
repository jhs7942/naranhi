import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PanelTextButton } from '@/components/BottomPanel';
import { ConfirmPanel } from '@/components/ConfirmPanel';
import { LeaguePoints } from '@/components/league/LeaguePoints';
import { LeagueTicket } from '@/components/league/LeagueTicket';
import { useToast } from '@/components/Toast';
import { ScreenHeader } from '@/components/ui';
import { useRepositories } from '@/data/DataProvider';
import { DAILY_MAX, TIERS } from '@/lib/league';
import { colors, text } from '@/theme/tokens';

const WEEKLY = [
  { when: '상위 25%', then: '한 등급 올라가요' },
  { when: '하위 25%', then: '한 등급 내려가요' },
  { when: '한 주를 쉬면', then: '한 등급 내려가요' },
];

/** L6 리그 · 규칙. 리그를 그만두는 버튼도 여기 있다 */
export default function LeagueRulesScreen() {
  const repos = useRepositories();
  const toast = useToast();
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const leave = async () => {
    setBusy(true);
    try {
      await repos.league.leave();
      router.dismissTo('/');
      toast('리그를 그만뒀어요');
    } catch {
      toast('그만두지 못했어요. 다시 시도해 주세요.');
    } finally {
      setLeaving(false);
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title="리그 규칙" />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.head}>
          <Text style={text('bold', 16, 23)}>하루에 받는 점수</Text>
          <Text style={text('regular', 13, 19, colors.gray)}>최대 {DAILY_MAX}점</Text>
        </View>
        <LeaguePoints />
        <Text style={text('regular', 13, 20, colors.gray, { paddingTop: 10 })}>{'여러 번 남겨도 점수는 하루 한 번이에요.\n다음 날 오전 9시까지 올리면 그날 기록으로 쳐요.'}</Text>

        <View style={styles.head}>
          <Text style={text('bold', 16, 23)}>등급</Text>
        </View>
        {[0, 2, 4, 6].map((tier) => (
          <View key={TIERS[tier].name} style={styles.tiers}>
            <LeagueTicket tier={tier} small />
            <LeagueTicket tier={tier + 1} small />
          </View>
        ))}

        <View style={styles.head}>
          <Text style={text('bold', 16, 23)}>월요일마다 이렇게 정해요</Text>
        </View>
        {WEEKLY.map(({ when, then }) => (
          <View key={when} style={styles.weekly}>
            <Text style={text('medium', 15, 22, colors.ink, { width: 120 })}>{when}</Text>
            <Text style={text('regular', 15, 22, colors.text2)}>{then}</Text>
          </View>
        ))}
        <Text style={text('regular', 13, 20, colors.gray, { paddingTop: 10, paddingBottom: 20 })}>브론즈보다 아래로는 내려가지 않아요.</Text>
        <PanelTextButton label="리그 그만두기" onPress={() => setLeaving(true)} />
      </ScrollView>
      <ConfirmPanel
        visible={leaving}
        title="리그를 그만둘까요?"
        message="별명, 점수, 등급이 모두 지워져요. 다시 참가하면 브론즈부터예요. 일기와 사진은 그대로 남아요."
        confirmLabel="그만두기"
        busy={busy}
        onConfirm={leave}
        // 지우는 중에는 닫히지 않는다. 닫히면 취소된 것처럼 보인다
        onClose={() => !busy && setLeaving(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  body: { paddingHorizontal: 20, paddingBottom: 24 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 24, paddingBottom: 10 },
  tiers: { flexDirection: 'row', gap: 10, paddingBottom: 10 },
  weekly: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
});
