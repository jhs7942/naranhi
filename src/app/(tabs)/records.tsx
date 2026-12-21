import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomPanel, PanelRow } from '@/components/BottomPanel';
import { DayRow } from '@/components/EntryRow';
import { Fab, HeaderBar, Icon, IconButton, TitleTabs } from '@/components/ui';
import { Wishlist, type WishTab } from '@/components/Wishlist';
import { useQuery } from '@/data/DataProvider';
import type { DiaryEntry, Photo } from '@/data/types';
import { fmt, monthKey } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

type Tab = 'diary' | 'wish';
const TABS = [
  { key: 'diary', label: '일기' },
  { key: 'wish', label: '위시리스트' },
] as const;

/** 기록 1 · 목록 */
export default function RecordsScreen() {
  // '이룬 것 보러 가기'로 오면 위시리스트의 이룬 것 탭을 연다. at은 누를 때마다 달라서 다시 와도 알아챈다
  const { at } = useLocalSearchParams<{ at?: string }>();
  const [tab, setTab] = useState<Tab>('diary');
  const [wishTab, setWishTab] = useState<WishTab>('todo');
  const [handledAt, setHandledAt] = useState<string | undefined>(undefined);
  if (at !== handledAt) {
    setHandledAt(at);
    setTab('wish');
    setWishTab('done');
  }
  /** 찾는 말. undefined면 검색 중이 아니다 */
  const [query, setQuery] = useState<string | undefined>(undefined);
  const [monthOpen, setMonthOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const list = useRef<SectionList<DayItem, MonthSection>>(null);
  /** 아직 그리지 않은 먼 달로 갈 때 다시 시도한 횟수 */
  const retries = useRef(0);
  const target = useRef(0);

  const { data, reload, refresh } = useQuery(async (r) => {
    const [couple, entries, photos, wishes, events] = await Promise.all([
      r.couple.getCouple(),
      r.diary.listEntries(),
      r.photos.listPhotos(),
      r.wishlist.listItems(),
      r.schedule.listEvents(),
    ]);
    return { couple, entries, photos, wishes, events };
  });
  // 작성기·목표 추가에서 돌아오면 새 내용 반영
  useFocusEffect(useCallback(() => reload(), [reload]));

  const word = query?.trim().toLowerCase() ?? '';
  const sections = useMemo(() => {
    if (!data) return [];
    // 검색하면 그 말이 들어간 글만 보여 준다
    return groupByMonth(word ? data.entries.filter((e) => e.body.toLowerCase().includes(word)) : data.entries, data.photos);
  }, [data, word]);

  const pull = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };
  // itemIndex 0은 달 제목, 1은 그달의 첫 날. 웹에서는 위에 붙는 제목의 위치를 잴 수 없어 첫 날을 기준으로 간다 (제목 높이는 목록이 빼 준다)
  const scrollToMonth = (sectionIndex: number) => list.current?.scrollToLocation({ sectionIndex, itemIndex: 1, animated: false });
  const pickMonth = (sectionIndex: number) => {
    setMonthOpen(false);
    retries.current = 0;
    target.current = sectionIndex;
    scrollToMonth(sectionIndex);
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      {query === undefined ? (
        <HeaderBar>
          <TitleTabs tabs={TABS} value={tab} onChange={setTab} />
          <IconButton icon="search" label="검색" onPress={() => setQuery('')} />
        </HeaderBar>
      ) : (
        <View style={styles.search}>
          <View style={styles.searchBox}>
            <Icon name="searchSm" size={16} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={tab === 'diary' ? '기록에서 찾기' : '위시리스트에서 찾기'}
              placeholderTextColor={colors.gray}
              accessibilityLabel="찾는 말"
              autoFocus
              returnKeyType="search"
              style={[text('regular', 15), styles.searchInput]}
            />
          </View>
          <Pressable accessibilityRole="button" onPress={() => setQuery(undefined)} style={styles.cancel}>
            <Text style={text('regular', 15, 21)}>취소</Text>
          </Pressable>
        </View>
      )}

      {data && tab === 'diary' ? (
        <SectionList
          ref={list}
          sections={sections}
          keyExtractor={(item) => item.date}
          stickySectionHeadersEnabled
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshing={refreshing}
          onRefresh={pull}
          contentContainerStyle={{ paddingBottom: 88 }}
          ItemSeparatorComponent={Separator}
          ListEmptyComponent={
            <Text style={text('regular', 14, 23, colors.gray, { textAlign: 'center', paddingTop: 120 })}>
              {word ? '찾는 기록이 없어요' : '아직 남긴 기록이 없어요\n오늘 이야기부터 남겨볼까요?'}
            </Text>
          }
          onScrollToIndexFailed={(info) => {
            // 멀리 있는 달은 높이를 아직 몰라 바로 갈 수 없다. 짐작한 곳까지 간 뒤 다시 찾는다
            if (retries.current >= 10) return;
            retries.current += 1;
            list.current?.getScrollResponder()?.scrollTo({ y: info.averageItemLength * info.index, animated: false });
            setTimeout(() => scrollToMonth(target.current), 80);
          }}
          renderSectionHeader={({ section }) => (
            <Pressable accessibilityRole="button" accessibilityLabel={`${section.title} · 다른 달로 이동`} onPress={() => setMonthOpen(true)} style={styles.monthHeader}>
              <Text style={text('bold', 13, 18.2, colors.gray)}>{section.title}</Text>
              <Icon name="chevronDownSm" size={13} />
            </Pressable>
          )}
          renderItem={({ item }) => (
            <DayRow
              date={item.date}
              entries={item.entries}
              photos={item.photos}
              couple={data.couple}
              onPress={() => router.push({ pathname: '/record/[date]', params: { date: item.date } })}
            />
          )}
        />
      ) : null}

      {data && tab === 'wish' ? <Wishlist wishes={data.wishes} events={data.events} photos={data.photos} query={word} tab={wishTab} onChangeTab={setWishTab} onChanged={reload} /> : null}

      {tab === 'diary' && query === undefined ? <Fab icon="penWhite" label="기록 쓰기" onPress={() => router.push('/compose')} /> : null}

      <BottomPanel visible={monthOpen} title="어느 달을 볼까요?" onClose={() => setMonthOpen(false)}>
        {sections.map((s, i) => (
          <PanelRow key={s.key} label={s.title} note={`${s.data.length}일`} onPress={() => pickMonth(i)} />
        ))}
      </BottomPanel>
    </SafeAreaView>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

interface DayItem {
  date: string;
  entries: DiaryEntry[];
  photos: Photo[];
}
interface MonthSection {
  key: string;
  title: string;
  data: DayItem[];
}

function groupByMonth(entries: DiaryEntry[], photos: Photo[]): MonthSection[] {
  const photoById = new Map(photos.map((p) => [p.id, p]));
  const byDate = new Map<string, DiaryEntry[]>();
  for (const e of entries) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);

  const sections: MonthSection[] = [];
  for (const [date, list] of byDate) {
    const item: DayItem = {
      date,
      entries: list,
      photos: list.flatMap((e) => e.photoIds.map((id) => photoById.get(id)).filter((p): p is Photo => !!p)),
    };
    const key = monthKey(date);
    const last = sections[sections.length - 1];
    if (last?.key === key) last.data.push(item);
    else sections.push({ key, title: fmt.yearMonth(date), data: [item] });
  }
  return sections;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  monthHeader: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 20, backgroundColor: colors.white },
  separator: { height: 1, backgroundColor: colors.border },
  search: { minHeight: 58, flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8 },
  searchBox: { flex: 1, height: 42, borderRadius: 12, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  searchInput: { flex: 1, height: 42, padding: 0, outlineStyle: 'none' } as object,
  cancel: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
});
