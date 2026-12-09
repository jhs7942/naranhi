import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, text } from '@/theme/tokens';
import { Icon, ScreenHeader } from './ui';

/** 설정 7 · 커플 연결 해제와 설정 8 · 계정 삭제의 공통 틀: 무슨 일이 생기는지, 내보내기, 아래 빨간 버튼 */
export function LeaveLayout({
  header,
  title,
  points,
  action,
  disabled,
  onAction,
  children,
}: {
  header: string;
  title: string;
  points: { title: string; body: string }[];
  action: string;
  disabled: boolean;
  onAction: () => void;
  children?: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScreenHeader title={header} />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
          <Text style={text('bold', 22, 29, colors.ink, { letterSpacing: -0.4, paddingHorizontal: 4 })}>{title}</Text>
          {points.map((point) => (
            <View key={point.title} style={styles.point}>
              <View style={styles.dot} />
              <View style={{ flex: 1 }}>
                <Text style={text('bold', 15.5, 24)}>{point.title}</Text>
                <Text style={text('regular', 14.5, 22, colors.text2)}>{point.body}</Text>
              </View>
            </View>
          ))}
          <Pressable accessibilityRole="button" onPress={() => router.push('/settings/export')} style={styles.export}>
            <Image source={require('@/assets/figma/set-export.png')} style={{ width: 22, height: 22 }} />
            <View style={{ flex: 1 }}>
              <Text style={text('regular', 16, 23)}>내 기록 내보내기</Text>
              <Text style={text('regular', 12.5, 18, colors.gray)}>내가 쓴 일기와 내가 올린 사진</Text>
            </View>
            <Icon name="chevronRight16" size={16} />
          </Pressable>
          {children}
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onAction} style={[styles.button, { backgroundColor: disabled ? colors.surfaceAlt : colors.danger }]}>
          <Text style={text('bold', 16, 23, disabled ? colors.gray : colors.white)}>{action}</Text>
        </Pressable>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  body: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 },
  point: { flexDirection: 'row', gap: 14, paddingTop: 16, paddingHorizontal: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 9, backgroundColor: colors.ink },
  export: { minHeight: 57, marginTop: 24, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, backgroundColor: colors.surface },
  button: { height: 50, marginHorizontal: 16, marginTop: 8, marginBottom: 16, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
