import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui';
import { useQuery } from '@/data/DataProvider';
import type { Couple, DateKey, DiaryEntry, Photo } from '@/data/types';
import { dayCount, fmt, parse, weekday } from '@/lib/date';
import { useTextScale } from '@/lib/useTextScale';
import { colors, text } from '@/theme/tokens';

interface Page {
  date: DateKey;
  entries: DiaryEntry[];
}

/**
 * 기록 5 · 일기장. 하루 = 한 장, 좌우로 밀거나 아래 버튼으로 넘긴다.
 * TODO(volume-key): 볼륨키 넘김은 네이티브 모듈이 필요하다. 동작하기 전까지 '볼륨키로 넘기기' 안내도 보여 주지 않는다.
 */
export default function DiaryBookScreen() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const { data } = useQuery(async (r) => {
    const [couple, entries, photos] = await Promise.all([r.couple.getCouple(), r.diary.listEntries(), r.photos.listPhotos()]);
    return { couple, entries, photos };
  });

  // 오래된 날 → 최근 날 순서 (책처럼 넘김). 하루 안에서는 먼저 쓴 글이 위
  const pages = useMemo<Page[]>(() => {
    const map = new Map<DateKey, DiaryEntry[]>();
    for (const e of data?.entries ?? []) map.set(e.date, [...(map.get(e.date) ?? []), e]);
    return [...map].map(([day, entries]) => ({ date: day, entries })).reverse();
  }, [data]);

  if (!data || pages.length === 0) return <SafeAreaView style={styles.screen} />;
  return <Book pages={pages} couple={data.couple} photos={data.photos} startDate={date} />;
}

function Book({ pages, couple, photos, startDate }: { pages: Page[]; couple: Couple; photos: Photo[]; startDate?: DateKey }) {
  const { width } = useWindowDimensions();
  const [scale, nextScale] = useTextScale();
  const list = useRef<FlatList<Page>>(null);
  // 연 날짜부터 보여 준다. 없으면 가장 최근 장
  const [initialIndex] = useState(() => {
    const found = pages.findIndex((p) => p.date === startDate);
    return found < 0 ? pages.length - 1 : found;
  });
  const [index, setIndex] = useState(initialIndex);
  // 가로 FlatList 항목은 세로로 늘어나지 않으므로 영역 높이를 재서 넘긴다
  const [pageHeight, setPageHeight] = useState(0);
  // FlatList는 onViewableItemsChanged가 바뀌면 안 되므로 고정된 콜백을 쓴다
  const onViewable = useCallback(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    if (viewableItems[0]?.index != null) setIndex(viewableItems[0].index);
  }, []);

  const go = (to: number) => {
    list.current?.scrollToIndex({ index: to, animated: true });
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.side}>
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}>
            <Icon name="chevronLeft" size={22} />
            <Text style={text('regular', 13, 18)}>기록</Text>
          </Pressable>
        </View>
        <Text style={text('bold', 17, 22)}>일기장</Text>
        <View style={[styles.side, { alignItems: 'flex-end' }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="글자 크기 바꾸기" onPress={nextScale} style={styles.aa}>
            <Text style={text('medium', 17, 22)}>Aa</Text>
          </Pressable>
        </View>
      </View>

      <View style={{ flex: 1 }} onLayout={(e) => setPageHeight(e.nativeEvent.layout.height)}>
        {pageHeight > 0 ? (
          <FlatList
            ref={list}
            data={pages}
            extraData={scale}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(p) => p.date}
            initialScrollIndex={initialIndex}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            onViewableItemsChanged={onViewable}
            viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
            renderItem={({ item }) => (
              <View style={{ width, height: pageHeight }}>
                <DayPage page={item} couple={couple} photos={photos} scale={scale} />
              </View>
            )}
          />
        ) : null}
      </View>

      <View style={styles.footer}>
        <PageButton label="이전 기록" disabled={index === 0} onPress={() => go(index - 1)} />
        <Text style={text('medium', 11, 16)}>
          {index + 1}
          <Text style={text('regular', 11, 16, colors.gray)}> / {pages.length}</Text>
        </Text>
        <PageButton label="다음 기록" right disabled={index >= pages.length - 1} onPress={() => go(index + 1)} />
      </View>
    </SafeAreaView>
  );
}

function DayPage({ page, couple, photos, scale }: { page: Page; couple: Couple; photos: Photo[]; scale: number }) {
  const d = parse(page.date);
  const dayNo = dayCount(couple.startDate, page.date);
  return (
    <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <View style={styles.dateBlock}>
        <View style={styles.dateRow}>
          <Text style={text('bold', 26, 35, colors.ink, { letterSpacing: -0.7 })}>
            {d.getMonth() + 1}월 {d.getDate()}일
          </Text>
          <Text style={text('regular', 14, 25, colors.gray)}>{weekday(page.date)}요일</Text>
        </View>
        {dayNo === undefined ? null : <Text style={text('regular', 11, 20, colors.gray, { paddingTop: 4 })}>함께한 지 {dayNo}일</Text>}
      </View>
      {page.entries.map((e, i) => {
        const photo = photos.find((p) => p.id === e.photoIds[0]);
        return (
          <View key={e.id} style={[styles.entry, i > 0 && styles.entryDivider]}>
            <View style={styles.entryHead}>
              <Text style={text('medium', 12, 17)}>{couple.members.find((m) => m.id === e.authorId)?.name}</Text>
              <Text style={text('regular', 10, 15, colors.gray, { flex: 1 })}>{fmt.time(e.createdAt)}</Text>
              {e.heartedBy.length > 0 ? <Icon name="heartFilled" size={16} /> : null}
            </View>
            {photo ? (
              <View style={styles.entryPhoto}>
                <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" />
              </View>
            ) : null}
            {e.body ? <Text style={text('batang', 15.5 * scale, 29 * scale, colors.ink, { paddingTop: 12 })}>{e.body}</Text> : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

function PageButton({ label, right, disabled, onPress }: { label: string; right?: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.pageButton, right && { flexDirection: 'row-reverse' }, disabled && { opacity: 0.3 }]}>
      <Icon name={right ? 'chevronRight20' : 'chevronLeft20'} size={20} />
      <Text style={text('regular', 11, 16, colors.text2)}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  side: { flex: 1, alignItems: 'flex-start' },
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 6 },
  aa: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  page: { paddingTop: 23, paddingHorizontal: 24, paddingBottom: 24 },
  dateBlock: { paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: colors.border },
  dateRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 13 },
  entry: { paddingTop: 16 },
  entryDivider: { marginTop: 20, borderTopWidth: 1, borderTopColor: colors.border },
  entryHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  entryPhoto: { marginTop: 10, width: '100%', aspectRatio: 342 / 257, borderRadius: 8, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  footer: { height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: colors.border },
  pageButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6 },
});
