import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Waiting } from '@/components/Waiting';
import { BigTitle } from '@/components/BigTitle';
import { PaperCard, Screen, useTabBarSpace } from '@/components/paper';
import { EVENT_COLORS, EVENT_INKS, ScheduleRow } from '@/components/ScheduleRow';
import { Icon, IconButton } from '@/components/ui';
import { useQuery } from '@/data/DataProvider';
import type { DateKey, DiaryEntry, Photo, ScheduleEvent } from '@/data/types';
import { dayCount, fmt, isSunday, parse, today, toKey } from '@/lib/date';
import { authorsByDate } from '@/lib/group';
import { colors, text } from '@/theme/tokens';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

/** 달마다 다른 바탕 사진 */
const BACKDROPS = [
  require('@/assets/months/1.jpg'), require('@/assets/months/2.jpg'), require('@/assets/months/3.jpg'), require('@/assets/months/4.jpg'),
  require('@/assets/months/5.jpg'), require('@/assets/months/6.jpg'), require('@/assets/months/7.jpg'), require('@/assets/months/8.jpg'),
  require('@/assets/months/9.jpg'), require('@/assets/months/10.jpg'), require('@/assets/months/11.jpg'), require('@/assets/months/12.jpg'),
] as number[];

/** 일정 (피그마 D1). 위는 달력, 아래 종이에는 고른 날과 다가오는 일정 */

export default function ScheduleScreen() {
  // ?date=YYYY-MM-DD : 날짜 선택 화면(84:2) 바로 보기
  const params = useLocalSearchParams<{ date?: string }>();
  const now = today();
  const bottomSpace = useTabBarSpace();
  const [cursor, setCursor] = useState(() => {
    const d = parse(params.date ?? now);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  // 짧은 달을 거쳐도 처음 고른 일자를 기억한다 (1/31 → 2/28 → 3/31).
  const [selectedDay, setSelectedDay] = useState(() => parse(params.date ?? now).getDate());

  const { data, error, reload, refresh } = useQuery(async (r) => {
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
  const selected = toKey(new Date(cursor.getFullYear(), cursor.getMonth(), Math.min(selectedDay, lastDay)));
  const firstPhotoByDate = useMemo(() => {
    const m = new Map<DateKey, Photo>();
    data?.photos.forEach((p) => {
      if (p.kind === 'photo' && !m.has(p.takenOn)) m.set(p.takenOn, p);
    });
    return m;
  }, [data]);

  const authors = useMemo(() => authorsByDate(data?.entries ?? []), [data]);

  const backdrop = BACKDROPS[cursor.getMonth()];
  if (!data) return <Screen backdrop={backdrop} edges={['top']}>{error ? <Waiting failed="일정을 불러오지 못했어요" onRetry={refresh} /> : null}</Screen>;
  const { couple, events, entries } = data;
  const shiftMonth = (delta: number) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + delta, 1));
  const selectDate = (date: DateKey) => {
    const d = parse(date);
    setCursor(new Date(d.getFullYear(), d.getMonth(), 1));
    setSelectedDay(d.getDate());
  };

  return (
    <Screen backdrop={backdrop} edges={['top']}>
      <BigTitle value={cursor.getMonth() + 1} unit="월" note={String(cursor.getFullYear())}>
        <View style={styles.actions}>
          {/* 다른 날을 골랐거나 다른 달을 보는 중이면 '오늘'로 돌아오는 버튼 */}
          {selected !== now ? (
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => selectDate(now)} style={styles.todayPill}>
              <Text style={text('medium', 12.5, 18, colors.text)}>오늘</Text>
            </Pressable>
          ) : null}
          <IconButton icon="chevronLeft20" size={20} box={40} label="이전 달" onPress={() => shiftMonth(-1)} />
          <IconButton icon="chevronRight20" size={20} box={40} label="다음 달" onPress={() => shiftMonth(1)} />
          <IconButton icon="plus" size={24} label={`${fmt.monthDay(selected)}에 일정 추가`} onPress={() => router.push({ pathname: '/schedule-add', params: { date: selected } })} />
        </View>
      </BigTitle>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: bottomSpace }}>
        <View style={styles.weekRow}>
          {WEEK.map((w, i) => (
            <Text key={w} style={[text('regular', 11, 16, i === 0 ? colors.red : colors.text2, { textAlign: 'center' }), styles.col]}>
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
                photo={firstPhotoByDate.get(key)}
                authors={authors.get(key)}
                // 일정이 여러 개면 먼저 정한 일정만 보여 준다
                event={events.find((e) => coversDate(e, key))}
                onPress={() => setSelectedDay(parse(key).getDate())}
              />
            ) : (
              <View key={`blank-${i}`} style={styles.cell} />
            ),
          )}
        </View>

        <PaperCard style={styles.paper}>
          <DayDetail
            date={selected}
            dayNo={dayCount(couple.startDate, selected)}
            events={events.filter((e) => coversDate(e, selected))}
            entries={entries.filter((e) => e.date === selected)}
            photos={data.photos.filter((p) => p.takenOn === selected)}
          />
          <Upcoming events={events.filter((e) => e.date > now && !coversDate(e, selected))} today={now} />
        </PaperCard>
      </ScrollView>
    </Screen>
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
  photo,
  authors,
  event,
  onPress,
}: {
  date: DateKey;
  isToday: boolean;
  isSelected: boolean;
  photo?: Photo;
  authors?: ReadonlySet<DiaryEntry['authorId']>;
  event?: ScheduleEvent;
  onPress: () => void;
}) {
  const starts = event?.date === date || (event && parse(date).getDay() === 0);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${fmt.longDay(date)}${isToday ? ', 오늘' : ''}${event ? `, ${event.title}` : ''}`}
      accessibilityState={{ selected: isSelected }}
      onPress={onPress}
      style={[styles.cell, styles.dayCell]}>
      {photo ? (
        <>
          <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.24)' }]} />
        </>
      ) : null}
      <View style={[styles.number, isToday && { backgroundColor: colors.white }]}>
        <Text style={text(isToday ? 'bold' : 'medium', 11, 16, isToday ? colors.ink : isSunday(date) ? colors.red : colors.text)}>{parse(date).getDate()}</Text>
      </View>
      {event && starts ? (
        <Text numberOfLines={1} style={[text('pen', 15, 19, colors.text), styles.eventName]}>
          {event.title}
        </Text>
      ) : null}
      {authors ? (
        <View style={[styles.dots, event && { bottom: 9 }]}>
          {authors.has('seo') ? <View style={[styles.dot, { backgroundColor: colors.seo.fg }]} /> : null}
          {authors.has('do') ? <View style={[styles.dot, { backgroundColor: colors.do.fg }]} /> : null}
        </View>
      ) : null}
      {event ? <View style={[styles.eventLine, { backgroundColor: EVENT_COLORS[event.color] }]} /> : null}
      {isSelected ? <View pointerEvents="none" style={styles.selected} /> : null}
    </Pressable>
  );
}

const openEvent = (event: ScheduleEvent) => router.push({ pathname: '/event/[id]', params: { id: event.id } });

function Upcoming({ events, today: now }: { events: ScheduleEvent[]; today: DateKey }) {
  if (events.length === 0) return null;
  return (
    <View style={{ paddingTop: 14 }}>
      <Text style={text('medium', 12, 17, colors.inkSoft)}>다가오는 일정</Text>
      <View style={{ paddingTop: 4 }}>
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
  photos,
}: {
  date: DateKey;
  dayNo?: number;
  events: ScheduleEvent[];
  entries: DiaryEntry[];
  photos: Photo[];
}) {
  const firstText = entries.find((e) => e.body)?.body;
  return (
    <View>
      <View style={styles.detailHead}>
        <Text style={text('bold', 16, 23, colors.ink)}>{fmt.longDay(date)}</Text>
        {dayNo === undefined || dayNo < 1 ? null : <Text style={text('mono', 11, 16, colors.inkSoft)}>{dayNo}일째</Text>}
      </View>
      {events.map((e) => (
        <Pressable key={e.id} accessibilityRole="button" onPress={() => openEvent(e)} style={styles.eventRow}>
          <View style={[styles.eventBar, { backgroundColor: EVENT_INKS[e.color] }]} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={text('pen', 23, 28, colors.pen)}>{e.title}</Text>
            {e.memo ? (
              <Text numberOfLines={1} style={text('regular', 12.5, 17.5, colors.inkSoft)}>
                {e.memo}
              </Text>
            ) : null}
          </View>
          <Icon name="chevronRight16" size={16} tint={colors.inkSoft} />
        </Pressable>
      ))}
      {entries.length > 0 || photos.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`이 날의 기록 보기. 사진 ${photos.length}장, 일기 ${entries.length}편`}
          onPress={() => router.push({ pathname: '/record/[date]', params: { date } })}
          style={styles.recordRow}>
          {photos.slice(0, 3).map((p) => (
            <Image key={p.id} source={p.source} style={styles.thumb} contentFit="cover" />
          ))}
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={text('regular', 12, 17, colors.ink)}>{[photos.length ? `사진 ${photos.length}장` : '', entries.length ? `일기 ${entries.length}편` : ''].filter(Boolean).join(' · ')}</Text>
            {firstText ? (
              <Text numberOfLines={1} style={text('pen', 20, 25, colors.pen)}>
                {firstText}
              </Text>
            ) : null}
          </View>
        </Pressable>
      ) : null}
      {events.length === 0 && entries.length === 0 && photos.length === 0 ? (
        <Text style={[text('regular', 13, 20, colors.inkSoft), { paddingVertical: 12 }]}>이 날은 아직 비어 있어요.</Text>
      ) : null}
    </View>
  );
}

const LINE = 'rgba(255,255,255,0.42)';

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center' },
  todayPill: { height: 28, paddingHorizontal: 11, borderRadius: 14, borderWidth: 1, borderColor: LINE, justifyContent: 'center', marginRight: 2 },
  weekRow: { flexDirection: 'row', paddingTop: 6, paddingBottom: 5 },
  col: { width: `${100 / 7}%` },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingLeft: 1, paddingTop: 1 },
  cell: { width: `${100 / 7}%`, height: 62 },
  // 이웃 칸과 선이 겹쳐 두꺼워지지 않게 1px씩 포갠다
  dayCell: { marginTop: 0, borderRightWidth: 1, borderBottomWidth: 1, borderColor: LINE, boxShadow: `-1px -1px 0px 0px ${LINE}` },
  number: { position: 'absolute', right: 2, top: 2, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  eventName: { position: 'absolute', left: 3, right: 2, top: 26 },
  eventLine: { position: 'absolute', left: 2, right: 2, bottom: 3, height: 3 },
  dots: { position: 'absolute', left: 5, bottom: 7, flexDirection: 'row', gap: 3 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  selected: { position: 'absolute', top: -1, left: -1, right: -1, bottom: -1, borderWidth: 2.5, borderColor: colors.white },
  paper: { marginTop: 18, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 16, minHeight: 180 },
  detailHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 52, paddingVertical: 5 },
  eventBar: { width: 3, height: 30 },
  recordRow: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 54, marginTop: 8 },
  thumb: { width: 54, height: 54, marginRight: 1, backgroundColor: colors.inkLine },
});
