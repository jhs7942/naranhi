import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { IconName } from '@/components/icons';
import { Icon, IconButton } from '@/components/ui';
import type { MemberId } from '@/data/types';
import { colors, text } from '@/theme/tokens';

/** 커플 연결 화면의 공통 틀: 뒤로, 진행 막대, 제목, 설명, 아래 고정 버튼 */
export function ConnectLayout({
  step,
  title,
  subtitle,
  onBack,
  children,
  footer,
}: {
  /** 채워진 진행 막대 수(1~3). 없으면 막대를 그리지 않는다 */
  step?: number;
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.back}>{onBack ? <IconButton icon="chevronLeft" label="뒤로" box={40} onPress={onBack} /> : null}</View>
      {step ? (
        <View style={styles.progress}>
          {[1, 2, 3].map((n) => (
            <View key={n} style={[styles.bar, { backgroundColor: n <= step ? colors.ink : colors.surfaceAlt }]} />
          ))}
        </View>
      ) : null}
      {title ? <Text style={text('bold', 25, 33.75, colors.ink, { letterSpacing: -0.5 })}>{title}</Text> : null}
      {subtitle ? <Text style={text('regular', 14, 22.4, colors.text2, { paddingTop: 8 })}>{subtitle}</Text> : null}
      {children}
      <View style={styles.footer}>{footer}</View>
    </SafeAreaView>
  );
}

export function PrimaryButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, { backgroundColor: disabled ? colors.disabled : colors.ink }]}>
      <Text style={text('bold', 16, 22.4, colors.white)}>{label}</Text>
    </Pressable>
  );
}

export function SoftButton({ label, icon, onPress }: { label: string; icon?: IconName; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.button, { backgroundColor: colors.surface }]}>
      {icon ? <Icon name={icon} size={17} /> : null}
      <Text style={text('bold', 16, 22.4)}>{label}</Text>
    </Pressable>
  );
}

export function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.button}>
      <Text style={text('medium', 16, 22.4, colors.text2)}>{label}</Text>
    </Pressable>
  );
}

/** 연결 화면의 큰 프로필 동그라미 (64) */
export function BigAvatar({ memberId, initial }: { memberId: MemberId; initial: string }) {
  const palette = colors[memberId];
  return (
    <View style={[styles.bigAvatar, { backgroundColor: palette.bg }]}>
      <Text style={text('bold', 24, 33.6, palette.fg)}>{initial}</Text>
    </View>
  );
}

/** 남은 시간 표시용. 일정 간격으로 현재 시각을 돌려준다 */
export function useNow(intervalMs = 20_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white, paddingHorizontal: 24, paddingTop: 4 },
  back: { height: 40, marginLeft: -10, alignItems: 'flex-start' },
  progress: { flexDirection: 'row', gap: 5, paddingTop: 10, paddingBottom: 18 },
  bar: { width: 22, height: 4, borderRadius: 2 },
  footer: { flex: 1, justifyContent: 'flex-end', paddingTop: 12, paddingBottom: 14, gap: 4 },
  button: { height: 50, borderRadius: 14, paddingHorizontal: 18, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  bigAvatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
});
