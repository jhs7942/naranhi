import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DayRow } from '@/components/EntryRow';
import { Fab, HeaderBar, Icon, IconButton, TitleTabs } from '@/components/ui';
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
    const [couple, entries, photos, wishes] = await Promise.all([
      r.couple.getCouple(),
      r.diary.listEntries(),
      r.photos.listPhotos(),
      r.wishlist.listItems(),
    ]);
    return { couple, entries, photos, wishes };
  });
  // 작성기에서 돌아오면 새 글 반영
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

      {data && tab === 'wish' ? (
        // 위시리스트는 피그마에 상세 디자인이 없어 기본 목록으로만 둔다
        <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
          {data.wishes.map((w) => (
            <View key={w.id} style={styles.wishRow}>
              <View style={[styles.check, w.done && { backgroundColor: colors.ink, borderColor: colors.ink }]} />
              <Text style={text('regular', 15, 21, w.done ? colors.gray : colors.ink, w.done ? { textDecorationLine: 'line-through' } : undefined)}>{w.title}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <Fab icon="penWhite" label="기록 쓰기" onPress={() => router.push('/compose')} />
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
  wishRow: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 48, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  check: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: colors.dashed },
});
