import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmPanel } from '@/components/ConfirmPanel';
import { EntryPhotoRemovalPanel } from '@/components/EntryPhotoRemovalPanel';
import { FourCutPhoto } from '@/components/FourCut';
import { useToast } from '@/components/Toast';
import { ScreenHeader } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { Couple, DiaryEntry, Photo } from '@/data/types';
import { fmt } from '@/lib/date';
import { withParticle } from '@/lib/korean';
import { colors, text } from '@/theme/tokens';

/** 사진첩에서는 같은 날 같은 종류를, 일기에서는 그 글에 붙은 사진만 넘겨 본다. */
export default function PhotoScreen() {
  const { id, favorites, entryId, wishId } = useLocalSearchParams<{ id: string; favorites?: string; entryId?: string; wishId?: string }>();
  const { data, reload } = useQuery(async (r) => {
    const [couple, photos, entries] = await Promise.all([r.couple.getCouple(), r.photos.listPhotos(), r.diary.listEntries()]);
    if (entryId) {
      const entry = entries.find((e) => e.id === entryId);
      const attached = entry?.photoIds.flatMap((photoId) => photos.find((p) => p.id === photoId) ?? []) ?? [];
      return { couple, entries, photos: attached, entry };
    }
    if (wishId) return { couple, entries, photos: photos.filter((p) => p.wishId === wishId) };
    const first = photos.find((p) => p.id === id);
    const sameDay = first ? photos.filter((p) => p.takenOn === first.takenOn && p.kind === first.kind) : [];
    return { couple, entries, photos: favorites === '1' ? sameDay.filter((p) => p.favorite) : sameDay };
  }, [id, favorites, entryId, wishId]);
  // 한 줄을 쓰고 돌아오면 새 글귀 반영
  useFocusEffect(useCallback(() => reload(), [reload]));

  if (!data) return <SafeAreaView style={styles.screen} />;
  if (data.photos.length === 0) {
    return (
      <SafeAreaView style={styles.screen}>
        <ScreenHeader title="사진" />
        <Text style={text('regular', 14, 23, colors.gray, { textAlign: 'center', paddingTop: 160 })}>지워진 사진이에요</Text>
      </SafeAreaView>
    );
  }
  return <Viewer couple={data.couple} photos={data.photos} entries={data.entries} entry={data.entry} firstId={id} />;
}

function Viewer({ couple, photos, entries, entry, firstId }: {
  couple: Couple;
  photos: Photo[];
  entries: DiaryEntry[];
  entry?: DiaryEntry;
  firstId: string;
}) {
  const repos = useRepositories();
  const toast = useToast();
  const { width, height } = useWindowDimensions();
  const pager = useRef<ScrollViewInstance>(null);
  const [firstIndex] = useState(() => Math.max(0, photos.findIndex((p) => p.id === firstId)));
  const [rawIndex, setIndex] = useState(firstIndex);
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState<{ entry: DiaryEntry; photo: Photo }>();
  const [deleting, setDeleting] = useState(false);

  // 상대가 그사이 사진을 지우면 장수가 줄어든다
  const index = Math.min(rawIndex, photos.length - 1);
  const photo = photos[index];
  const ownEntry = entry?.authorId === couple.meId ? entry : undefined;
  const uploader = couple.members.find((m) => m.id === photo.uploadedBy);
  const captionWriter = photo.caption ? couple.members.find((m) => m.id === photo.captionBy) : undefined;
  // 글귀는 쓴 사람만 고치고, 그 사진도 그 사람만 지운다. 커플을 떠난 사람의 글귀는 막지 않는다
  const locked = captionWriter !== undefined && captionWriter.id !== couple.meId;
  const partnersPhoto = uploader !== undefined && uploader.id !== couple.meId;
  // 이 사진을 올린 글의 날짜. 사진첩에서 바로 올렸으면 찍은 날의 기록
  const recordDate = (entry ?? entries.find((e) => e.photoIds.includes(photo.id)) ?? entries.find((e) => e.date === photo.takenOn))?.date;
  // 기본은 피그마의 4:3. 세로 사진은 잘리지 않게 화면 절반까지 키운다
  const photoHeight = Math.min(Math.max(width * (293 / 390), (width * photo.height) / photo.width), Math.max(293, height * 0.5));

  const goTo = (next: number) => {
    setIndex(next);
    pager.current?.scrollTo({ x: next * width, animated: true });
  };
  const askToRemove = () => {
    if (!ownEntry) {
      setConfirming(true);
    } else if (!ownEntry.body.trim() && photos.length === 1) {
      toast('사진만 있는 일기예요. 기록 편집에서 글을 쓰거나 기록을 지워 주세요.');
    } else {
      setRemoving({ entry: ownEntry, photo });
    }
  };
  const remove = async () => {
    setDeleting(true);
    try {
      await repos.photos.deletePhoto(photo.id);
      setConfirming(false);
      router.back();
    } catch {
      setConfirming(false);
      toast('지우지 못했어요. 다시 시도해 주세요.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title={fmt.monthDay(photo.takenOn)} />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={styles.info}>
          {uploader ? <Text style={text('medium', 12, 17)}>{uploader.name}</Text> : null}
          <Text style={text('regular', 10, 14, colors.gray, { flex: 1 })}>{fmt.time(photo.createdAt)}</Text>
          {photos.length > 1 ? (
            <Text style={text('regular', 11, 15, colors.gray)}>
              {index + 1} / {photos.length}
            </Text>
          ) : null}
        </View>

        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          // 처음 그릴 때 누른 사진으로 옮긴다
          onLayout={() => pager.current?.scrollTo({ x: index * width, animated: false })}
          onMomentumScrollEnd={(e) => setIndex(Math.min(photos.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width))))}
          style={{ flexGrow: 0, height: photoHeight }}>
          {photos.map((p) => {
            // 정해진 자리 안에 사진 전체가 들어가는 크기
            const scale = Math.min(width / p.width, photoHeight / p.height);
            return (
              <View key={p.id} style={[styles.page, { width, height: photoHeight }]}>
                {p.kind === 'fourcut' ? (
                  <FourCutPhoto photo={p} all={photos} width={p.width * scale} height={p.height * scale} />
                ) : (
                  <Image source={p.source} accessibilityLabel={p.caption ?? '사진'} style={{ width: p.width * scale, height: p.height * scale }} contentFit="cover" />
                )}
              </View>
            );
          })}
        </ScrollView>

        {photo.caption ? (
          <View style={styles.caption}>
            <Text style={text('medium', 16, 26, colors.ink, { textAlign: 'center' })}>{photo.caption}</Text>
            {locked ? <Text style={text('regular', 12, 18, colors.gray, { textAlign: 'center', paddingTop: 4 })}>{withParticle(captionWriter.name, '가')} 남긴 한 줄</Text> : null}
          </View>
        ) : null}

        {photos.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.thumbs}>
            {photos.map((p, i) => (
              <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`${i + 1}번째 사진`} accessibilityState={{ selected: i === index }} onPress={() => goTo(i)} style={[styles.thumb, i !== index && { opacity: 0.5 }]}>
                <Image source={p.source} style={StyleSheet.absoluteFill} contentFit="cover" />
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        <View style={{ flex: 1 }} />
        {recordDate ? (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/record/[date]', params: { date: recordDate } })} style={styles.record}>
            <Text style={text('medium', 12, 17, colors.gray)}>{fmt.monthDay(recordDate)} 기록 보기</Text>
          </Pressable>
        ) : null}
        {locked && !ownEntry ? null : (
          <View style={styles.buttons}>
            <Pressable accessibilityRole="button" onPress={askToRemove} style={[styles.button, styles.delete]}>
              <Text style={text('bold', 14, 22, colors.red)}>{locked ? '일기에서 빼기' : '삭제'}</Text>
            </Pressable>
            {!locked ? (
              <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/photo-caption', params: { photoId: photo.id } })} style={[styles.button, styles.write]}>
                <Text style={text('bold', 14, 22, colors.white)}>{photo.caption ? '수정' : '한줄쓰기'}</Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </ScrollView>

      {removing ? (
        <EntryPhotoRemovalPanel
          entry={removing.entry}
          photos={[removing.photo]}
          couple={couple}
          onClose={() => setRemoving(undefined)}
          onSaved={() => router.back()}
        />
      ) : null}
      <ConfirmPanel
        visible={confirming}
        title="이 사진을 삭제할까요?"
        message={partnersPhoto ? `${withParticle(uploader.name, '에게')} 삭제 알림이 가고, 되돌릴 수 없어요.` : '둘의 사진첩에서 사라지고, 되돌릴 수 없어요.'}
        confirmLabel="삭제"
        busy={deleting}
        onConfirm={remove}
        onClose={() => setConfirming(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  info: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 24 },
  page: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  caption: { paddingTop: 16, paddingHorizontal: 24 },
  thumbs: { flexGrow: 1, justifyContent: 'center', gap: 7, paddingVertical: 16, paddingHorizontal: 24 },
  thumb: { width: 48, height: 48, borderRadius: 6, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  record: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  buttons: { flexDirection: 'row', gap: 10, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16 },
  button: { height: 54, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  delete: { width: 110, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  write: { flex: 1, backgroundColor: colors.ink },
});
