import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/paper';
import { colors, text } from '@/theme/tokens';
import { Button } from './Button';
import { Icon, ScreenHeader } from './ui';

/** 설정 7 · 커플 연결 해제와 설정 8 · 계정 삭제의 공통 틀: 무슨 일이 생기는지, 내보내기, 아래 빨간 버튼 */
export function LeaveLayout({
  header,
  title,
  soft,
  points,
  action,
  disabled,
  onAction,
  children,
}: {
  header: string;
  title: string;
  /** 누르면 한 번 더 묻는 버튼이면 테두리만 그린다 */
  soft?: boolean;
  points: { title: string; body: string }[];
  action: string;
  disabled: boolean;
  onAction: () => void;
  children?: ReactNode;
}) {
  return (
    <Screen>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScreenHeader title={header} />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
          <Text style={text('bold', 22, 29, colors.text, { letterSpacing: -0.4, paddingHorizontal: 4 })}>{title}</Text>
          {points.map((point) => (
            <View key={point.title} style={styles.point}>
              <Text style={text('bold', 15, 22)}>{point.title}</Text>
              <Text style={text('regular', 13, 20, colors.text2)}>{point.body}</Text>
            </View>
          ))}
          <Pressable accessibilityRole="button" onPress={() => router.push('/settings/export')} style={styles.export}>
            <Icon name="download" size={20} />
            <View style={{ flex: 1 }}>
              <Text style={text('regular', 16, 23)}>내 기록 내보내기</Text>
              <Text style={text('regular', 12.5, 18, colors.gray)}>내가 쓴 일기와 내가 올린 사진</Text>
            </View>
            <Icon name="chevronRight16" size={16} />
          </Pressable>
          {children}
        </ScrollView>
        <View style={styles.footer}>
          <Button label={action} tone={soft ? 'dangerLine' : 'danger'} disabled={disabled} onPress={onAction} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24 },
  point: { gap: 2, paddingTop: 20, paddingHorizontal: 4 },
  export: { minHeight: 57, marginTop: 24, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 20 },
});
