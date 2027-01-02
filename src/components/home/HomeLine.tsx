import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, text } from '@/theme/tokens';

export const HOME_LINE_HEIGHT = 58;

/** 홈 바탕에 글자로만 적는 안내 한 줄 (다음 만남, 이번 주 리그). 종이는 둘의 기록에만 쓴다 */
export function HomeLine({ label, value, dot, onPress, children }: { label: string; value: string; /** 아직 보지 않은 것이 있으면 주황 점 */ dot?: boolean; onPress: () => void; /** 오른쪽 끝에 둘 것 */ children?: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.line, pressed && { opacity: 0.6 }]}>
      <View style={{ flex: 1 }}>
        <View style={styles.label}>
          {dot ? <View style={styles.dot} /> : null}
          <Text style={text('regular', 11, 16, colors.note.creamDim)}>{label}</Text>
        </View>
        <Text numberOfLines={1} style={text('bold', 14.5, 21, colors.note.cream)}>
          {value}
        </Text>
      </View>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { alignSelf: 'stretch', height: HOME_LINE_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 22 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.orange },
});
