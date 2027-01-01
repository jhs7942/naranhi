import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { PanelButton } from '@/components/BottomPanel';
import { colors, text } from '@/theme/tokens';

/** 리그를 아직 보여 줄 수 없을 때. failed가 있으면 그 문구와 다시 불러오기를, 없으면 불러오는 표시를 보여 준다 */
export function LeagueWaiting({ failed, onRetry }: { failed?: string; onRetry: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const retry = async () => {
    setBusy(true);
    await onRetry();
    setBusy(false);
  };
  return (
    <View style={styles.box}>
      {failed ? (
        <>
          <Text style={text('regular', 15, 22, colors.text2, { textAlign: 'center' })}>{failed}</Text>
          <View style={{ alignSelf: 'stretch' }}>
            <PanelButton label={busy ? '불러오는 중' : '다시 불러오기'} disabled={busy} onPress={retry} />
          </View>
        </>
      ) : (
        <ActivityIndicator accessibilityLabel="불러오는 중" color={colors.gray} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20, paddingHorizontal: 20 },
});
