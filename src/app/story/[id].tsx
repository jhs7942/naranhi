import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PanelButton } from '@/components/BottomPanel';
import { useToast } from '@/components/Toast';
import { Icon, IconButton } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import { ago, dayCount, fmt, today } from '@/lib/date';
import { useTextScale } from '@/lib/useTextScale';
import { colors, text } from '@/theme/tokens';

/**
 * 기록 6 · 알림에서 연 새 이야기. 상대가 방금 남긴 글 하나만 보여 준다.
 * 알림함과 앱 안 알림에서 들어온다 (/story/글id)
 */
export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const repos = useRepositories();
  const toast = useToast();
  const [scale, nextScale] = useTextScale();
  const { data, setData } = useQuery(
    async (r) => {
      const [couple, entries, photos] = await Promise.all([r.couple.getCouple(), r.diary.listEntries(), r.photos.listPhotos()]);
      const entry = entries.find((e) => e.id === id);
      return { couple, entry, photo: photos.find((p) => p.id === entry?.photoIds[0]) };
    },
    [id],
  );
  /** 하트 요청을 누른 순서대로 하나씩 보낸다. 연달아 눌러도 마지막 상태가 남는다 */
  const heartQueue = useRef<Promise<unknown>>(Promise.resolve());

  if (!data) return <SafeAreaView style={styles.screen} />;
  const { couple, entry, photo } = data;
  const dayNo = entry ? dayCount(couple.startDate, entry.date) : undefined;
  const hearted = entry?.heartedBy.includes(couple.meId) ?? false;
  // 하트는 화면을 먼저 바꾸고 저장한다. 실패하면 되돌리고 알린다
  const flipHeart = () =>
    setData((current) => {
      if (!current?.entry) return current;
      const { heartedBy } = current.entry;
      const next = heartedBy.includes(couple.meId) ? heartedBy.filter((m) => m !== couple.meId) : [...heartedBy, couple.meId];
      return { ...current, entry: { ...current.entry, heartedBy: next } };
    });
  const toggleHeart = () => {
    if (!entry) return;
    flipHeart();
    heartQueue.current = heartQueue.current
      .then(() => repos.diary.toggleHeart(entry.id, couple.meId))
      .catch(() => {
        flipHeart();
        toast('하트를 남기지 못했어요');
      });
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        {/* 알림으로 앱을 새로 켰으면 앞 화면이 없으니 홈으로 간다 */}
        <IconButton icon="chevronLeft" size={22} label="뒤로" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Text style={text('bold', 16, 22)}>{entry?.date === today() ? '오늘의 기록' : '새 기록'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="글자 크기 바꾸기" onPress={nextScale} style={styles.aa}>
          <Text style={text('regular', 12, 17, colors.gray)}>Aa</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingTop: 16, paddingBottom: 24 }}>
        {entry ? (
          <>
            <View style={styles.head}>
              <View style={styles.newRow}>
                <View style={styles.dot} />
                <Text style={text('regular', 10, 14, colors.gray)}>새로 온 이야기</Text>
              </View>
              {dayNo === undefined ? null : <Text style={text('regular', 11, 18, colors.gray, { paddingTop: 14 })}>{dayNo}일째</Text>}
              <Text style={text('bold', 28, 39, colors.ink, { letterSpacing: -0.8, paddingTop: 10 })}>{fmt.longDay(entry.date)}</Text>
              <View style={styles.author}>
                <Text style={text('medium', 12, 17)}>{couple.members.find((m) => m.id === entry.authorId)?.name}</Text>
                <Text style={text('regular', 10, 15, colors.gray)}>{ago(entry.createdAt)}</Text>
              </View>
            </View>
            {photo ? (
              <View style={styles.photo}>
                <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" />
              </View>
            ) : null}
            <View style={styles.body}>
              <Text style={text('regular', 14 * scale, 25 * scale, colors.gray, { flex: 1 })}>{entry.body}</Text>
              {entry.authorId === couple.meId ? null : (
                <Pressable accessibilityRole="button" accessibilityLabel="하트" accessibilityState={{ selected: hearted }} hitSlop={12} onPress={toggleHeart}>
                  <Icon name={hearted ? 'heartFilled' : 'heartOutline'} size={24} />
                </Pressable>
              )}
            </View>
          </>
        ) : (
          <Text style={text('regular', 14, 23, colors.gray, { textAlign: 'center', paddingTop: 160 })}>지워진 이야기예요</Text>
        )}
      </ScrollView>
      <View style={styles.footer}>
        <PanelButton label="나도 오늘 이야기 남기기" onPress={() => router.push('/compose')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  aa: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  head: { paddingHorizontal: 24 },
  newRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: colors.gray },
  author: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 20, paddingBottom: 8 },
  photo: { width: '100%', aspectRatio: 394 / 293, backgroundColor: colors.surfaceAlt },
  body: { flexDirection: 'row', gap: 12, paddingTop: 16, paddingHorizontal: 24 },
  footer: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24 },
});
