import { StyleSheet, Text, View } from 'react-native';

import type { League } from '@/data/types';
import { DAILY_POINTS } from '@/lib/league';
import { colors, text } from '@/theme/tokens';

const ROWS = [
  { key: 'wrote', label: '그날 첫 기록을 남기면' },
  { key: 'withPhoto', label: '글과 사진을 함께 남기면' },
  { key: 'hearted', label: '상대 기록에 하트를 누르면' },
] as const;

/** 하루 점수표. today를 주면 오늘 받은 줄에 '받았어요'를 적는다 */
export function LeaguePoints({ today }: { today?: League['today'] }) {
  return (
    <View style={styles.group}>
      {ROWS.map(({ key, label }, i) => (
        <View key={key} style={[styles.row, i > 0 && styles.divider]}>
          <Text style={text('regular', 15, 22, colors.ink, { flex: 1 })}>{label}</Text>
          {today?.[key] ? <Text style={text('regular', 12.5, 18, colors.gray)}>받았어요</Text> : null}
          <Text style={text('bold', 15, 22)}>+{DAILY_POINTS[key]}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { borderRadius: 16, backgroundColor: colors.surface, paddingHorizontal: 16 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
});
