import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, text } from '@/theme/tokens';
import { Button } from './Button';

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
          <Text style={text('bold', 20, 28, colors.text, { paddingTop: 20 })}>{title}</Text>
          <Text style={text('regular', 14, 22, colors.text2, { paddingTop: 8 })}>{message}</Text>
          <View style={styles.buttons}>
            <Button label="취소" tone="plain" onPress={onClose} style={{ flex: 1 }} />
            <Button label={confirmLabel} tone="danger" busy={busy} onPress={onConfirm} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.dim },
  panel: { backgroundColor: colors.panel, borderWidth: 1, borderBottomWidth: 0, borderColor: colors.panelBorder, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, paddingHorizontal: 20 },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.grabber },
  buttons: { flexDirection: 'row', gap: 10, paddingTop: 24 },
});
