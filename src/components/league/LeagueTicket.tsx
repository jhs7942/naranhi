import { StyleSheet, Text, View } from 'react-native';

import type { DateKey } from '@/data/types';
import { fmt } from '@/lib/date';
import { TIERS } from '@/lib/league';
import { colors, text } from '@/theme/tokens';

/** 등급 티켓 (피그마 L2~L9). weekStart를 주면 왼쪽 조각에 그 주 월요일을 찍는다 */
export function LeagueTicket({ tier, weekStart, small, faded }: { tier: number; weekStart?: DateKey; small?: boolean; faded?: boolean }) {
  const { name, color } = TIERS[tier];
  return (
    <View accessible accessibilityLabel={`${name} 등급`} style={[styles.ticket, small ? styles.small : styles.large, { backgroundColor: color, opacity: faded ? 0.45 : 1 }]}>
      {weekStart ? (
        <View style={styles.stub}>
          <Text style={text('monoMedium', 12, 16, colors.ink)}>{fmt.dotMonthDay(weekStart)}</Text>
        </View>
      ) : null}
      <View style={styles.main}>
        <Text style={text('bold', small ? 15 : 26, small ? 21 : 36)}>{name}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ticket: { flexDirection: 'row', borderRadius: 4, overflow: 'hidden' },
  large: { width: 230, height: 84 },
  small: { flex: 1, height: 44 },
  stub: { width: 54, alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(25,26,24,0.35)' },
  main: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
