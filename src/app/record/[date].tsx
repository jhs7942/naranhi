import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomPanel, PanelButton, PanelTextButton } from '@/components/BottomPanel';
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
  /** 편집 모드인 내 글. 연필 아이콘을 누르면 그 자리에서 고친다 */
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  /** '기록 지우기'를 눌러 지울지 묻는 중인 글 */
  const [deletingEntry, setDeletingEntry] = useState<DiaryEntry | undefined>(undefined);
  const [deleting, setDeleting] = useState(false);
  /** 하트 요청을 누른 순서대로 하나씩 보낸다. 연달아 눌러도 마지막 상태가 남는다 */
  const heartQueue = useRef<Promise<unknown>>(Promise.resolve());

  if (!data) return <SafeAreaView style={styles.screen} />;
  const { couple, photos } = data;
  const entries = data.entries.filter((e) => e.date === date);
  // 기록은 최신 순이다. 이전 = 더 오래된 날, 다음 = 더 최근 날
  const older = data.entries.find((e) => e.date < date)?.date;
  const newer = data.entries.findLast((e) => e.date > date)?.date;
  const dayNo = dayCount(couple.startDate, date);
  const closePanel = () => setDeletingEntry(undefined);

  // 하트는 화면을 먼저 바꾸고 저장한다. 실패하면 되돌리고 알린다
  const flipHeart = (entryId: string) =>
    setData(
      (current) =>
        current && {
          ...current,
          entries: current.entries.map((e) =>
            e.id !== entryId ? e : { ...e, heartedBy: e.heartedBy.includes(couple.meId) ? e.heartedBy.filter((m) => m !== couple.meId) : [...e.heartedBy, couple.meId] },
          ),
        },
    );
  const toggleHeart = (entry: DiaryEntry) => {
    flipHeart(entry.id);
    heartQueue.current = heartQueue.current
      .then(() => repos.diary.toggleHeart(entry.id, couple.meId))
      .catch(() => {
        flipHeart(entry.id);
        toast('하트를 남기지 못했어요');
      });
  };
  /** 편집 모드에서 저장. 글이 바뀌었으면 고치고, 뺀 사진은 사진첩에서도 지운다 */
  const saveEdit = async (entry: DiaryEntry, body: string, removedPhotoIds: string[]) => {
    try {
      if (body !== entry.body) await repos.diary.updateEntry(entry.id, body);
    } catch {
      toast('저장하지 못했어요. 다시 시도해 주세요.');
      return false;
    }
    // 사진은 한 장씩 지운다. 상대가 글귀를 쓴 사진처럼 못 지우는 사진이 있어도 나머지는 지운다
    const results = await Promise.allSettled(removedPhotoIds.map((id) => repos.photos.deletePhoto(id)));
    const failed = results.filter((result) => result.status === 'rejected').length;
    if (failed > 0) toast(`사진 ${failed}장은 빼지 못했어요. 상대가 글귀를 쓴 사진은 뺄 수 없어요.`);
    setEditingId(undefined);
    reload();
    return true;
  };
  const remove = async () => {
    if (!deletingEntry) return;
    setDeleting(true);
    try {
      await repos.diary.deleteEntry(deletingEntry.id);
      setEditingId(undefined);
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
        {entries.map((e, i) => {
          const entryPhotos = e.photoIds.flatMap((id) => photos.find((p) => p.id === id) ?? []);
          return editingId === e.id ? (
            <EditArticle
              key={e.id}
              entry={e}
              photos={entryPhotos}
              first={i === 0}
              onCancel={() => setEditingId(undefined)}
              onSave={(body, removed) => saveEdit(e, body, removed)}
              onDelete={() => setDeletingEntry(e)}
            />
          ) : (
            <Article
              key={e.id}
              entry={e}
              couple={couple}
              photos={entryPhotos}
              first={i === 0}
              onToggleHeart={() => toggleHeart(e)}
              // 한 번에 한 글만 고친다
              onEdit={() => setEditingId(e.id)}
            />
          );
        })}
        {older || newer ? (
          <View style={styles.nav}>
            <NavLink label="이전 기록" date={older} />
            <NavLink label="다음 기록" date={newer} right />
          </View>
        ) : null}
      </ScrollView>

      {/* 편집 모드의 '기록 지우기'를 누르면 한 번 더 묻는다 */}
      <BottomPanel
        visible={!!deletingEntry}
        title="이 기록을 지울까요?"
        message={deletingEntry?.photoIds.length ? '지운 글은 되돌릴 수 없어요.\n함께 올린 사진은 사진첩에 남아요.' : '지운 글은 되돌릴 수 없어요.'}
        onClose={closePanel}>
        <PanelButton label="지우기" danger disabled={deleting} onPress={remove} />
        <PanelTextButton label="그대로 두기" onPress={closePanel} />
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
  onEdit,
}: {
  entry: DiaryEntry;
  couple: Couple;
  photos: Photo[];
  first: boolean;
  onToggleHeart: () => void;
  onEdit: () => void;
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
        {mine ? <IconButton icon="pencil" size={18} box={36} label="기록 편집" onPress={onEdit} /> : null}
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

/**
 * 내 글 편집 모드. 글을 고치고, 붙은 사진을 빼고, 기록을 지울 수 있다.
 * 뺀 사진은 저장할 때 사진첩에서도 지워진다. 저장 전에는 되돌릴 수 있다.
 */
function EditArticle({
  entry,
  photos,
  first,
  onCancel,
  onSave,
  onDelete,
}: {
  entry: DiaryEntry;
  photos: Photo[];
  first: boolean;
  onCancel: () => void;
  onSave: (body: string, removedPhotoIds: string[]) => Promise<boolean>;
  onDelete: () => void;
}) {
  const [body, setBody] = useState(entry.body);
  const [removed, setRemoved] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const kept = photos.filter((p) => !removed.includes(p.id));
  const trimmed = body.trim();
  const changed = trimmed !== entry.body.trim() || removed.length > 0;
  // 글도 사진도 없는 기록은 남길 수 없다. 모두 비우려면 '기록 지우기'를 쓴다
  const empty = trimmed.length === 0 && kept.length === 0;

  const toggle = (id: string) => setRemoved((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  const save = async () => {
    if (!changed || empty || saving) return;
    setSaving(true);
    const done = await onSave(trimmed, removed);
    if (!done) setSaving(false);
  };

  return (
    <View style={[styles.article, !first && styles.articleDivider]}>
      <View style={styles.authorRow}>
        <Text style={text('bold', 15, 21)}>기록 편집</Text>
        <View style={{ flex: 1 }} />
        <Pressable accessibilityRole="button" disabled={saving} onPress={onCancel} hitSlop={8} style={styles.editAction}>
          <Text style={text('regular', 14, 20, colors.text2)}>취소</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !changed || empty || saving }} disabled={!changed || empty || saving} onPress={save} hitSlop={8} style={styles.editAction}>
          <Text style={text('bold', 14, 20, changed && !empty && !saving ? colors.ink : colors.gray)}>저장</Text>
        </Pressable>
      </View>

      {photos.length > 0 ? (
        <View style={styles.editPhotos}>
          {photos.map((p) => {
            const out = removed.includes(p.id);
            return (
              <View key={p.id} style={styles.editThumb}>
                <Image source={p.source} style={[StyleSheet.absoluteFill, out && { opacity: 0.25 }]} contentFit="cover" />
                {/* X를 누르면 뺄 사진으로 표시되고, 한 번 더 누르면 되돌린다 */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={out ? '사진 되돌리기' : '사진 빼기'}
                  onPress={() => toggle(p.id)}
                  hitSlop={6}
                  style={[styles.thumbButton, out && styles.thumbButtonUndo]}>
                  {out ? <Text style={text('bold', 10, 14, colors.white)}>되돌리기</Text> : <Icon name="x" size={12} tint={colors.white} />}
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : null}
      {removed.length > 0 ? (
        <Text style={text('regular', 12, 18, colors.gray, { paddingHorizontal: 22, paddingTop: 8 })}>뺀 사진은 저장하면 사진첩에서도 지워져요.</Text>
      ) : null}

      <TextInput
        value={body}
        onChangeText={setBody}
        multiline
        autoFocus
        placeholder="이날은 어땠어요?"
        placeholderTextColor={colors.gray}
        accessibilityLabel="이야기 고치기"
        textAlignVertical="top"
        style={[text('batang', 17, 31.5), styles.body, styles.editInput]}
      />
      {empty ? <Text style={text('regular', 12, 18, colors.warn, { paddingHorizontal: 22 })}>글이나 사진이 하나는 있어야 해요. 모두 지우려면 아래 &apos;기록 지우기&apos;를 눌러 주세요.</Text> : null}

      <Pressable accessibilityRole="button" disabled={saving} onPress={onDelete} style={styles.deleteRow}>
        <Icon name="trashRed" size={16} />
        <Text style={text('medium', 14, 20, colors.danger)}>기록 지우기</Text>
      </Pressable>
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
  editAction: { paddingHorizontal: 8, height: 36, justifyContent: 'center' },
  editPhotos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20 },
  editThumb: { width: 76, height: 76, borderRadius: 8, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  thumbButton: { position: 'absolute', top: 4, right: 4, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  thumbButtonUndo: { left: 4, right: 4, top: 27 },
  editInput: { minHeight: 120, marginHorizontal: 0 },
  deleteRow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 18, marginLeft: 16, paddingHorizontal: 6, height: 40 },
  nav: { marginTop: 16, marginHorizontal: 12, paddingTop: 8, flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border },
  navLink: { flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
});
