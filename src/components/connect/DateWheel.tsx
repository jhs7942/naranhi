import { useEffect, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { colors, text } from '@/theme/tokens';

const ROW = 44;
const VISIBLE = 5;
const FIRST_YEAR = 2000;

export interface WheelDate {
  year: number;
  month: number;
  day: number;
}

const daysIn = (year: number, month: number) => new Date(year, month, 0).getDate();
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** 연·월·일 휠 (181:3). 가운데 줄에 놓인 값이 선택된 값이다 */
export function DateWheel({ value, maxYear, onChange }: { value: WheelDate; maxYear: number; onChange: (next: WheelDate) => void }) {
  const years = range(FIRST_YEAR, maxYear);
  const days = range(1, daysIn(value.year, value.month));
  // 달이 바뀌어 날짜가 넘치면(31일 → 2월) 그 달의 마지막 날로 맞춘다
  const fit = (next: WheelDate) => onChange({ ...next, day: Math.min(next.day, daysIn(next.year, next.month)) });

  return (
    <View style={styles.card}>
      <View style={styles.wheel}>
        <View style={styles.selected} />
        <Column label="연" items={years} suffix="년" value={value.year} onChange={(year) => fit({ ...value, year })} />
        <Column label="월" items={range(1, 12)} suffix="월" value={value.month} onChange={(month) => fit({ ...value, month })} />
        <Column label="일" items={days} suffix="일" value={value.day} onChange={(day) => fit({ ...value, day })} />
      </View>
    </View>
  );
}

function Column({ label, items, suffix, value, onChange }: { label: string; items: number[]; suffix: string; value: number; onChange: (v: number) => void }) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  /** 스크롤이 지금 가리키는 칸. 바깥에서 값이 바뀌었을 때만 스크롤을 옮기려고 기억한다 */
  const at = useRef(-1);
  const index = Math.max(0, items.indexOf(value));

  useEffect(() => {
    if (at.current === index) return;
    ref.current?.scrollTo({ y: index * ROW, animated: at.current !== -1 });
    at.current = index;
  }, [index]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.min(items.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / ROW)));
    if (next === at.current) return;
    at.current = next;
    onChange(items[next]);
  };

  return (
    <ScrollView
      ref={ref}
      accessibilityLabel={label}
      style={styles.column}
      contentContainerStyle={{ paddingVertical: ROW * 2 }}
      contentOffset={{ x: 0, y: index * ROW }}
      showsVerticalScrollIndicator={false}
      snapToInterval={ROW}
      decelerationRate="fast"
      scrollEventThrottle={16}
      onScroll={onScroll}>
      {items.map((item, i) => {
        const distance = Math.abs(i - index);
        return (
          <Pressable key={item} accessibilityRole="button" accessibilityLabel={`${item}${suffix}`} onPress={() => onChange(item)} style={styles.row}>
            <Text style={distance === 0 ? text('bold', 18, 21) : text('regular', 16, 19.6, colors.ink, { opacity: distance === 1 ? 0.5 : 0.25 })}>
              {item}
              {suffix}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 14 },
  wheel: { height: ROW * VISIBLE, flexDirection: 'row', overflow: 'hidden' },
  selected: { position: 'absolute', left: 0, right: 0, top: ROW * 2, height: ROW, borderRadius: 12, backgroundColor: colors.white },
  column: { flex: 1, height: ROW * VISIBLE },
  row: { height: ROW, alignItems: 'center', justifyContent: 'center' },
});
