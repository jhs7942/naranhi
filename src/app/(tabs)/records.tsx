import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';

import { PaperCard, Screen, useTabBarSpace } from '@/components/paper';
import { DayPaper, PaperDate } from '@/components/DayPaper';
import { DayRow } from '@/components/EntryRow';
import { HeaderBar, Icon, IconButton, TitleTabs } from '@/components/ui';
import { Wishlist, type WishTab } from '@/components/Wishlist';
import { Waiting } from '@/components/Waiting';
import { useQuery } from '@/data/DataProvider';
import type { DiaryEntry, Photo } from '@/data/types';
import { fmt, monthKey, today } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

type Tab = 'diary' | 'wish';
const TABS = [
  { key: 'diary', label: '일기' },
  { key: 'wish', label: '위시리스트' },
] as const;

/** 기록 · 일기(피그마 B1)와 위시리스트(E1). 가장 최근 날의 종이 아래로 지난 기록이 이어진다. 날짜를 고르지 않고 내려서만 본다 */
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
  const [refreshing, setRefreshing] = useState(false);
  const bottomSpace = useTabBarSpace();

  const { data, error, reload, refresh } = useQuery(async (r) => {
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
  /** 맨 위 종이에 보여 줄, 가장 최근에 기록한 날 */
  const day = data?.entries[0]?.date;
  const searching = query !== undefined;
  const sections = useMemo(() => {
    if (!data) return [];
    // 검색하면 그 말이 들어간 글만, 아니면 맨 위 종이에 나온 날을 뺀 나머지를 보여 준다
    return groupByMonth(searching ? data.entries.filter((e) => e.body.toLowerCase().includes(word)) : data.entries.filter((e) => e.date !== day), data.photos);
  }, [data, word, searching, day]);
  const dayEntries = data?.entries.filter((e) => e.date === day) ?? [];

  const pull = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  return (
    <Screen ground={tab === 'diary' ? 'violet' : 'brown'} edges={['top']}>
      {!searching ? (
        <HeaderBar>
          <TitleTabs tabs={TABS} value={tab} onChange={setTab} />
          <View style={styles.actions}>
            <IconButton icon="search" label="검색" onPress={() => setQuery('')} />
            {tab === 'diary' ? (
              <IconButton icon="book" label="일기장으로 보기" onPress={() => router.push({ pathname: '/diary-book', params: day ? { date: day } : {} })} />
            ) : (
              <IconButton icon="plus" label="위시 추가" onPress={() => router.push('/wish-goal')} />
            )}
          </View>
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

      {!data && error ? <Waiting failed="기록을 불러오지 못했어요" onRetry={refresh} /> : null}
      {data && tab === 'diary' ? (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.date}
          stickySectionHeadersEnabled
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshing={refreshing}
          onRefresh={pull}
          contentContainerStyle={{ paddingBottom: bottomSpace }}
          ListHeaderComponent={
            searching ? undefined : day ? (
              <DayPaper
                key={day}
                date={day}
                entries={dayEntries}
                photos={dayEntries.flatMap((e) => e.photoIds.flatMap((id) => data.photos.find((p) => p.id === id) ?? []))}
                couple={data.couple}
                onPress={() => router.push({ pathname: '/record/[date]', params: { date: day } })}
              />
            ) : (
              <EmptyToday />
            )
          }
          ItemSeparatorComponent={Separator}
          ListEmptyComponent={
            searching || !day ? (
              <Text style={text('regular', 14, 23, colors.gray, { textAlign: 'center', paddingTop: searching ? 120 : 24 })}>
                {word ? '찾는 기록이 없어요' : '남긴 기록이 여기에 차곡차곡 쌓여요'}
              </Text>
            ) : undefined
          }
          renderSectionHeader={({ section }) => (
            <View style={styles.monthHeader}>
              <Text accessibilityRole="header" style={text('bold', 13, 18.2, colors.gray)}>
                {section.title}
              </Text>
            </View>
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
    </Screen>
  );
}

/** 아직 아무 기록도 없을 때 */
function EmptyToday() {
  return (
    <View style={styles.emptyWrap}>
      <PaperCard tilt={0.8} style={styles.empty}>
        <PaperDate date={today()} />
        <Text style={text('batang', 15, 27, colors.inkSoft, { paddingVertical: 14 })}>오늘은 아직 비어 있어요.</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/compose')} hitSlop={10} style={{ alignSelf: 'flex-start' }}>
          <Text style={text('bold', 15, 22, colors.pen)}>이야기 적기</Text>
        </Pressable>
      </PaperCard>
    </View>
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
  monthHeader: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 20, backgroundColor: colors.groundViolet },
  actions: { flexDirection: 'row' },
  emptyWrap: { paddingTop: 12, paddingHorizontal: 14, paddingBottom: 30 },
  empty: { padding: 20, paddingBottom: 26 },
  separator: { height: 1, backgroundColor: colors.border },
  search: { minHeight: 58, flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8 },
  searchBox: { flex: 1, height: 42, borderRadius: 12, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  searchInput: { flex: 1, height: 42, padding: 0, outlineStyle: 'none' } as object,
  cancel: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
});
