import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { LeagueDivision } from '@/data/types';
import { DIVISION_LABEL } from '@/lib/league';
import { colors, text } from '@/theme/tokens';

const DIVISIONS: LeagueDivision[] = ['girlfriend', 'boyfriend'];

/** 여자친구인지 남자친구인지 고른다. 주간 리그가 이걸로 나뉜다 (온보딩의 닉네임 화면, 홈) */
export function DivisionPicker({ value, onChange }: { value?: LeagueDivision; onChange: (division: LeagueDivision) => void }) {
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="여자친구인가요, 남자친구인가요?" style={styles.row}>
        {DIVISIONS.map((d) => (
          <Pressable key={d} accessibilityRole="radio" accessibilityState={{ checked: d === value }} onPress={() => onChange(d)} style={[styles.choice, d === value && styles.chosen]}>
            <Text style={text('bold', 15, 22)}>{DIVISION_LABEL[d]}</Text>
            <View style={[styles.radio, d === value && styles.radioOn]} />
          </Pressable>
        ))}
      </View>
      <Text style={text('regular', 13, 20, colors.gray, { paddingTop: 10 })}>{'같은 쪽끼리 일주일 동안 점수를 겨뤄요.\n남에게는 이름 대신 별명이 보여요.'}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  choice: { flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 17, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: 'rgba(255,255,255,0.05)' },
  chosen: { borderColor: colors.text, backgroundColor: 'rgba(255,255,255,0.1)' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.2, borderColor: colors.checkbox },
  radioOn: { borderWidth: 6, borderColor: colors.orange, backgroundColor: colors.white },
});
