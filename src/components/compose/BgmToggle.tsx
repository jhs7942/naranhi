import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui';
import { colors } from '@/theme/tokens';

/**
 * 브금 켜기/끄기 버튼 (일기 작성 화면 아래 막대).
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
      style={styles.button}>
      <View>
        <Icon name="music" size={22} tint={on ? colors.text : colors.hint} />
        {/* 꺼져 있을 때 음표 위에 빗금 */}
        {on ? null : <View style={styles.slash} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  slash: { position: 'absolute', left: 0, top: 10, width: 22, height: 1.5, backgroundColor: colors.hint, transform: [{ rotate: '-45deg' }] },
});
