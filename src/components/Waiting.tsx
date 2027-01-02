import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { colors } from '@/theme/tokens';
import { LoadFailed } from './LoadFailed';

/** 내용을 아직 보여 줄 수 없는 화면. failed가 있으면 그 문구와 다시 시도를, 없으면 불러오는 표시를 보여 준다 */
export function Waiting({ failed, onRetry }: { failed?: string; onRetry: () => Promise<void> }) {
  return <View style={styles.box}>{failed ? <LoadFailed title={failed} onRetry={onRetry} /> : <ActivityIndicator accessibilityLabel="불러오는 중" color={colors.gray} />}</View>;
}

const styles = StyleSheet.create({
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
});
