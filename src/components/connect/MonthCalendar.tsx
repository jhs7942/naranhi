import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, IconButton } from '@/components/ui';
import type { DateKey } from '@/data/types';
import { fmt, monthKey, parse, toKey } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

import { DateWheel } from './DateWheel';

const SUNDAY = '#d88b86';
const MIN_YEAR = 1950;

/**
 * 날짜 하나를 고르는 달력 (커플 연결 2). max보다 뒤의 날은 고를 수 없다.
 * 화살표로는 몇 년 전까지 가기 힘들어서, 연·월 글자를 누르면 휠로 바꿔 고를 수 있다.
 */
export function MonthCalendar({ value, max, onChange }: { value: DateKey; max: DateKey; onChange: (next: DateKey) => void }) {
  /** 화살표로 넘겨 본 달(1일). 날짜를 고르면 비워서 고른 날의 달을 따라간다 */
  const [browsed, setBrowsed] = useState<DateKey | undefined>(undefined);
  const [wheel, setWheel] = useState(false);

  const shown = parse(browsed ?? value);
  const year = shown.getFullYear();
  const month = shown.getMonth();
  const first = toKey(new Date(year, month, 1));
  const isLast = monthKey(first) >= monthKey(max);
  // 1일 앞의 빈칸 + 그 달의 날짜
  const cells: (number | undefined)[] = [
    ...Array.from({ length: new Date(year, month, 1).getDay() }, () => undefined),
    ...Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => i + 1),
  ];

  const pick = (next: DateKey) => {
    setBrowsed(undefined);
    onChange(next);
  };
  const move = (by: number) => setBrowsed(toKey(new Date(year, month + by, 1)));
  const toggleWheel = () => {
    setBrowsed(undefined);
    setWheel(!wheel);
  };

  return (
    <View>
      <View style={styles.head}>
        <Pressable accessibilityRole="button" accessibilityLabel={wheel ? '달력으로 고르기' : '연도와 월 고르기'} hitSlop={10} onPress={toggleWheel} style={styles.title}>
          <Text style={text('bold', 16, 22)}>{fmt.yearMonth(first)}</Text>
          <Icon name="chevronDown" size={14} style={wheel ? { transform: [{ rotate: '180deg' }] } : undefined} />
        </Pressable>
        {wheel ? null : (
          <View style={styles.arrows}>
            <IconButton icon="chevronLeft20" size={20} box={36} label="이전 달" onPress={() => move(-1)} />
            <View style={{ opacity: isLast ? 0.3 : 1 }}>
              <IconButton icon="chevronRight20" size={20} box={36} label="다음 달" onPress={isLast ? undefined : () => move(1)} />
            </View>
          </View>
        )}
      </View>

      {wheel ? (
        <DateWheel value={value} minYear={MIN_YEAR} max={max} onChange={pick} />
      ) : (
        <View style={styles.grid}>
          {['일', '월', '화', '수', '목', '금', '토'].map((name, i) => (
            <Text key={name} style={[styles.cell, text('regular', 10, 25, i === 0 ? SUNDAY : colors.gray, { textAlign: 'center' })]}>
              {name}
            </Text>
          ))}
          {cells.map((day, i) => {
            if (!day) return <View key={`blank-${i}`} style={[styles.cell, styles.day]} />;
            const key = toKey(new Date(year, month, day));
            const selected = key === value;
            const future = key > max;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={fmt.longDay(key)}
                accessibilityState={{ selected, disabled: future }}
                disabled={future}
                onPress={() => pick(key)}
                style={[styles.cell, styles.day]}>
                <View style={[styles.circle, selected && { backgroundColor: colors.ink }]}>
                  <Text style={selected ? text('bold', 13, 18, colors.white) : text('regular', 13, 18, future ? colors.disabled : colors.text2)}>{day}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { height: 36, marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  arrows: { flexDirection: 'row', gap: 4, marginRight: -8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  // 7칸의 합이 100%를 넘어 줄이 밀리지 않게 조금 작게 잡는다
  cell: { width: '14.28%' },
  day: { height: 35, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
