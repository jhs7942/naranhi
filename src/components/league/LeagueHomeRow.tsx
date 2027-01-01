import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Icon } from '@/components/ui';
import { useQuery } from '@/data/DataProvider';
import { homeLine } from '@/lib/league';
import { colors, text } from '@/theme/tokens';

/** 지난번에 리그 줄이 보였는지. 보였으면 불러오는 동안에도 자리를 잡아 아래 사진이 밀리지 않게 한다 */
const SHOWN_KEY = 'naranhi/home/leagueShown';

/** L1 홈의 이번 주 순위 한 줄. 홈이 늦게 뜨지 않게 따로 불러오고, 서버에 리그가 없으면 자리도 없다 */
export function LeagueHomeRow() {
  const { data, reload } = useQuery((r) => r.league.getLeague());
  useFocusEffect(useCallback(() => reload(), [reload]));
  const [wasShown, setWasShown] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(SHOWN_KEY)
      .then((saved) => setWasShown(saved === '1'))
      .catch(() => undefined);
  }, []);
  const loaded = data && homeLine(data);
  const shown = data ? !!loaded : undefined;
  useEffect(() => {
    if (shown !== undefined) AsyncStorage.setItem(SHOWN_KEY, shown ? '1' : '0').catch(() => undefined);
  }, [shown]);
  const line: ReturnType<typeof homeLine> = loaded ?? (!data && wasShown ? { value: '', href: '/league' } : undefined);
  if (!line) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`주간 리그, ${line.value}${line.note ? `, ${line.note}` : ''}`}
      onPress={() => router.push(line.href)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceAlt }]}>
      <Text style={text('regular', 13, 19, colors.gray)}>주간 리그</Text>
      <Text numberOfLines={1} style={text('bold', 14, 20, colors.ink, { flex: 1 })}>
        {line.value}
      </Text>
      {line.note ? <Text style={text('regular', 13, 19, colors.text2)}>{line.note}</Text> : null}
      <Icon name="chevronRight16" size={16} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 20, marginBottom: 12, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.surface },
});
