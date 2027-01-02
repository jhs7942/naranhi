import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/paper';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/ui';
import { colors, text } from '@/theme/tokens';

/** 커플 연결 화면의 공통 틀: 위 막대(뒤로 · 지금 단계 · 이름), 큰 제목, 설명, 아래 고정 버튼 */
export function ConnectLayout({
  header,
  step,
  title,
  subtitle,
  onBack,
  children,
  footer,
}: {
  /** 네 단계 가운데 지금 단계 (1~4). 안 주면 눈금을 그리지 않는다 */
  step?: 1 | 2 | 3 | 4;
  /** 위 막대 오른쪽 글자 */
  header: '함께 쓰기' | '둘의 일기장';
  title: string;
  subtitle?: string;
  onBack?: () => void;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <Screen>
      {/* 코드 입력 중에도 아래 버튼을 누를 수 있게 키보드만큼 올린다 */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <View style={styles.header}>
          <View style={styles.side}>{onBack ? <IconButton icon="chevronLeft" label="뒤로" size={22} onPress={onBack} /> : null}</View>
          {step ? (
            <View accessible accessibilityLabel={`네 단계 중 ${step}단계`} style={styles.steps}>
              {[1, 2, 3, 4].map((n) => (
                <View key={n} style={[styles.step, n < step && { backgroundColor: colors.gray }, n === step && styles.stepNow]} />
              ))}
            </View>
          ) : null}
          <Text style={text('regular', 12, 17, colors.text2, { width: 90, textAlign: 'right', paddingRight: 16 })}>{header}</Text>
        </View>
        {/* 작은 화면에서는 내용만 스크롤되고 버튼은 아래에 남는다 */}
        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
          <Text style={text('bold', 28, 39, colors.text, { letterSpacing: -0.8 })}>{title}</Text>
          {subtitle ? <Text style={text('regular', 14, 22, colors.text2, { paddingTop: 12 })}>{subtitle}</Text> : null}
          {children}
        </ScrollView>
        <View style={styles.footer}>{footer}</View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

/** 그 화면에서 할 일 */
export function PrimaryButton(props: { label: string; onPress: () => void; disabled?: boolean; busy?: boolean }) {
  return <Button {...props} />;
}

/** 갈색 바탕의 보조 버튼 */
export function OutlineButton(props: { label: string; onPress: () => void }) {
  return <Button {...props} tone="plain" />;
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
  header: {
    height: 56,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  side: { width: 90, height: 44, alignItems: 'flex-start' },
  steps: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  step: { width: 12, height: 3, borderRadius: 1.5, backgroundColor: colors.track },
  stepNow: { width: 24, backgroundColor: colors.orange },
  body: { paddingHorizontal: 28, paddingTop: 22, paddingBottom: 12 },
  footer: { paddingHorizontal: 28, paddingTop: 12, paddingBottom: 24, gap: 10 },
});
