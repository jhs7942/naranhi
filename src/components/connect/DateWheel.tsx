import { useEffect, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import type { DateKey } from '@/data/types';
import { parse, toKey } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

const ROW = 42;
const VISIBLE = 5;

const daysIn = (year: number, month: number) => new Date(year, month, 0).getDate();
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** 연·월·일 휠 (커플 연결 1). 가운데 줄에 놓인 값이 선택된 값이다. 고를 수 있는 마지막 날은 max다 */
export function DateWheel({ value, minYear, max, onChange }: { value: DateKey; minYear: number; max: DateKey; onChange: (next: DateKey) => void }) {
  const d = parse(value);
  const last = parse(max);
  const [year, month, day] = [d.getFullYear(), d.getMonth() + 1, d.getDate()];
  const [maxYear, maxMonth, maxDay] = [last.getFullYear(), last.getMonth() + 1, last.getDate()];

  // 앞날은 휠에 아예 넣지 않는다
  const monthsOf = (y: number) => (y === maxYear ? maxMonth : 12);
  const daysOf = (y: number, m: number) => (y === maxYear && m === maxMonth ? maxDay : daysIn(y, m));
  const pick = (y: number, m: number, dd: number) => {
    // 연·월이 바뀌어 넘치는 값(31일 → 2월)은 고를 수 있는 마지막 값으로 맞춘다
    const mm = Math.min(m, monthsOf(y));
    onChange(toKey(new Date(y, mm - 1, Math.min(dd, daysOf(y, mm)))));
  };

  return (
    <View>
      <View style={styles.labels}>
        {['연도', '월', '일'].map((label) => (
          <Text key={label} style={text('regular', 11, 20, colors.gray, { flex: 1, textAlign: 'center' })}>
            {label}
          </Text>
        ))}
      </View>
      <View style={styles.frame}>
        <View style={styles.selected} />
        <Column label="연도" items={range(minYear, maxYear)} value={year} onChange={(y) => pick(y, month, day)} />
        <Column label="월" items={range(1, monthsOf(year))} value={month} onChange={(m) => pick(year, m, day)} />
        <Column label="일" items={range(1, daysOf(year, month))} value={day} onChange={(dd) => pick(year, month, dd)} />
      </View>
    </View>
  );
}

const hours = range(0, 23);
const minutes = range(0, 59);

/** 날짜 휠과 같은 조작으로 시·분을 고른다. */
export function TimeWheel({ value, onChange }: { value: Date; onChange: (time: Date) => void }) {
  const pick = (hour: number, minute: number) => {
    const next = new Date(value);
    next.setHours(hour, minute, 0, 0);
    onChange(next);
  };
  return (
    <View style={styles.frame}>
      <View style={styles.selected} />
      <Column label="시" items={hours} value={value.getHours()} onChange={(hour) => pick(hour, value.getMinutes())} />
      <Text style={text('medium', 20, ROW, colors.gray, { alignSelf: 'center' })}>:</Text>
      <Column label="분" items={minutes} value={value.getMinutes()} onChange={(minute) => pick(value.getHours(), minute)} />
    </View>
  );
}

function Column({ label, items, value, onChange }: { label: string; items: number[]; value: number; onChange: (v: number) => void }) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  /** 스크롤이 지금 가리키는 칸. 바깥에서 값이 바뀌었을 때만 스크롤을 옮기려고 기억한다 */
  const at = useRef(-1);
  const index = Math.max(0, items.indexOf(value));

  useEffect(() => {
    if (at.current === index) return;
    at.current = index;
    // 움직이며 옮기면 지나가는 칸이 선택돼 버려서 한 번에 옮긴다
    ref.current?.scrollTo({ y: index * ROW, animated: false });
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
      // 화면 전체도 스크롤되므로 안드로이드에서 휠이 먼저 움직이게 한다
      nestedScrollEnabled
      snapToInterval={ROW}
      decelerationRate="fast"
      scrollEventThrottle={16}
      onScroll={onScroll}>
      {items.map((item, i) => {
        const distance = Math.abs(i - index);
        return (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${item}`}
            accessibilityState={{ selected: distance === 0 }}
            onPress={() => onChange(item)}
            style={styles.row}>
            <Text style={distance === 0 ? text('bold', 22, ROW) : text('regular', 20, ROW, distance === 1 ? colors.checkbox : colors.photoBg)}>
              {label === '시' || label === '분' ? String(item).padStart(2, '0') : item}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  labels: { flexDirection: 'row', paddingBottom: 9 },
  frame: { flexDirection: 'row', paddingVertical: 10, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
  selected: { position: 'absolute', left: 0, right: 0, top: 10 + ROW * 2 - 3, height: 48, borderRadius: 10, backgroundColor: colors.surface },
  column: { flex: 1, height: ROW * VISIBLE },
  row: { height: ROW, alignItems: 'center', justifyContent: 'center' },
});
