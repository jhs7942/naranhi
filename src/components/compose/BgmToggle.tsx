import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, text } from '@/theme/tokens';

/**
 * 브금 켜기/끄기 버튼 (일기 작성 화면 오른쪽 위).
 * 켜져 있으면 진한 음표, 꺼져 있으면 흐린 음표에 빗금을 그어 상태가 한눈에 보이게 한다
 */
export function BgmToggle({ on, onPress }: { on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="배경음악"
      accessibilityState={{ checked: on }}
      hitSlop={6}
      onPress={onPress}
      style={[styles.pill, on && styles.pillOn]}>
      <View>
        <Text style={text('bold', 14, 18, on ? colors.ink : colors.hint)}>♪</Text>
        {/* 꺼져 있을 때 음표 위에 빗금 */}
        {on ? null : <View style={styles.slash} />}
      </View>
      <Text style={text('medium', 12.5, 16, on ? colors.ink : colors.hint)}>{on ? '음악 켜짐' : '음악 꺼짐'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingHorizontal: 10, borderRadius: 16, backgroundColor: colors.surface },
  pillOn: { backgroundColor: colors.surfaceAlt },
  slash: { position: 'absolute', left: -1, top: 8, width: 12, height: 1.5, backgroundColor: colors.hint, transform: [{ rotate: '-45deg' }] },
});
