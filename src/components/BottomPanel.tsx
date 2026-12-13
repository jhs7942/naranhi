import { useEffect, type ReactNode } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, text } from '@/theme/tokens';

/**
 * 화면 안에서 아래에 뜨는 확인 창 (기록 3 · 기기 저장 실패).
 * 주소가 따로 없는 짧은 확인과 고르기에 쓴다. 입력이 있는 창은 Sheet를 쓴다.
 */
export function BottomPanel({ visible, title, message, onClose, children }: { visible: boolean; title: string; message?: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  // 글을 쓰던 중이면 키보드가 창을 가리지 않게 내린다
  useEffect(() => {
    if (visible) Keyboard.dismiss();
  }, [visible]);

  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={styles.dim}>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={[styles.panel, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.grabber} />
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingTop: 25 }}>
            <Text style={text('bold', 22, 32, colors.ink, { letterSpacing: -0.5 })}>{title}</Text>
            {message ? <Text style={text('regular', 13, 23, colors.gray, { paddingTop: 12 })}>{message}</Text> : null}
            <View style={{ paddingTop: 24 }}>{children}</View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** 창 안의 큰 버튼. danger는 지우기처럼 되돌릴 수 없는 일 */
export function PanelButton({ label, onPress, danger, disabled }: { label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.button, { backgroundColor: danger ? colors.danger : colors.ink, opacity: disabled ? 0.5 : 1 }]}>
      <Text style={text('bold', 14, 22, colors.white)}>{label}</Text>
    </Pressable>
  );
}

/** 큰 버튼 아래의 글자 버튼 */
export function PanelTextButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.textButton}>
      <Text style={text('regular', 12, 22, colors.gray)}>{label}</Text>
    </Pressable>
  );
}

/** 목록에서 하나를 고르는 줄 */
export function PanelRow({ label, note, color = colors.ink, onPress }: { label: string; note?: string; color?: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>
      <Text style={text('medium', 15, 21, color)}>{label}</Text>
      {note ? <Text style={text('regular', 12, 17, colors.gray)}>{note}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  panel: { maxHeight: '80%', backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 12, paddingHorizontal: 24 },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.grabber },
  button: { height: 54, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  textButton: { height: 44, alignItems: 'center', justifyContent: 'center' },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.border },
});
