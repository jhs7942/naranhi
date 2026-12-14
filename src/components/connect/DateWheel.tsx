import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { interpolateColor, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';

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

/**
 * 시·분 휠 (일정 알림 시각).
 * 끝이 이어진 휠이라 00에서 위로 굴리면 59(시는 23)로, 59에서 아래로 굴리면 00으로 넘어간다.
 * 굴리는 동안 칸마다 크기·투명도·기울기가 이어지며 바뀌고, 세게 튕기면 멀리 굴러간다.
 */
export function TimeWheel({ value, onChange }: { value: Date; onChange: (time: Date) => void }) {
  const pick = (hour: number, minute: number) => {
    const next = new Date(value);
    next.setHours(hour, minute, 0, 0);
    onChange(next);
  };
  return (
    <View style={styles.frame}>
      <View style={styles.selected} />
      <LoopColumn label="시" items={hours} value={value.getHours()} onChange={(hour) => pick(hour, value.getMinutes())} />
      <Text style={text('medium', 20, ROW, colors.gray, { alignSelf: 'center' })}>:</Text>
      <LoopColumn label="분" items={minutes} value={value.getMinutes()} onChange={(minute) => pick(value.getHours(), minute)} />
    </View>
  );
}

/** 끝이 이어진 휠을 흉내 내려고 같은 숫자 묶음을 위아래로 이만큼 반복해 둔다 (홀수, 가운데 묶음에서 시작) */
const CYCLES = 41;
/** 가운데 묶음에서 이만큼 묶음 넘게 멀어지면, 멈췄을 때 같은 숫자의 가운데 묶음 자리로 몰래 되돌린다 */
const RECENTER_AFTER = 8;

/**
 * 끝이 이어진 숫자 휠 한 줄.
 * - 값은 손을 떼고 멈췄을 때만 바깥에 알린다 (굴리는 중에 매번 알리면 화면 전체가 다시 그려져 버벅였다)
 * - 가운데 표시는 스크롤 위치(UI 스레드)로 바로 계산해 굴리는 중에도 부드럽게 따라온다
 */
function LoopColumn({ label, items, value, onChange }: { label: string; items: number[]; value: number; onChange: (v: number) => void }) {
  const n = items.length;
  const listRef = useRef<FlatList<number>>(null);
  const scrollY = useSharedValue(0);
  const rows = useMemo(() => Array.from({ length: n * CYCLES }, (_, i) => i), [n]);
  const middle = Math.floor(CYCLES / 2) * n;
  const itemAt = (row: number) => items[((row % n) + n) % n];
  const valueIndex = Math.max(0, items.indexOf(value));
  /** 처음 열 때 가운데에 둘 줄 (가운데 묶음 안의 지금 값) */
  const [initialRow] = useState(() => middle + valueIndex);
  /** 지금 가운데에 놓인 줄 번호 (반복 묶음까지 센 번호) */
  const at = useRef(initialRow);

  // 바깥에서 값이 바뀌었을 때(처음 열기, 다른 날짜 고르기)만 그 값으로 한 번에 옮긴다
  useEffect(() => {
    if (itemAt(at.current) === value) return;
    at.current = middle + valueIndex;
    listRef.current?.scrollToOffset({ offset: at.current * ROW, animated: false });
    // itemAt·middle은 items·n에서 나온다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, valueIndex, middle]);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollY.value = e.contentOffset.y;
    },
  });

  /** 멈춘 자리의 값을 알리고, 가운데 묶음에서 너무 멀어졌으면 같은 숫자 자리로 되돌린다 */
  const settle = (y: number) => {
    let row = Math.round(y / ROW);
    if (Math.abs(row - middle) > n * RECENTER_AFTER) {
      row = middle + (((row % n) + n) % n);
      listRef.current?.scrollToOffset({ offset: row * ROW, animated: false });
    }
    at.current = row;
    const item = itemAt(row);
    if (item !== value) onChange(item);
  };

  return (
    <Animated.FlatList
      ref={listRef}
      data={rows}
      keyExtractor={(row) => String(row)}
      accessibilityLabel={label}
      style={styles.column}
      contentContainerStyle={{ paddingVertical: ROW * 2 }}
      getItemLayout={(_, i) => ({ length: ROW, offset: ROW * i, index: i })}
      initialScrollIndex={initialRow}
      initialNumToRender={VISIBLE + 4}
      windowSize={5}
      showsVerticalScrollIndicator={false}
      // 화면 전체도 스크롤되므로 안드로이드에서 휠이 먼저 움직이게 한다
      nestedScrollEnabled
      snapToInterval={ROW}
      // 'fast'는 금방 멈춰서 여러 칸을 넘기기 힘들었다. 기본 감속으로 튕긴 만큼 더 멀리 굴러가게 한다
      decelerationRate="normal"
      scrollEventThrottle={16}
      onScroll={onScroll}
      // 튕기지 않고 놓으면 관성 스크롤이 없으니 여기서, 튕기면 다 굴러간 뒤에 값을 정한다
      onScrollEndDrag={(e) => {
        if (Math.abs(e.nativeEvent.velocity?.y ?? 0) < 0.05) settle(e.nativeEvent.contentOffset.y);
      }}
      onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.y)}
      renderItem={({ item: row }) => (
        <LoopRow
          row={row}
          label={label}
          item={itemAt(row)}
          scrollY={scrollY}
          onPress={() => {
            // 누른 칸으로 부드럽게 굴려 가운데에 둔다
            listRef.current?.scrollToOffset({ offset: row * ROW, animated: true });
            at.current = row;
            if (itemAt(row) !== value) onChange(itemAt(row));
          }}
        />
      )}
    />
  );
}

/** 휠의 한 칸. 가운데에서 떨어진 거리에 따라 작아지고 흐려지고 뒤로 눕는다 (원통 휠처럼) */
function LoopRow({ row, label, item, scrollY, onPress }: { row: number; label: string; item: number; scrollY: SharedValue<number>; onPress: () => void }) {
  const motion = useAnimatedStyle(() => {
    // 0이면 가운데, 1이면 한 칸 위/아래
    const d = (row * ROW - scrollY.value) / ROW;
    const a = Math.min(Math.abs(d), 2.5);
    return {
      opacity: 1 - a * 0.3,
      transform: [{ perspective: 500 }, { rotateX: `${Math.max(-70, Math.min(70, -d * 24))}deg` }, { scale: 1 - a * 0.09 }],
    };
  });
  const color = useAnimatedStyle(() => {
    const a = Math.min(Math.abs((row * ROW - scrollY.value) / ROW), 1);
    return { color: interpolateColor(a, [0, 1], [colors.ink, colors.checkbox]) };
  });
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${item}`} onPress={onPress} style={styles.row}>
      <Animated.Text style={[text('bold', 22, ROW), motion, color]}>{String(item).padStart(2, '0')}</Animated.Text>
    </Pressable>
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
