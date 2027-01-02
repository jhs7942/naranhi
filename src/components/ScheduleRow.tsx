import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { DateKey, ScheduleColor, ScheduleEvent } from '@/data/types';
import { dDay, fmt, weekday } from '@/lib/date';
import { holidayIcon } from '@/lib/holidays';
import { colors, text } from '@/theme/tokens';
import { WishTag } from './paper';

/** 어두운 바탕 위의 일정 색. 검정은 '만나는 날'이고 나머지는 정해진 뜻이 없다 */
export const EVENT_COLORS: Record<ScheduleColor, string> = {
  black: colors.text,
  blue: colors.do.fg,
  red: colors.red,
  green: colors.green,
};

/** 종이 위의 일정 색 */
export const EVENT_INKS: Record<ScheduleColor, string> = {
  black: colors.ink,
  blue: colors.pen,
  red: '#cb4b36',
  green: '#2c8a52',
};

/** 종이에 적힌 일정 한 줄 (피그마 D1) */
export function ScheduleRow({ event, today, divider, onPress }: { event: ScheduleEvent; today: DateKey; divider?: boolean; onPress?: () => void }) {
  // 크리스마스 같은 공개 기념일이면 그 아이콘 (피그마 1:6723). 위시 표시보다 먼저 보여 준다
  const holiday = holidayIcon(event.title, event.date);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, divider && styles.divider, pressed && { opacity: 0.6 }]}>
      <View style={[styles.bar, { backgroundColor: EVENT_INKS[event.color] }]} />
      <Text style={text('mono', 11.5, 18, colors.inkSoft, { width: 58 })}>
        {fmt.dotMonthDay(event.date)} {weekday(event.date)}
      </Text>
      <View style={styles.title}>
        {/* 위시리스트에서 고른 일정 (140:425) */}
        {holiday ? (
          <Image source={holiday} style={styles.holiday} contentFit="contain" />
        ) : event.wishId ? (
          <WishTag />
        ) : null}
        <Text numberOfLines={1} style={[text('medium', 14, 20, colors.ink), { flexShrink: 1 }]}>
          {event.title}
          {event.kind === 'meet' ? ' · 만나는 날' : ''}
        </Text>
      </View>
      <Text style={text('monoSemiBold', 12, 18, colors.ink)}>{dDay(today, event.date)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 45 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.inkLine },
  bar: { width: 3, height: 20 },
  title: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  // 피그마에서 아이콘과 제목 사이는 3. gap을 줄인다
  holiday: { width: 20, height: 20, marginRight: -2 },
});
