import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, text } from '@/theme/tokens';

/** 사진첩과 일정 위쪽의 큰 숫자 제목. '12월 2026', '9장' */
export function BigTitle({ value, unit, note, children }: { value: number; unit: string; note?: string; children?: ReactNode }) {
  return (
    <View style={styles.row}>
      <View accessible accessibilityRole="header" style={styles.title}>
        <Text style={text('numeral', 54, 62, colors.text, { letterSpacing: -2 })}>{value}</Text>
        <Text style={text('regular', 19, 27, colors.text, { paddingBottom: 8 })}>{unit}</Text>
        {note ? <Text style={text('numeral', 18, 26, colors.text2, { paddingBottom: 8, paddingLeft: 6 })}>{note}</Text> : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 8 },
  title: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
});
