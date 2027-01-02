import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors, text } from '@/theme/tokens';
import { PaperCard } from './paper';

/** 못 불러왔을 때의 종이 안내. 정말 내용이 없는 빈 화면과 구분해서 쓴다 (피그마 '공용 상태 부품') */
export function LoadFailed({ title, body = '연결을 확인하고 다시 시도해 주세요.', onRetry }: { title: string; body?: string; onRetry: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const retry = async () => {
    setBusy(true);
    await onRetry();
    setBusy(false);
  };
  return (
    <PaperCard style={styles.card}>
      <Text style={text('bold', 16, 24, colors.ink, { textAlign: 'center' })}>{title}</Text>
      <Text style={text('regular', 13, 20, colors.inkSoft, { textAlign: 'center' })}>{body}</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ busy, disabled: busy }} disabled={busy} onPress={retry} style={({ pressed }) => [styles.button, pressed && { opacity: 0.8 }]}>
        {busy ? <ActivityIndicator size="small" color={colors.white} /> : null}
        <Text style={text('bold', 14, 20, colors.white)}>{busy ? '시도 중' : '다시 시도'}</Text>
      </Pressable>
    </PaperCard>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: 'stretch', alignItems: 'center', gap: 4, paddingHorizontal: 20, paddingVertical: 24 },
  button: { minHeight: 44, minWidth: 124, marginTop: 14, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, borderRadius: 22, backgroundColor: colors.pen },
});
