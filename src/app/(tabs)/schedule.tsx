import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EVENT_COLORS, ScheduleRow } from '@/components/ScheduleRow';
import { Fab, Icon, IconButton } from '@/components/ui';
import { useQuery } from '@/data/DataProvider';
import type { DateKey, DiaryEntry, Photo, ScheduleEvent } from '@/data/types';
import { dayCount, dDay, fmt, isSunday, parse, today, toKey } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

export default function ScheduleScreen() {
  // ?date=YYYY-MM-DD : 날짜 선택 화면(84:2) 바로 보기
  const params = useLocalSearchParams<{ date?: string }>();
  const now = today();
  const [cursor, setCursor] = useState(() => {
    const d = parse(params.date ?? now);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  // 짧은 달을 거쳐도 처음 고른 일자를 기억한다 (1/31 → 2/28 → 3/31).
  const [selectedDay, setSelectedDay] = useState(() => params.date ? parse(params.date).getDate() : null);

  const { data, reload } = useQuery(async (r) => {
    const [couple, events, entries, photos] = await Promise.all([
      r.couple.getCouple(),
      r.schedule.listEvents(),
      r.diary.listEntries(),
      r.photos.listPhotos(),
    ]);
    return { couple, events, entries, photos };
  });

  // 일정 추가에서 돌아오면 새 일정 반영
  useFocusEffect(useCallback(() => reload(), [reload]));

  const lastDay = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const cells = useMemo(() => monthCells(cursor, lastDay), [cursor, lastDay]);
  const day = Math.min(selectedDay ?? parse(now).getDate(), lastDay);
  const targetDate = toKey(new Date(cursor.getFullYear(), cursor.getMonth(), day));
  const selected = selectedDay === null ? null : targetDate;
  const firstPhotoByDate = useMemo(() => {
    const m = new Map<DateKey, Photo>();
    data?.photos.forEach((p) => {
      if (p.kind === 'photo' && !m.has(p.takenOn)) m.set(p.takenOn, p);
    });
    return m;
  }, [data]);

  if (!data) return <SafeAreaView edges={['top']} style={styles.screen} />;
  const { couple, events, entries } = data;
  const nextMeet = events.find((e) => e.kind === 'meet' && (e.endDate ?? e.date) >= now);
  const shiftMonth = (delta: number) => {
    setCursor((c) => new Date(c.getFullYear(), c.getMonth() + delta, 1));
    setSelectedDay((current) => current ?? parse(now).getDate());
  };
  const selectDate = (date: DateKey) => {
    const d = parse(date);
    setCursor(new Date(d.getFullYear(), d.getMonth(), 1));
    setSelectedDay(d.getDate());
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.header}>
        <Text style={text('bold', 28, 39.2, colors.ink, { letterSpacing: -0.56 })}>일정</Text>
        {nextMeet ? (
          <Pressable accessibilityRole="button" onPress={() => selectDate(nextMeet.date)} style={styles.meet}>
            <Text style={text('regular', 12.5, 17.5, colors.gray)}>다음 만남</Text>
            <Text style={text('bold', 17, 23.8)}>{nextMeet.date <= now ? 'D-day' : dDay(now, nextMeet.date)}</Text>
            <Text style={text('regular', 13, 18.2, colors.text2)}>{fmt.monthDayW(nextMeet.date)}</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 88 }}>
        <View style={styles.monthRow}>
          <Text style={[text('bold', 17, 23.8), { flex: 1 }]}>{fmt.yearMonth(toKey(cursor))}</Text>
          {/* 다른 날을 골랐거나 다른 달을 보는 중이면 '오늘'로 돌아오는 버튼 */}
          {(selected && selected !== now) || !now.startsWith(toKey(cursor).slice(0, 7)) ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => selectDate(now)}
              style={styles.todayPill}>
              <Text style={text('medium', 13.5, 18.9, colors.text2)}>오늘</Text>
            </Pressable>
          ) : null}
          <IconButton icon="chevronLeft20" size={20} label="이전 달" onPress={() => shiftMonth(-1)} />
          <IconButton icon="chevronRight20" size={20} label="다음 달" onPress={() => shiftMonth(1)} />
        </View>

        <View style={styles.weekRow}>
          {WEEK.map((w, i) => (
            <Text key={w} style={[text('regular', 12, 16.8, i === 0 ? colors.red : colors.gray, { textAlign: 'center' }), styles.col]}>
              {w}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((key, i) =>
            key ? (
              <DayCell
                key={key}
                date={key}
                isToday={key === now}
                isSelected={key === selected}
                somethingSelected={!!selected && selected !== now}
                photo={firstPhotoByDate.get(key)}
                // 일정이 여러 개면 먼저 정한 일정의 색만 보여 준다
                event={events.find((e) => coversDate(e, key))}
                onPress={() => setSelectedDay(selected === key ? null : parse(key).getDate())}
              />
            ) : (
              <View key={`blank-${i}`} style={styles.cell} />
            ),
          )}
        </View>

        {selected ? (
          <DayDetail
            date={selected}
            dayNo={dayCount(couple.startDate, selected)}
            events={events.filter((e) => coversDate(e, selected))}
            entries={entries.filter((e) => e.date === selected)}
            photo={firstPhotoByDate.get(selected)}
          />
        ) : (
          <Upcoming events={events.filter((e) => e.date > now)} today={now} />
        )}
      </ScrollView>

      <Fab
        icon="plus"
        iconSize={26}
        label={`${fmt.monthDay(targetDate)}에 일정 추가`}
        onPress={() => router.push({ pathname: '/schedule-add', params: { date: targetDate } })}
      />
    </SafeAreaView>
  );
}

/** 여러 날 일정은 시작일~종료일 모두에 표시한다 */
function coversDate(event: ScheduleEvent, date: DateKey) {
  return event.date <= date && date <= (event.endDate ?? event.date);
}

function monthCells(first: Date, days: number): (DateKey | null)[] {
  const lead = first.getDay();
  const cells: (DateKey | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= days; d++) cells.push(toKey(new Date(first.getFullYear(), first.getMonth(), d)));
  return cells;
}

function DayCell({
  date,
  isToday,
  isSelected,
  somethingSelected,
  photo,
  event,
  onPress,
}: {
  date: DateKey;
  isToday: boolean;
  isSelected: boolean;
  somethingSelected: boolean;
  photo?: Photo;
  event?: ScheduleEvent;
  onPress: () => void;
}) {
  const day = parse(date).getDate();
  // 오늘: 기본은 검정 칸, 다른 날을 고른 동안엔 테두리만
  const todayFilled = isToday && !somethingSelected;
  const todayRing = isToday && somethingSelected;
  const numColor = photo || todayFilled ? colors.white : isSunday(date) ? colors.red : colors.ink;
  const bold = !!photo || isToday;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${fmt.longDay(date)}`}
      accessibilityState={{ selected: isSelected }}
      onPress={onPress}
      style={styles.cell}>
      <View
        style={[
          styles.dayBox,
          todayFilled && { backgroundColor: colors.ink },
          (todayRing || (isSelected && !isToday)) && styles.ring,
        ]}>
        {photo ? (
          <View style={[StyleSheet.absoluteFill, { borderRadius: isSelected ? 9 : 11, overflow: 'hidden', margin: isSelected ? 2 : 0 }]}>
            <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.22)' }]} />
          </View>
        ) : null}
        <Text style={text(bold ? 'bold' : 'regular', 16, 22.4, numColor)}>{day}</Text>
      </View>
      <View style={styles.markerSlot}>{event ? <View style={[styles.marker, { backgroundColor: EVENT_COLORS[event.color] }]} /> : null}</View>
    </Pressable>
  );
}

const openEvent = (event: ScheduleEvent) => router.push({ pathname: '/event/[id]', params: { id: event.id } });

function Upcoming({ events, today: now }: { events: ScheduleEvent[]; today: DateKey }) {
  return (
    <View style={{ paddingTop: 18, paddingHorizontal: 4 }}>
      <Text style={text('bold', 13, 18.2, colors.gray)}>다가오는 일정</Text>
      <View style={{ paddingTop: 6 }}>
        {events.map((e, i) => (
          <ScheduleRow key={e.id} event={e} today={now} divider={i > 0} onPress={() => openEvent(e)} />
        ))}
      </View>
    </View>
  );
}

function DayDetail({
  date,
  dayNo,
  events,
  entries,
  photo,
}: {
  date: DateKey;
  dayNo?: number;
  events: ScheduleEvent[];
  entries: DiaryEntry[];
  photo?: Photo;
}) {
  const firstText = entries.find((e) => e.body)?.body;
  return (
    <View style={styles.detail}>
      <View style={styles.detailHead}>
        <Text style={text('bold', 17, 23.8)}>{fmt.longDay(date)}</Text>
        {dayNo === undefined || dayNo < 1 ? null : <Text style={text('regular', 13, 18.2, colors.text2)}>{dayNo}일째</Text>}
      </View>
      {events.map((e) => (
        <Pressable key={e.id} accessibilityRole="button" onPress={() => openEvent(e)} style={styles.eventRow}>
          <View style={[styles.eventBar, { backgroundColor: EVENT_COLORS[e.color] }]} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={text('medium', 15.5, 21.7)}>{e.title}</Text>
            {e.memo ? (
              <Text numberOfLines={1} style={text('regular', 12.5, 17.5, colors.gray)}>
                {e.memo}
              </Text>
            ) : null}
          </View>
          <Icon name="chevronRight16" size={16} />
        </Pressable>
      ))}
      {entries.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/record/[date]', params: { date } })}
          style={styles.recordRow}>
          <View style={styles.recordThumb}>{photo ? <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>
          <View style={{ flex: 1 }}>
            <Text style={text('regular', 12.5, 17.5, colors.gray)}>이 날의 기록</Text>
            {firstText ? (
              <Text numberOfLines={1} style={text('batang', 15, 22.5)}>
                {firstText}
              </Text>
            ) : null}
          </View>
          <Icon name="chevronRight16" size={16} />
        </Pressable>
      ) : null}
      {events.length === 0 && entries.length === 0 ? (
        <Text style={[text('regular', 13, 20, colors.gray), { paddingVertical: 16, paddingHorizontal: 4 }]}>이 날은 아직 비어 있어요.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { height: 62, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 6, paddingLeft: 20, paddingRight: 8, paddingBottom: 8 },
  meet: { flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingHorizontal: 8, minHeight: 44, paddingTop: 4, borderRadius: 12 },
  monthRow: { height: 44, flexDirection: 'row', alignItems: 'center', paddingLeft: 6 },
  todayPill: { height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: colors.surface, justifyContent: 'center', marginRight: 4 },
  weekRow: { flexDirection: 'row', paddingVertical: 6 },
  col: { width: `${100 / 7}%` },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 52, alignItems: 'center', paddingTop: 3 },
  dayBox: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  ring: { boxShadow: `inset 0px 0px 0px 1.5px ${colors.ink}` },
  markerSlot: { height: 10, paddingTop: 2, justifyContent: 'center' },
  marker: { width: 10, height: 3, borderRadius: 2 },
  detail: { marginTop: 8, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  detailHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 4 },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 60, paddingTop: 6, paddingHorizontal: 4 },
  eventBar: { width: 4, height: 34, borderRadius: 2 },
  recordRow: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 64, paddingHorizontal: 4 },
  recordThumb: { width: 44, height: 44, borderRadius: 9, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
});
