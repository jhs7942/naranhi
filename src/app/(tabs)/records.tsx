import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DayRow } from '@/components/EntryRow';
import { Fab, HeaderBar, Icon, IconButton, TitleTabs } from '@/components/ui';
import { Wishlist } from '@/components/Wishlist';
import { useQuery } from '@/data/DataProvider';
import type { DiaryEntry, Photo } from '@/data/types';
import { fmt, monthKey } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

type Tab = 'diary' | 'wish';
const TABS = [
  { key: 'diary', label: '일기' },
  { key: 'wish', label: '위시리스트' },
] as const;

export default function RecordsScreen() {
  const [tab, setTab] = useState<Tab>('diary');
  const { data, reload } = useQuery(async (r) => {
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

  const sections = useMemo(() => (data ? groupByMonth(data.entries, data.photos) : []), [data]);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <HeaderBar>
        <TitleTabs tabs={TABS} value={tab} onChange={setTab} />
        <IconButton icon="search" label="검색 · 작성자별로 보기" onPress={() => {}} />
      </HeaderBar>

      {data && tab === 'diary' ? (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.date}
          stickySectionHeadersEnabled
          contentContainerStyle={{ paddingBottom: 88 }}
          renderSectionHeader={({ section }) => (
            <Pressable accessibilityRole="button" accessibilityLabel={`${section.title} · 날짜로 이동`} style={styles.monthHeader}>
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

      {data && tab === 'wish' ? <Wishlist wishes={data.wishes} events={data.events} onChanged={reload} /> : null}

      {tab === 'diary' ? <Fab icon="penWhite" label="기록 쓰기" onPress={() => router.push('/compose')} /> : null}
    </SafeAreaView>
  );
}

interface DayItem {
  date: string;
  entries: DiaryEntry[];
  photos: Photo[];
}

function groupByMonth(entries: DiaryEntry[], photos: Photo[]) {
  const photoById = new Map(photos.map((p) => [p.id, p]));
  const byDate = new Map<string, DiaryEntry[]>();
  for (const e of entries) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);

  const sections: { title: string; key: string; data: DayItem[] }[] = [];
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
  monthHeader: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingTop: 6, paddingBottom: 4, paddingHorizontal: 20, backgroundColor: colors.white },
});
