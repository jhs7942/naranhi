import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomPanel, PanelButton, PanelRow, PanelTextButton } from '@/components/BottomPanel';
import { useToast } from '@/components/Toast';
import { Icon, IconButton } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { Couple, DateKey, DiaryEntry, Photo } from '@/data/types';
import { dayCount, fmt, today } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

/** 기록 4 · 상세 */
export default function RecordDetailScreen() {
  const { date = today() } = useLocalSearchParams<{ date: string }>();
  const repos = useRepositories();
  const toast = useToast();
  const { data, setData, reload } = useQuery(async (r) => {
    const [couple, entries, photos] = await Promise.all([r.couple.getCouple(), r.diary.listEntries(), r.photos.listPhotos()]);
    return { couple, entries, photos };
  });
  // 글을 고치고 돌아오면 새 내용 반영
  useFocusEffect(useCallback(() => reload(), [reload]));
  /** ··· 을 누른 글과 지금 보이는 창 */
  const [managing, setManaging] = useState<{ entry: DiaryEntry; step: 'menu' | 'delete' } | undefined>(undefined);
  const [deleting, setDeleting] = useState(false);

  if (!data) return <SafeAreaView style={styles.screen} />;
  const { couple, photos } = data;
  const entries = data.entries.filter((e) => e.date === date);
  // 기록은 최신 순이다. 이전 = 더 오래된 날, 다음 = 더 최근 날
  const older = data.entries.find((e) => e.date < date)?.date;
  const newer = data.entries.findLast((e) => e.date > date)?.date;
  const dayNo = dayCount(couple.startDate, date);
  const closePanel = () => setManaging(undefined);

  const toggleHeart = async (entry: DiaryEntry) => {
    try {
      const updated = await repos.diary.toggleHeart(entry.id, couple.meId);
      setData((current) => current && { ...current, entries: current.entries.map((e) => (e.id === updated.id ? updated : e)) });
    } catch {
      toast('하트를 남기지 못했어요');
    }
  };
  const edit = () => {
    const id = managing?.entry.id;
    closePanel();
    // 창이 다 닫힌 뒤에 작성기를 연다 (아이폰에서 겹치면 열리지 않는다)
    if (id) setTimeout(() => router.push({ pathname: '/compose', params: { id } }), 350);
  };
  const remove = async () => {
    if (!managing) return;
    setDeleting(true);
    try {
      await repos.diary.deleteEntry(managing.entry.id);
      closePanel();
      // 그날의 마지막 글이었으면 보여 줄 것이 없으니 목록으로 돌아간다
      if (entries.length <= 1) router.back();
      else reload();
    } catch {
      closePanel();
      toast('지우지 못했어요. 다시 시도해 주세요.');
    } finally {
      setDeleting(false);
    }
  };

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

      {/* 다른 날로 넘어가면 맨 위부터 보이도록 key로 새로 그린다 */}
      <ScrollView key={date} contentContainerStyle={{ paddingBottom: 24 }}>
        {entries.length === 0 ? <Text style={text('regular', 14, 23, colors.gray, { textAlign: 'center', paddingVertical: 120 })}>이날은 남긴 기록이 없어요</Text> : null}
        {entries.map((e, i) => (
          <Article
            key={e.id}
            entry={e}
            couple={couple}
            photos={e.photoIds.flatMap((id) => photos.find((p) => p.id === id) ?? [])}
            first={i === 0}
            onToggleHeart={() => toggleHeart(e)}
            onManage={() => setManaging({ entry: e, step: 'menu' })}
          />
        ))}
        {older || newer ? (
          <View style={styles.nav}>
            <NavLink label="이전 기록" date={older} />
            <NavLink label="다음 기록" date={newer} right />
          </View>
        ) : null}
      </ScrollView>

      {/* 아이폰은 창을 닫으면서 다른 창을 열지 못한다. 그래서 창 하나에서 내용만 바꾼다 */}
      <BottomPanel
        visible={!!managing}
        title={managing?.step === 'delete' ? '이 기록을 지울까요?' : '내가 쓴 기록'}
        message={managing?.step === 'delete' ? (managing.entry.photoIds.length ? '지운 글은 되돌릴 수 없어요.\n함께 올린 사진은 사진첩에 남아요.' : '지운 글은 되돌릴 수 없어요.') : undefined}
        onClose={closePanel}>
        {managing?.step === 'delete' ? (
          <>
            <PanelButton label="지우기" danger disabled={deleting} onPress={remove} />
            <PanelTextButton label="그대로 두기" onPress={closePanel} />
          </>
        ) : (
          <>
            <PanelRow label="고치기" onPress={edit} />
            <PanelRow label="지우기" color={colors.danger} onPress={() => managing && setManaging({ ...managing, step: 'delete' })} />
          </>
        )}
      </BottomPanel>
    </SafeAreaView>
  );
}

/** 아래의 이전 기록 · 다음 기록. 기록이 있는 가장 가까운 날로 간다 */
function NavLink({ label, date, right }: { label: string; date?: DateKey; right?: boolean }) {
  if (!date) return <View style={{ flex: 1 }} />;
  return (
    <Pressable accessibilityRole="button" onPress={() => router.setParams({ date })} style={[styles.navLink, right && { flexDirection: 'row-reverse' }]}>
      <Icon name={right ? 'chevronRight20' : 'chevronLeft20'} size={18} tint={colors.gray} />
      <View style={right && { alignItems: 'flex-end' }}>
        <Text style={text('regular', 11.5, 16, colors.gray)}>{label}</Text>
        <Text style={text('medium', 14.5, 20, colors.text2)}>{fmt.monthDayW(date)}</Text>
      </View>
    </Pressable>
  );
}

function Article({
  entry,
  couple,
  photos,
  first,
  onToggleHeart,
  onManage,
}: {
  entry: DiaryEntry;
  couple: Couple;
  photos: Photo[];
  first: boolean;
  onToggleHeart: () => void;
  onManage: () => void;
}) {
  const author = couple.members.find((m) => m.id === entry.authorId);
  // 연결 전에는 상대가 없다
  const partner = couple.members.find((m) => m.id !== couple.meId);
  const mine = entry.authorId === couple.meId;
  const iHearted = entry.heartedBy.includes(couple.meId);
  const partnerHearted = mine && partner !== undefined && entry.heartedBy.includes(partner.id);

  return (
    <View style={[styles.article, !first && styles.articleDivider]}>
      <View style={styles.authorRow}>
        <Text style={text('bold', 15, 21)}>{author?.name}</Text>
        <Text style={text('regular', 12.5, 18, colors.gray)}>{fmt.time(entry.createdAt)}</Text>
        <View style={{ flex: 1 }} />
        {mine ? <IconButton icon="more" size={20} box={36} label="기록 관리" onPress={onManage} /> : null}
      </View>
      {photos.length > 0 ? <ArticlePhotos photos={photos} /> : null}
      {entry.body ? <Text style={[text('batang', 17, 31.5), styles.body, photos.length === 0 && { paddingTop: 0 }]}>{entry.body}</Text> : null}
      <View style={styles.reactions}>
        {mine ? (
          partnerHearted ? (
            <View style={styles.heartChip}>
              <Icon name="heartFilled" size={16} />
              <Text style={text('regular', 13, 18.2, colors.red)}>{partner.name}님의 하트</Text>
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

/** 옆으로 넘겨 보는 사진. 누르면 크게 본다 */
function ArticlePhotos({ photos }: { photos: Photo[] }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  return (
    <View>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {photos.map((p) => (
          <Pressable key={p.id} accessibilityRole="button" accessibilityLabel="사진 크게 보기" onPress={() => router.push({ pathname: '/photo/[id]', params: { id: p.id } })} style={[styles.photo, { width }]}>
            <Image source={p.source} style={StyleSheet.absoluteFill} contentFit="cover" />
          </Pressable>
        ))}
      </ScrollView>
      {photos.length > 1 ? (
        <View style={styles.photoCount}>
          <Text style={text('medium', 11, 15, colors.white)}>
            {Math.min(index + 1, photos.length)} / {photos.length}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  side: { flex: 1, flexDirection: 'row' },
  article: { paddingTop: 12, paddingBottom: 6 },
  articleDivider: { marginTop: 10, paddingTop: 18, borderTopWidth: 1, borderTopColor: colors.border },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 20, paddingRight: 12, paddingBottom: 8, minHeight: 38 },
  photoCount: { position: 'absolute', right: 12, top: 12, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.45)', pointerEvents: 'none' },
  photo: { aspectRatio: 390 / 293, backgroundColor: colors.surfaceAlt },
  body: { paddingTop: 14, paddingHorizontal: 22 },
  reactions: { minHeight: 46, paddingHorizontal: 12, justifyContent: 'center' },
  heartButton: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 10, borderRadius: 12, alignSelf: 'flex-start' },
  heartChip: { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 10, paddingVertical: 12 },
  nav: { marginTop: 16, marginHorizontal: 12, paddingTop: 8, flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border },
  navLink: { flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
});
