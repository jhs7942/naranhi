import { StyleSheet, View } from 'react-native';

import { NameCard } from './paper';

/** 나란히 놓은 두 사람의 이름표. 혼자면 한 장만 보인다 (피그마 G9) */
export function NamePair({ left, right }: { left?: { name: string; note?: string }; right?: { name: string; note?: string } }) {
  return (
    <View style={styles.row}>
      {left ? <NameCard {...left} tilt={-3} style={styles.card} /> : null}
      {right ? <NameCard {...right} tilt={left ? 3 : -2} style={[styles.card, left && { marginLeft: -6, marginTop: 10 }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start' },
  card: { width: 142, minHeight: 112 },
});
