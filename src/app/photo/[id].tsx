import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useCallback, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';

import { Waiting } from '@/components/Waiting';
import { PhotoImage } from '@/components/PhotoImage';
import { ConfirmPanel } from '@/components/ConfirmPanel';
import { EntryPhotoRemovalPanel } from '@/components/EntryPhotoRemovalPanel';
import { FourCutPhoto } from '@/components/FourCut';
import { PaperCard, Screen, Tape } from '@/components/paper';
import type { IconName } from '@/components/icons';
import { useToast } from '@/components/Toast';
import { Icon, IconButton, ScreenHeader } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { Couple, DiaryEntry, Photo } from '@/data/types';
import { isCaptionLocked } from '@/lib/caption';
import { dayCount, fmt } from '@/lib/date';
import { photoFileToShare } from '@/lib/exportRecords';
import { withParticle } from '@/lib/korean';
import { colors, text } from '@/theme/tokens';

/** 사진첩에서는 같은 날 같은 종류를, 일기에서는 그 글에 붙은 사진만 넘겨 본다. */
export default function PhotoScreen() {
  const { id, favorites, entryId, wishId } = useLocalSearchParams<{ id: string; favorites?: string; entryId?: string; wishId?: string }>();
  /** 별표만 모아 보다가 별을 꺼도 그 자리에 남도록, 처음 열 때의 사진을 기억한다 */
  const starred = useRef<Set<string>>(undefined);
  const { data, error, reload, refresh } = useQuery(async (r) => {
    const [couple, photos, entries] = await Promise.all([r.couple.getCouple(), r.photos.listPhotos(), r.diary.listEntries()]);
    if (entryId) {
      const entry = entries.find((e) => e.id === entryId);
      const attached = entry?.photoIds.flatMap((photoId) => photos.find((p) => p.id === photoId) ?? []) ?? [];
      return { couple, entries, photos: attached, entry };
    }
    if (wishId) return { couple, entries, photos: photos.filter((p) => p.wishId === wishId) };
    const first = photos.find((p) => p.id === id);
    const sameDay = first ? photos.filter((p) => p.takenOn === first.takenOn && p.kind === first.kind) : [];
    if (favorites !== '1') return { couple, entries, photos: sameDay };
    const shown = (starred.current ??= new Set(sameDay.filter((p) => p.favorite).map((p) => p.id)));
    return { couple, entries, photos: sameDay.filter((p) => shown.has(p.id)) };
  }, [id, favorites, entryId, wishId]);
  // 한 줄을 쓰고 돌아오면 새 글귀 반영
  useFocusEffect(useCallback(() => reload(), [reload]));

  if (!data) return <Screen ground="film">{error ? <><ScreenHeader title="사진" /><Waiting failed="사진을 불러오지 못했어요" onRetry={refresh} /></> : null}</Screen>;
  if (data.photos.length === 0) {
    return (
      <Screen ground="film">
        <ScreenHeader title="사진" />
        <Text style={text('regular', 14, 23, colors.gray, { textAlign: 'center', paddingTop: 160 })}>지워진 사진이에요</Text>
      </Screen>
    );
  }
  return <Viewer couple={data.couple} photos={data.photos} entries={data.entries} entry={data.entry} firstId={id} onChanged={reload} />;
}

function Viewer({ couple, photos, entries, entry, firstId, onChanged }: {
  couple: Couple;
  photos: Photo[];
  entries: DiaryEntry[];
  entry?: DiaryEntry;
  firstId: string;
  onChanged: () => void;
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
  const [saving, setSaving] = useState(false);
  const [stars, setStars] = useState<Record<string, boolean>>({});
  const starQueue = useRef<Promise<unknown>>(Promise.resolve());

  // 상대가 그사이 사진을 지우면 장수가 줄어든다
  const index = Math.min(rawIndex, photos.length - 1);
  const photo = photos[index];
  const ownEntry = entry?.authorId === couple.meId ? entry : undefined;
  const uploader = couple.members.find((m) => m.id === photo.uploadedBy);
  const captionWriter = photo.caption ? couple.members.find((m) => m.id === photo.captionBy) : undefined;
  const locked = isCaptionLocked(photo, couple.meId, couple.members);
  const partnersPhoto = uploader !== undefined && uploader.id !== couple.meId;
  // 이 사진을 올린 글의 날짜. 사진첩에서 바로 올렸으면 찍은 날의 기록
  const recordDate = (entry ?? entries.find((e) => e.photoIds.includes(photo.id)) ?? entries.find((e) => e.date === photo.takenOn))?.date;
  const dayNo = dayCount(couple.startDate, photo.takenOn);
  // 세로 사진은 잘리지 않게 화면의 56%까지 키운다
  const photoHeight = Math.min(Math.max(width * 0.75, (width * photo.height) / photo.width), Math.max(293, height * 0.56));

  const goTo = (next: number) => {
    setIndex(next);
    pager.current?.scrollTo({ x: next * width, animated: true });
  };
  // 화면을 먼저 바꾸고, 저장은 누른 순서대로 보낸다
  const favorite = stars[photo.id] ?? photo.favorite;
  const star = () => {
    const next = !favorite;
    setStars((current) => ({ ...current, [photo.id]: next }));
    starQueue.current = starQueue.current
      .then(() => repos.photos.setFavorite(photo.id, next))
      .catch(() => {
        setStars(({ [photo.id]: _failed, ...rest }) => rest);
        onChanged();
        toast('바꾸지 못했어요. 다시 시도해 주세요.');
      });
  };
  /** 공유 창을 열어 기기에 저장하거나 보낸다 */
  const savePhoto = async () => {
    setSaving(true);
    try {
      await Sharing.shareAsync(await photoFileToShare(photo), { mimeType: 'image/jpeg', UTI: 'public.jpeg' });
    } catch {
      toast('저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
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
    <Screen ground="film">
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="뒤로" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={text('bold', 15.5, 21, colors.text, { textAlign: 'center' })}>{fmt.longDay(photo.takenOn)}</Text>
          <Text style={text('mono', 11, 16, colors.gray, { textAlign: 'center' })}>
            {[dayNo !== undefined && dayNo > 0 ? `${dayNo}일째` : '', photos.length > 1 ? `${index + 1}/${photos.length}` : ''].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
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
                  <PhotoImage photo={p} label={p.caption ?? '사진'} width={p.width * scale} height={p.height * scale} dark />
                )}
              </View>
            );
          })}
        </ScrollView>

        <PaperCard tilt={-1.6} style={styles.caption}>
          <Tape style={{ left: 74 }} />
          {photo.caption ? <Text style={text('pen', 26, 32, colors.pen)}>{photo.caption}</Text> : null}
          <Text style={text('regular', 12, 18, colors.ink)}>
            {[captionWriter ? `${withParticle(captionWriter.name, '가')} 쓴 한 줄` : '', uploader ? `${withParticle(uploader.name, '가')} 올린 사진` : '', fmt.time(photo.createdAt)].filter(Boolean).join(' · ')}
          </Text>
        </PaperCard>

        {photos.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.thumbs}>
            {photos.map((p, i) => (
              <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`${i + 1}번째 사진`} accessibilityState={{ selected: i === index }} onPress={() => goTo(i)} style={[styles.thumb, i === index ? { borderColor: colors.orange } : { opacity: 0.55 }]}>
                <Image source={p.source} style={StyleSheet.absoluteFill} contentFit="cover" />
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        <View style={{ flex: 1 }} />
        <View style={styles.actions}>
          {locked ? null : <Action icon="pencil" label={photo.caption ? '한 줄 고치기' : '한 줄 쓰기'} onPress={() => router.push({ pathname: '/photo-caption', params: { photoId: photo.id } })} />}
          <Action icon={favorite ? 'starBadge' : 'starOutline'} tint={favorite ? colors.orange : undefined} label="아끼는 사진" selected={favorite} onPress={star} />
          {recordDate ? <Action icon="book" label="기록 보기" onPress={() => router.push({ pathname: '/record/[date]', params: { date: recordDate } })} /> : null}
          {Platform.OS === 'web' ? null : <Action icon="download" label={saving ? '준비 중' : '저장'} disabled={saving} onPress={savePhoto} />}
          {locked && !ownEntry ? null : <Action icon="trashRed" tint={colors.text} label={locked ? '일기에서 빼기' : '삭제'} onPress={askToRemove} />}
        </View>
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
    </Screen>
  );
}

function Action({ icon, tint = colors.text, label, selected, disabled, onPress }: { icon: IconName; tint?: string; label: string; selected?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.action, (pressed || disabled) && { opacity: 0.6 }]}>
      <Icon name={icon} size={21} tint={tint} />
      <Text numberOfLines={1} style={text('regular', 11, 16)}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, marginBottom: 6 },
  page: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#050505' },
  caption: { marginTop: -38, marginHorizontal: 24, paddingTop: 20, paddingBottom: 18, paddingHorizontal: 24, gap: 4 },
  strip: { flexGrow: 0, marginTop: 20, backgroundColor: '#1b1a18' },
  thumbs: { flexGrow: 1, justifyContent: 'center', gap: 4, paddingVertical: 9, paddingHorizontal: 12 },
  thumb: { width: 50, height: 40, borderWidth: 1.5, borderColor: 'transparent', overflow: 'hidden' },
  actions: { flexDirection: 'row', paddingHorizontal: 12, paddingTop: 16, paddingBottom: 14 },
  action: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 6 },
});
