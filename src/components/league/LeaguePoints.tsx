import { StyleSheet, Text, View } from 'react-native';

import { PaperCard } from '@/components/paper';
import { Icon } from '@/components/ui';
import type { League } from '@/data/types';
import { DAILY_MAX, DAILY_POINTS, todayPoints } from '@/lib/league';
import { QUIZ_SIZE } from '@/lib/quiz';
import { colors, text } from '@/theme/tokens';

const ROWS = [
  { key: 'wrote', label: '그날 첫 기록을 남기면', short: '첫 기록' },
  { key: 'withPhoto', label: '글과 사진을 함께 남기면', short: '글과 사진' },
  { key: 'hearted', label: '상대 기록에 하트를 누르면', short: '하트' },
] as const;

/** 하루 점수표 (L6 규칙) */
export function LeaguePoints() {
  return (
    <PaperCard style={styles.paper}>
      {ROWS.map(({ key, label }, i) => (
        <View key={key} style={[styles.row, i > 0 && styles.divider]}>
          <Text style={text('medium', 14.5, 21, colors.ink, { flex: 1 })}>{label}</Text>
          <Text style={text('bold', 14.5, 21, colors.pen)}>+{DAILY_POINTS[key]}</Text>
        </View>
      ))}
      <View style={[styles.row, styles.divider]}>
        <Text style={text('medium', 14.5, 21, colors.ink, { flex: 1 })}>퀴즈를 하나 맞힐 때마다</Text>
        <Text style={text('bold', 14.5, 21, colors.pen)}>+1</Text>
      </View>
    </PaperCard>
  );
}

/** 오늘 받은 점수 (L3·L4). 받은 것은 동그라미가 채워진다 */
export function TodayPoints({ today }: { today: League['today'] }) {
  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <Text style={text('bold', 13.5, 20)}>오늘 받은 점수</Text>
        <Text style={text('bold', 13.5, 20)}>
          {todayPoints(today)} / {DAILY_MAX}점
        </Text>
      </View>
      <View style={styles.checks}>
        {ROWS.map(({ key, short }) => (
          <View key={key} accessible accessibilityLabel={`${short} ${DAILY_POINTS[key]}점, ${today[key] ? '받았어요' : '아직'}`} style={styles.checkItem}>
            <View style={[styles.check, today[key] && styles.checked]}>{today[key] ? <Icon name="checkRadio" size={9} tint={colors.white} /> : null}</View>
            <Text style={text('regular', 12, 18, colors.text2)}>{short}</Text>
            <Text style={text('bold', 12, 18)}>+{DAILY_POINTS[key]}</Text>
          </View>
        ))}
        {/* 퀴즈는 맞힌 만큼 받는다. 아직 없으면 받을 수 있는 점수를 보여 준다 */}
        <View accessible accessibilityLabel={today.quiz ? `퀴즈 ${today.quiz}점, 받았어요` : `퀴즈 최대 ${QUIZ_SIZE}점, 아직`} style={styles.checkItem}>
          <View style={[styles.check, today.quiz > 0 && styles.checked]}>{today.quiz > 0 ? <Icon name="checkRadio" size={9} tint={colors.white} /> : null}</View>
          <Text style={text('regular', 12, 18, colors.text2)}>퀴즈</Text>
          <Text style={text('bold', 12, 18)}>+{today.quiz || QUIZ_SIZE}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { paddingHorizontal: 18 },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.inkLine },
  box: { paddingHorizontal: 17, paddingVertical: 14, gap: 12, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  head: { flexDirection: 'row', justifyContent: 'space-between' },
  checks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  checkItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  check: { width: 13, height: 13, borderRadius: 7, borderWidth: 1.2, borderColor: colors.gray, alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: colors.orange, borderColor: colors.orange },
});
