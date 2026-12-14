import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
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
  const dim = useRef<ComponentRef<typeof View>>(null);
  const androidLift = useAndroidKeyboardLift(dim);
  return (
    // 안드로이드: 키보드가 가리는 만큼 시트를 밀어 올린다 (아래 useAndroidKeyboardLift)
    // 어두운 배경은 화면(라우트)째 제자리에서 페이드로 나타나고(_layout의 sheetOptions),
    // 흰 시트만 아래에서 미끄러져 올라온다 (전에는 어두운 배경까지 같이 올라왔다)
    <View ref={dim} style={[styles.dim, { paddingBottom: androidLift }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={() => router.back()} style={StyleSheet.absoluteFill} />
      <Animated.View
        entering={SlideInDown.duration(280)}
        style={fitContent ? styles.sheetFit : [styles.sheetFull, { marginTop: insets.top + top }]}>
        {/* 아이폰은 KeyboardAvoidingView가 키보드만큼 올려 준다 */}
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.sheet, fitContent ? styles.sheetFit : styles.sheetFull]}>
          <View style={styles.grabber} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 20, paddingBottom: insets.bottom + 12 }}>
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </Animated.View>
    </View>
  );
}

/**
 * 안드로이드에서 키보드가 시트를 가리는 높이. (한줄쓰기 화면도 같이 쓴다)
 * 안드로이드는 화면 끝까지 그리는 방식(edge-to-edge)이라 키보드가 떠도 화면이 줄어들지 않고,
 * 투명 모달 안의 KeyboardAvoidingView는 올라가는 높이를 잘못 재는 일이 많았다.
 * 그래서 키보드 윗변과 이 화면의 아랫변을 직접 비교해 겹치는 만큼만 올린다.
 * (전에는 한줄쓰기 창이 키보드에 가려 쓰는 글이 보이지 않았다)
 */
export function useAndroidKeyboardLift(target: RefObject<ComponentRef<typeof View> | null>) {
  const [lift, setLift] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      const keyboardTop = e.endCoordinates.screenY;
      target.current?.measureInWindow((_x, y, _w, height) => {
        // 화면이 이미 줄어들었으면(키보드 위에서 끝나면) 겹치는 게 없어 0이 된다
        setLift(Math.max(0, y + height - keyboardTop));
      });
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setLift(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [target]);
  return lift;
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
  // 공통 모양만 둔다. flex: 1을 여기 두면 안 된다:
  // 네이티브(Yoga)는 flexBasis: 'auto'를 '안 정함'으로 봐서 flex: 1의 시작 높이 0이 남고,
  // 내용 높이 시트가 높이 0(위 여백 10px만 흰 줄로 보임)으로 접혔다. 웹(CSS)에서만 멀쩡했다.
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, overflow: 'hidden' },
  // top을 준 시트: 위에서 top만큼 띄우고 남은 화면을 채운다
  sheetFull: { flex: 1 },
  // 내용 높이 시트: 내용만큼 아래에 붙고, 내용이 화면보다 길면 줄어들어 안에서 스크롤된다
  sheetFit: { flexShrink: 1, marginTop: 'auto' },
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
