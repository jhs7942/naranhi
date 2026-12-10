import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, text } from '@/theme/tokens';

/** 되돌릴 수 없는 일을 한 번 더 묻는 창. 취소와 빨간 버튼이 나란히 있다 (사진첩 10 · 삭제 확인) */
export function ConfirmPanel({
  visible,
  title,
  message,
  confirmLabel,
  busy,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={styles.dim}>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={[styles.panel, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.grabber} />
          <Text style={text('bold', 20, 28, colors.ink, { paddingTop: 20 })}>{title}</Text>
          <Text style={text('regular', 14, 22, colors.gray, { paddingTop: 8 })}>{message}</Text>
          <View style={styles.buttons}>
            <Pressable accessibilityRole="button" onPress={onClose} style={[styles.button, { backgroundColor: colors.albumBg }]}>
              <Text style={text('bold', 15, 21)}>취소</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={onConfirm}
              style={[styles.button, { backgroundColor: colors.red, opacity: busy ? 0.5 : 1 }]}>
              <Text style={text('bold', 15, 21, colors.white)}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  panel: { backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, paddingHorizontal: 20 },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.grabber },
  buttons: { flexDirection: 'row', gap: 10, paddingTop: 24 },
  button: { flex: 1, height: 51, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
