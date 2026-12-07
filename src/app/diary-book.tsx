import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar, Icon } from '@/components/ui';
import { useQuery } from '@/data/DataProvider';
import type { Couple, DateKey, DiaryEntry, Photo } from '@/data/types';
import { dayCount, fmt, parse, weekday } from '@/lib/date';
import { colors, shadows, text } from '@/theme/tokens';

interface Page {
  date: DateKey;
  entries: DiaryEntry[];
}

/**
 * 일기장 · 넘김 (26:2). 하루 = 한 장, 좌우 스와이프로 넘긴다.
 * TODO(volume-key): 볼륨키로 장 넘기기. 네이티브 모듈이 필요해서 development build에서 구현한다.
 */
export default function DiaryBookScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<Page>>(null);
  const { data } = useQuery(async (r) => {
    const [couple, entries, photos] = await Promise.all([r.couple.getCouple(), r.diary.listEntries(), r.photos.listPhotos()]);
    return { couple, entries, photos };
  });

  // 오래된 날 → 최근 날 순서 (책처럼 넘김)
  const pages = useMemo<Page[]>(() => {
    if (!data) return [];
    const map = new Map<DateKey, DiaryEntry[]>();
    for (const e of [...data.entries].reverse()) {
      if (!e.body) continue;
      map.set(e.date, [...(map.get(e.date) ?? []), e]);
    }
    return [...map].map(([date, entries]) => ({ date, entries }));
  }, [data]);

  const initialIndex = Math.max(0, params.date ? pages.findIndex((p) => p.date === params.date) : pages.length - 1);
  const [index, setIndex] = useState(initialIndex);
  // 가로 FlatList 항목은 세로로 늘어나지 않으므로 영역 높이를 재서 넘긴다
  const [pageHeight, setPageHeight] = useState(0);
  // FlatList는 onViewableItemsChanged가 바뀌면 안 되므로 고정된 콜백을 쓴다
  const onViewable = useCallback(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    if (viewableItems[0]?.index != null) setIndex(viewableItems[0].index);
  }, []);

  const go = (delta: number) => {
    const next = Math.min(pages.length - 1, Math.max(0, index + delta));
    listRef.current?.scrollToIndex({ index: next, animated: true });
    setIndex(next);
  };

  if (!data || pages.length === 0) return <SafeAreaView style={styles.screen} />;
  const current = pages[index] ?? pages[0];
  const progress = pages.length > 1 ? index / (pages.length - 1) : 1;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}>
          <Icon name="chevronLeft" size={22} />
          <Text style={text('regular', 15, 21)}>기록</Text>
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={text('bold', 15, 18.75)}>일기장</Text>
          <Text style={text('regular', 11, 13.75, colors.gray)}>{fmt.yearMonth(current.date)}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="글자 크기" style={styles.aa}>
          <Text style={text('batangBold', 16, 22.4)}>Aa</Text>
        </Pressable>
      </View>

      <View style={{ flex: 1 }} onLayout={(e) => setPageHeight(e.nativeEvent.layout.height)}>
      {pageHeight > 0 ? (
      <FlatList
        ref={listRef}
        data={pages}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(p) => p.date}
        initialScrollIndex={initialIndex}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        renderItem={({ item, index: i }) => (
          <View style={{ width, height: pageHeight }}>
            <PaperPage page={item} pageNo={i + 1} couple={data.couple} photos={data.photos} />
          </View>
        )}
      />
      ) : null}
      </View>

      <View style={styles.footer}>
        <View style={styles.progressRow}>
          <Text style={text('regular', 11, 15.4, colors.gray)}>{fmt.monthDayW(pages[0].date).replace(/ .$/, '')}</Text>
          <View style={styles.track}>
            <View style={[styles.trackFill, { width: `${progress * 100}%` }]} />
            <View style={[styles.handle, { left: `${progress * 100}%` }]} />
          </View>
          <Text style={text('regular', 11, 15.4, colors.gray)}>{fmt.monthDayW(pages[pages.length - 1].date).replace(/ .$/, '')}</Text>
        </View>
        <View style={styles.navRow}>
          <PageButton icon="triLeft" label="이전 장" onPress={() => go(-1)} />
          <View style={styles.sep} />
          <PageButton icon="triRight" label="다음 장" onPress={() => go(1)} />
          <View style={{ flex: 1 }} />
          <Text style={text('batang', 13, 18.2)}>
            {index + 1} / {pages.length}
          </Text>
        </View>
      </View>

      {/* 볼륨키 안내 칩 (볼륨키 연동 전까지는 탭으로 넘김) */}
      <VolumeHint top={200} icon="caretUpWhite" label="이전 장" onPress={() => go(-1)} />
      <VolumeHint top={268} icon="caretDownWhite" label="다음 장" onPress={() => go(1)} />
    </SafeAreaView>
  );
}

function PaperPage({ page, pageNo, couple, photos }: { page: Page; pageNo: number; couple: Couple; photos: Photo[] }) {
  const d = parse(page.date);
  const dayNo = dayCount(couple.startDate, page.date);
  return (
    <View style={styles.pageWrap}>
      <View style={[styles.sheet, styles.back3, shadows.paper]} />
      <View style={[styles.sheet, styles.back2, shadows.paper]} />
      <View style={[styles.sheet, styles.back1, shadows.paper]} />
      <View style={[styles.sheet, styles.paper, shadows.paper]}>
        <View style={styles.binding} />
        <ScrollView contentContainerStyle={styles.article} showsVerticalScrollIndicator={false}>
          <View style={styles.dateBlock}>
            <Text style={text('batangBold', 26, 36.4)}>
              {d.getMonth() + 1}월 {d.getDate()}일
            </Text>
            <Text style={[text('regular', 12, 16.8, colors.gray), { paddingTop: 2 }]}>
              {weekday(page.date)}요일
              {dayNo === undefined ? null : ` · ${dayNo}일째`}
            </Text>
          </View>
          {page.entries.map((e, i) => {
            const author = couple.members.find((m) => m.id === e.authorId)!;
            const photo = photos.find((p) => p.id === e.photoIds[0]);
            return (
              <View key={e.id}>
                {i > 0 ? <View style={styles.entryDivider} /> : null}
                <View style={{ paddingTop: 16 }}>
                  <View style={styles.entryHead}>
                    <Avatar memberId={author.id} initial={author.initial} size={20} />
                    <Text style={text('bold', 13, 18.2, colors.text2)}>{author.name}</Text>
                    <Text style={text('regular', 12, 16.8, colors.gray)}>{fmt.time(e.createdAt)}</Text>
                  </View>
                  {photo ? (
                    <View style={styles.entryPhoto}>
                      <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" />
                    </View>
                  ) : null}
                  <Text style={[text('batang', 15.5, 28.675), { paddingTop: photo ? 12 : 10 }]}>{e.body}</Text>
                </View>
              </View>
            );
          })}
        </ScrollView>
        <Text style={[text('batang', 12, 16.8, colors.gray, { textAlign: 'center' }), styles.pageNo]}>— {pageNo} —</Text>
        <View style={styles.dogEar} />
      </View>
    </View>
  );
}

function PageButton({ icon, label, onPress }: { icon: 'triLeft' | 'triRight'; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.pageButton}>
      <View style={styles.pageButtonBox}>
        <Icon name={icon} size={10} />
      </View>
      <Text style={text('regular', 12, 16.8, colors.text2)}>{label}</Text>
    </Pressable>
  );
}

function VolumeHint({ top, icon, label, onPress }: { top: number; icon: 'caretUpWhite' | 'caretDownWhite'; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`볼륨키 ${label}`} onPress={onPress} style={[styles.hint, { top }]}>
      <Icon name={icon} size={10} />
      <Text style={text('bold', 11.5, 16.1, colors.white)}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { height: 49, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 6, paddingBottom: 8, paddingLeft: 8, paddingRight: 14 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, padding: 6 },
  aa: { paddingVertical: 6, paddingHorizontal: 8 },
  pageWrap: { flex: 1, paddingTop: 4, paddingRight: 22, paddingBottom: 10, paddingLeft: 20 },
  sheet: { position: 'absolute', left: 20, right: 22, top: 4, bottom: 10, borderRadius: 2 },
  back3: { backgroundColor: colors.notebook.pageBack2, transform: [{ translateX: 9 }, { translateY: 14 }], bottom: 36 },
  back2: { backgroundColor: colors.notebook.pageBack, transform: [{ translateX: 6 }, { translateY: 10 }], bottom: 28 },
  back1: { backgroundColor: colors.notebook.pageBack, transform: [{ translateX: 3 }, { translateY: 6 }], bottom: 20 },
  paper: { backgroundColor: colors.notebook.page, overflow: 'hidden' },
  binding: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 14,
    experimental_backgroundImage: 'linear-gradient(90deg, rgba(40,36,30,0.10), rgba(40,36,30,0))',
  } as object,
  article: { paddingTop: 26, paddingRight: 24, paddingBottom: 40, paddingLeft: 30 },
  dateBlock: { paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: colors.notebook.rule },
  entryHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  entryPhoto: { marginTop: 10, width: '100%', aspectRatio: 294 / 170, borderRadius: 6, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  entryDivider: { marginTop: 18, height: 1, backgroundColor: colors.notebook.divider },
  pageNo: { position: 'absolute', left: 0, right: 0, bottom: 14 },
  dogEar: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 34,
    height: 34,
    experimental_backgroundImage: `linear-gradient(135deg, ${colors.notebook.page} 50%, #e9e2d2 50%)`,
  } as object,
  footer: { height: 56, gap: 10, paddingTop: 4, paddingHorizontal: 20, paddingBottom: 6 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.notebook.track, justifyContent: 'center' },
  trackFill: { height: 3, borderRadius: 2, backgroundColor: colors.ink },
  handle: { position: 'absolute', width: 12, height: 12, marginLeft: -6, borderRadius: 6, backgroundColor: colors.white, boxShadow: '0px 1px 3px rgba(0,0,0,0.25)' },
  navRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  pageButton: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  pageButtonBox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1, borderColor: colors.notebook.buttonBorder, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  sep: { width: 1, height: 12, marginHorizontal: 6, backgroundColor: '#d2cfc7' },
  hint: {
    position: 'absolute',
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingLeft: 8,
    paddingRight: 10,
    backgroundColor: 'rgba(25,26,24,0.86)',
    borderTopRightRadius: 15,
    borderBottomRightRadius: 15,
  },
});
