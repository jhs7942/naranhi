import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/paper';
import { LeaguePoints } from '@/components/league/LeaguePoints';
import { LeagueTicket } from '@/components/league/LeagueTicket';
import { ScreenHeader } from '@/components/ui';
import { DAILY_MAX, TIERS } from '@/lib/league';
import { colors, text } from '@/theme/tokens';

const WEEKLY = [
  { when: '상위 25%', then: '한 등급 올라가요' },
  { when: '하위 25%', then: '한 등급 내려가요' },
  { when: '한 주를 쉬면', then: '한 등급 내려가요' },
];

/** L6 리그 · 규칙 */
export default function LeagueRulesScreen() {
  return (
    <Screen>
      <ScreenHeader title="리그 규칙" />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.head}>
          <Text style={text('bold', 16, 23)}>하루에 받는 점수</Text>
          <Text style={text('regular', 13, 19, colors.gray)}>최대 {DAILY_MAX}점</Text>
        </View>
        <LeaguePoints />
        <Text style={text('regular', 13, 20, colors.gray, { paddingTop: 10 })}>{'여러 번 남겨도 점수는 하루 한 번이에요.\n퀴즈는 하루 다섯 문제까지 나와요.\n다음 날 오전 9시까지 올리면 그날 기록으로 쳐요.'}</Text>

        <View style={styles.head}>
          <Text style={text('bold', 16, 23)}>등급</Text>
        </View>
        {[0, 2, 4, 6].map((tier) => (
          <View key={TIERS[tier].name} style={styles.tiers}>
            <View style={{ flex: 1 }}>
              <LeagueTicket tier={tier} size="small" />
            </View>
            <View style={{ flex: 1 }}>
              <LeagueTicket tier={tier + 1} size="small" />
            </View>
          </View>
        ))}

        <View style={styles.head}>
          <Text style={text('bold', 16, 23)}>월요일마다 이렇게 정해요</Text>
        </View>
        {WEEKLY.map(({ when, then }) => (
          <View key={when} style={styles.weekly}>
            <Text style={text('medium', 15, 22, colors.text, { width: 120 })}>{when}</Text>
            <Text style={text('regular', 15, 22, colors.text2)}>{then}</Text>
          </View>
        ))}
        <Text style={text('regular', 13, 20, colors.gray, { paddingTop: 10 })}>{'경계에서 점수가 같으면 유리한 쪽으로 정해요.\n브론즈보다 아래로는 내려가지 않아요.'}</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingBottom: 24 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 24, paddingBottom: 10 },
  tiers: { flexDirection: 'row', paddingBottom: 10 },
  weekly: { minHeight: 44, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', alignItems: 'center' },
});
