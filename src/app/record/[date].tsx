import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar, Icon, IconButton } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { Couple, DiaryEntry, Photo } from '@/data/types';
import { dayCount, fmt, today } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

/** 기록 · 상세 (70:2) */
export default function RecordDetailScreen() {
  const { date = today() } = useLocalSearchParams<{ date: string }>();
  const repos = useRepositories();
  const { data, setData } = useQuery(
    async (r) => {
      const [couple, entries, photos] = await Promise.all([r.couple.getCouple(), r.diary.listEntriesByDate(date), r.photos.listPhotos()]);
      return { couple, entries, photos };
    },
    [date],
  );

  if (!data) return <SafeAreaView style={styles.screen} />;
  const { couple, entries, photos } = data;

  const toggleHeart = async (entry: DiaryEntry) => {
    const updated = await repos.diary.toggleHeart(entry.id, couple.meId);
    setData({ ...data, entries: entries.map((e) => (e.id === updated.id ? updated : e)) });
  };

  const dayNo = dayCount(couple.startDate, date);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.side}>
          <IconButton icon="chevronLeft" label="뒤로" onPress={() => router.back()} />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="일기장으로 보기" onPress={() => router.push({ pathname: '/diary-book', params: { date } })}>
          <Text style={text('bold', 16.5, 19.8, colors.ink, { textAlign: 'center' })}>{fmt.longDay(date)}</Text>
          {dayNo === undefined ? null : <Text style={text('regular', 12, 14.4, colors.gray, { textAlign: 'center' })}>{dayNo}일째</Text>}
        </Pressable>
        <View style={styles.side} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        {entries.map((e, i) => (
          <Article
            key={e.id}
            entry={e}
            couple={couple}
            photo={photos.find((p) => p.id === e.photoIds[0])}
            first={i === 0}
            onToggleHeart={() => toggleHeart(e)}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function Article({ entry, couple, photo, first, onToggleHeart }: { entry: DiaryEntry; couple: Couple; photo?: Photo; first: boolean; onToggleHeart: () => void }) {
  const author = couple.members.find((m) => m.id === entry.authorId)!;
  // 연결 전에는 상대가 없다
  const partner = couple.members.find((m) => m.id !== couple.meId);
  const mine = entry.authorId === couple.meId;
  const iHearted = entry.heartedBy.includes(couple.meId);
  const partnerHearted = mine && partner !== undefined && entry.heartedBy.includes(partner.id);

  return (
    <View style={[styles.article, !first && styles.articleDivider]}>
      <View style={styles.authorRow}>
        <Avatar memberId={author.id} initial={author.initial} size={26} />
        <Text style={text('bold', 15, 21)}>{author.name}</Text>
        <Text style={[text('regular', 12.5, 12.5, colors.gray), { paddingTop: 2, alignSelf: 'flex-start' }]}>{fmt.time(entry.createdAt)}</Text>
        <View style={{ flex: 1 }} />
        {mine ? <IconButton icon="more" size={20} box={36} label="기록 관리" onPress={() => {}} /> : null}
      </View>
      {photo ? (
        <Pressable accessibilityRole="button" accessibilityLabel="사진 크게 보기" style={styles.photo}>
          <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" />
        </Pressable>
      ) : null}
      {entry.body ? <Text style={[text('batang', 17, 31.5), styles.body, !photo && { paddingTop: 0 }]}>{entry.body}</Text> : null}
      <View style={styles.reactions}>
        {mine ? (
          partnerHearted ? (
            <View style={styles.heartChip}>
              <Icon name="heartFilled" size={16} />
              <Text style={text('regular', 13, 18.2, colors.red)}>{partner?.name}님의 하트</Text>
            </View>
          ) : null
        ) : (
          <Pressable accessibilityRole="button" accessibilityState={{ selected: iHearted }} onPress={onToggleHeart} style={styles.heartButton}>
            <Icon name={iHearted ? 'heartFilled' : 'heartOutline'} size={20} />
            <Text style={text('regular', 14, 19.6, iHearted ? colors.red : colors.text2)}>하트</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  side: { flex: 1, flexDirection: 'row' },
  article: { paddingTop: 18, paddingBottom: 6 },
  articleDivider: { marginTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 20, paddingRight: 12, paddingBottom: 12, minHeight: 38 },
  photo: { width: '100%', aspectRatio: 390 / 293, backgroundColor: colors.surfaceAlt },
  body: { paddingTop: 14, paddingHorizontal: 22 },
  reactions: { minHeight: 46, paddingHorizontal: 12, justifyContent: 'center' },
  heartButton: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 10, borderRadius: 12, alignSelf: 'flex-start' },
  heartChip: { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 10, paddingVertical: 12 },
});
