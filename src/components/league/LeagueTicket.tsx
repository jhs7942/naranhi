import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { TIERS } from '@/lib/league';
import { colors, text } from '@/theme/tokens';

const SIZES = {
  large: { width: 262, height: 96, stub: 26, name: 30 },
  medium: { width: 152, height: 58, stub: 16, name: 18 },
  small: { width: 114, height: 43, stub: 12, name: 14 },
} as const;

/** 등급 티켓 (피그마 L2~L9) */
export function LeagueTicket({ tier, size = 'large', tilt, faded, style }: { tier: number; size?: keyof typeof SIZES; tilt?: number; faded?: boolean; style?: StyleProp<ViewStyle> }) {
  const { name, color } = TIERS[tier];
  const { width, height, stub, name: nameSize } = SIZES[size];
  return (
    <View accessible accessibilityLabel={`${name} 등급`} style={[styles.ticket, { width, height, backgroundColor: color, transform: [{ rotate: `${tilt ?? 0}deg` }] }, style]}>
      <View style={[styles.stub, { width: stub }]} />
      <Text style={text('bold', nameSize, nameSize * 1.4, colors.skyInk, { flex: 1, textAlign: 'center' })}>{name}</Text>
      {faded ? <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(43,35,33,0.5)' }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ticket: { flexDirection: 'row', alignItems: 'center', borderRadius: 2, boxShadow: '4px 9px 20px rgba(0,0,0,0.32)', backgroundImage: 'linear-gradient(105deg, rgba(255,255,255,0.14), rgba(0,0,0,0.07))' },
  stub: { height: '100%', borderRightWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(27,42,51,0.45)' },
});
