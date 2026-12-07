import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { DateKey, ScheduleEvent, ScheduleKind } from '@/data/types';
import { dDay, fmt, weekday } from '@/lib/date';
import { colors, text } from '@/theme/tokens';
import { Icon } from './ui';

const TAG: Partial<Record<ScheduleKind, { label: string; bg: string; fg: string }>> = {
  meet: { label: '만나는 날', bg: colors.do.bg, fg: colors.do.fg },
  anniversary: { label: '기념일', bg: colors.redSoft, fg: colors.red },
};

export const MARKER_COLOR: Record<ScheduleKind, string> = {
  meet: colors.ink,
  normal: colors.gray,
  anniversary: colors.red,
};

export function ScheduleRow({ event, today, divider, showTag = true, onPress }: { event: ScheduleEvent; today: DateKey; divider?: boolean; showTag?: boolean; onPress?: () => void }) {
  const tag = showTag ? TAG[event.kind] : undefined;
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
        {event.wishId ? <Icon name="wand" size={21} style={{ marginRight: -2 }} /> : null}
        <Text numberOfLines={1} style={[text('regular', 15, 21), { flexShrink: 1 }]}>
          {event.title}
        </Text>
        {tag ? (
          <View style={[styles.tag, { backgroundColor: tag.bg }]}>
            <Text style={text('bold', 10.5, 14.7, tag.fg)}>{tag.label}</Text>
          </View>
        ) : null}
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
  tag: { borderRadius: 6, paddingHorizontal: 6, height: 19, justifyContent: 'center' },
});
