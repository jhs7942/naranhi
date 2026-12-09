import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconButton } from '@/components/ui';
import { colors, text } from '@/theme/tokens';

/** 커플 연결 화면의 공통 틀: 위 막대(뒤로 · 이름), 큰 제목, 설명, 아래 고정 버튼 */
export function ConnectLayout({
  header,
  title,
  subtitle,
  onBack,
  children,
  footer,
}: {
  /** 위 막대 가운데 글자 */
  header: '함께 쓰기' | '둘의 일기장';
  title: string;
  subtitle?: string;
  onBack?: () => void;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.screen}>
      {/* 코드 입력 중에도 아래 버튼을 누를 수 있게 키보드만큼 올린다 */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <View style={styles.header}>
          <View style={styles.side}>{onBack ? <IconButton icon="chevronLeft" label="뒤로" size={22} onPress={onBack} /> : null}</View>
          <Text style={text('bold', 16, 22)}>{header}</Text>
          <View style={styles.side} />
        </View>
        {/* 작은 화면에서는 내용만 스크롤되고 버튼은 아래에 남는다 */}
        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
          <Text style={text('bold', 28, 39, colors.ink, { letterSpacing: -0.8 })}>{title}</Text>
          {subtitle ? <Text style={text('regular', 14, 23, colors.gray, { paddingTop: 13 })}>{subtitle}</Text> : null}
          {children}
        </ScrollView>
        <View style={styles.footer}>{footer}</View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** 검은 버튼 */
export function PrimaryButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, { backgroundColor: disabled ? colors.disabled : colors.ink }]}>
      <Text style={text('bold', 14, 22, colors.white)}>{label}</Text>
    </Pressable>
  );
}

/** 흰 바탕에 테두리만 있는 버튼 */
export function OutlineButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.button, styles.outline]}>
      <Text style={text('bold', 14, 22)}>{label}</Text>
    </Pressable>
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
  screen: { flex: 1, backgroundColor: colors.white },
  header: {
    height: 56,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  side: { width: 44, height: 44 },
  body: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 12 },
  footer: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24, gap: 10 },
  button: { height: 54, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  outline: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
});
