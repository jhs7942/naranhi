import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { DateKey, ScheduleColor, ScheduleEvent } from '@/data/types';
import { dDay, fmt, weekday } from '@/lib/date';
import { holidayIcon } from '@/lib/holidays';
import { colors, text } from '@/theme/tokens';
import { Icon } from './ui';

/** 일정 색. 검정은 '만나는 날'이고 나머지는 정해진 뜻이 없다 */
export const EVENT_COLORS: Record<ScheduleColor, string> = {
  black: colors.ink,
  blue: colors.do.fg,
  red: colors.red,
  green: colors.green,
};

export function ScheduleRow({ event, today, divider, onPress }: { event: ScheduleEvent; today: DateKey; divider?: boolean; onPress?: () => void }) {
  // 크리스마스 같은 공개 기념일이면 그 아이콘 (피그마 1:6723). 위시 아이콘보다 먼저 보여 준다
  const holiday = holidayIcon(event.title, event.date);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, divider && styles.divider, pressed && { backgroundColor: colors.surface }]}>
      <View style={styles.date}>
        <Text style={text('bold', 15, 21)}>{fmt.dotMonthDay(event.date)}</Text>
        <Text style={text('regular', 12.5, 17.5, colors.gray)}>{weekday(event.date)}</Text>
      </View>
      <View style={styles.title}>
        {/* 위시리스트에서 고른 일정 (140:425) */}
        {holiday ? (
          <Image source={holiday} style={styles.holiday} contentFit="contain" />
        ) : event.wishId ? (
          <Icon name="wand" size={21} style={{ marginRight: -2 }} />
        ) : null}
        <Text numberOfLines={1} style={[text('regular', 15, 21), { flexShrink: 1 }]}>
          {event.title}
        </Text>
      </View>
      <Text style={text('bold', 14, 19.6, colors.text2)}>{dDay(today, event.date)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 48 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  date: { width: 58, flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  title: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  // 피그마에서 아이콘과 제목 사이는 3. gap 6을 줄인다
  holiday: { width: 20, height: 20, marginRight: -3 },
});
