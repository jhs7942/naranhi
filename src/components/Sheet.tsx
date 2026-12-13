import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, text } from '@/theme/tokens';
import type { IconName } from './icons';
import { Icon } from './ui';

/**
 * 화면 위로 올라오는 바텀시트 (135:2 목표 추가, 140:338 일정 추가).
 * transparentModal 라우트 안에서 쓴다. 어두운 배경을 누르면 닫힌다.
 * top을 주면 위에서 그만큼 띄우고 화면을 채운다. 안 주면 내용 높이만큼만 아래에서 올라온다 (한줄쓰기).
 */
export function SheetScreen({ top, children }: { top?: number; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const fitContent = top === undefined;
  return (
    <View style={styles.dim}>
      <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={() => router.back()} style={StyleSheet.absoluteFill} />
      {/* 낮은 시트는 키보드에 통째로 가려지므로 안드로이드에서도 키보드만큼 올린다 */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' || fitContent ? 'padding' : undefined}
        style={[styles.sheet, fitContent ? styles.sheetFit : { marginTop: insets.top + top }]}>
        <View style={styles.grabber} />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 20, paddingBottom: insets.bottom + 12 }}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

export function SheetTitle({ children }: { children: string }) {
  return <Text style={text('bold', 20, 28)}>{children}</Text>;
}

/** 필드 라벨. note는 '선택', '1박 2일' 같은 보조 글 */
export function FieldLabel({ label, note, noteColor = colors.gray }: { label: string; note?: string; noteColor?: string }) {
  return (
    <View style={styles.label}>
      <Text style={text('bold', 13, 18)}>{label}</Text>
      {note ? <Text style={text('medium', 11.5, 16, noteColor)}>{note}</Text> : null}
    </View>
  );
}

/** 테두리 입력창. 포커스되면 테두리가 진해진다. max가 있으면 글자 수를 보여 준다 */
export function SheetInput({
  icon,
  max,
  onClear,
  style,
  value = '',
  ...props
}: TextInputProps & { icon?: IconName; max?: number; onClear?: () => void; value?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.input, focused && styles.inputFocused]}>
      {icon ? <Icon name={icon} size={15} /> : null}
      <TextInput
        value={value}
        maxLength={max}
        placeholderTextColor={colors.hint}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.inputText, style]}
        {...props}
      />
      {max ? (
        <Text style={text('medium', 11.5, 16, colors.hint)}>
          {value.length}/{max}
        </Text>
      ) : null}
      {onClear && value.length > 0 ? (
        <Pressable accessibilityRole="button" accessibilityLabel="지우기" onPress={onClear} hitSlop={10}>
          <Icon name="clear" size={18} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** 취소 / 저장 */
export function SheetButtons({ canSave, onSave }: { canSave: boolean; onSave: () => void }) {
  return (
    <View style={styles.buttons}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={[styles.button, { backgroundColor: colors.albumBg }]}>
        <Text style={text('bold', 15, 21)}>취소</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSave }}
        disabled={!canSave}
        onPress={onSave}
        style={[styles.button, { backgroundColor: colors.ink }, !canSave && { opacity: 0.35 }]}>
        <Text style={text('bold', 15, 21, colors.white)}>저장</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { flex: 1, backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, overflow: 'hidden' },
  sheetFit: { flexGrow: 0, flexShrink: 1, flexBasis: 'auto', marginTop: 'auto' },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.grabber },
  label: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.white,
    borderWidth: 1.2,
    borderColor: colors.track,
    borderRadius: 12,
    paddingLeft: 14,
    paddingRight: 12,
    minHeight: 46,
  },
  inputFocused: { borderWidth: 1.5, borderColor: colors.ink },
  inputText: { flex: 1, paddingVertical: 12, outlineStyle: 'none' } as object,
  buttons: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, paddingVertical: 15, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
