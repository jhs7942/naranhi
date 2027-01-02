import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { colors, shadows, text } from '@/theme/tokens';

export type ButtonTone = 'cream' | 'plain' | 'danger' | 'dangerLine';

const LABEL: Record<ButtonTone, string> = { cream: colors.buttonInk, plain: colors.text, danger: colors.white, dangerLine: colors.dangerText };

/** 화면 아래의 큰 버튼. cream은 그 화면에서 할 일, plain은 나머지, danger는 되돌릴 수 없는 일, dangerLine은 그 일을 묻기 전의 버튼 */
export function Button({ label, onPress, disabled, busy, tone = 'cream', style }: { label: string; onPress: () => void; disabled?: boolean; /** 처리 중. 고리가 돌고 다시 눌리지 않는다 */ busy?: boolean; tone?: ButtonTone; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [styles.button, styles[tone], tone === 'plain' || tone === 'dangerLine' || disabled ? null : shadows.button, disabled && styles.disabled, pressed && { opacity: 0.8 }, style]}>
      {busy ? <ActivityIndicator size="small" color={LABEL[tone]} /> : null}
      <Text style={text('bold', 15.5, 22, LABEL[tone])}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', gap: 9, minHeight: 54, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  cream: { backgroundColor: colors.button },
  plain: { backgroundColor: colors.buttonPlain, borderWidth: 1, borderColor: colors.buttonPlainBorder },
  danger: { backgroundColor: colors.danger },
  dangerLine: { borderWidth: 1, borderColor: colors.danger },
  disabled: { opacity: 0.38 },
});
