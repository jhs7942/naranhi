import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { Waiting } from '@/components/Waiting';
import { PhotoImage } from '@/components/PhotoImage';
import { BottomPanel, PanelButton, PanelTextButton } from '@/components/BottomPanel';
import { PaperAuthor, PaperDate } from '@/components/DayPaper';
import { EntryPhotoRemovalPanel } from '@/components/EntryPhotoRemovalPanel';
import { PaperCard, Screen } from '@/components/paper';
import { useToast } from '@/components/Toast';
import { Icon, IconButton, ScreenHeader } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { Couple, DateKey, DiaryEntry, Photo } from '@/data/types';
import { dayCount, fmt, today } from '@/lib/date';
import { toggleHeartedBy } from '@/lib/heart';
import { useHeartToggle } from '@/lib/useHeartToggle';
import { colors, text } from '@/theme/tokens';

/** 기록 상세. 글마다 종이 한 장 */
export default function RecordDetailScreen() {
  const { date = today() } = useLocalSearchParams<{ date: string }>();
  const repos = useRepositories();
  const toast = useToast();
  const { data, error, setData, reload, refresh } = useQuery(async (r) => {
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
  const toggleHeart = useHeartToggle(reload);

  if (!data) return <Screen ground="violet">{error ? <><ScreenHeader title="기록" /><Waiting failed="기록을 불러오지 못했어요" onRetry={refresh} /></> : null}</Screen>;
  const { couple, photos } = data;
  const entries = data.entries.filter((e) => e.date === date);
  // 기록은 최신 순이다. 이전 = 더 오래된 날, 다음 = 더 최근 날
  const older = data.entries.find((e) => e.date < date)?.date;
  const newer = data.entries.findLast((e) => e.date > date)?.date;
  const dayNo = dayCount(couple.startDate, date);
  const closePanel = () => setDeletingEntry(undefined);

  const flipHeart = (entryId: string) =>
    setData(
      (current) =>
        current && {
          ...current,
          entries: current.entries.map((e) =>
            e.id !== entryId ? e : { ...e, heartedBy: toggleHeartedBy(e.heartedBy, couple.meId) },
          ),
        },
    );
  const finishEdit = () => {
    setEditingId(undefined);
    reload();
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
    <Screen ground="violet">
      <View style={styles.header}>
        <View style={styles.side}>
          <IconButton icon="chevronLeft" label="뒤로" onPress={() => router.back()} />
        </View>
        <View>
          <Text style={text('bold', 15.5, 21, colors.text, { textAlign: 'center' })}>{fmt.longDay(date)}</Text>
          {dayNo === undefined ? null : <Text style={text('regular', 12, 17, colors.gray, { textAlign: 'center' })}>{dayNo}일째</Text>}
        </View>
        <View style={[styles.side, { justifyContent: 'flex-end' }]}>
          <IconButton icon="book" label="일기장으로 보기" onPress={() => router.push({ pathname: '/diary-book', params: { date } })} />
        </View>
      </View>

      {/* 다른 날로 넘어가면 맨 위부터 보이도록 key로 새로 그린다 */}
      <ScrollView key={date} contentContainerStyle={{ paddingTop: 10, paddingBottom: 24 }}>
        {entries.length === 0 ? <Text style={text('regular', 14, 23, colors.gray, { textAlign: 'center', paddingVertical: 120 })}>이날은 남긴 기록이 없어요</Text> : null}
        {entries.map((e, i) => {
          const entryPhotos = e.photoIds.flatMap((id) => photos.find((p) => p.id === id) ?? []);
          return editingId === e.id ? (
            <EditArticle
              key={e.id}
              entry={e}
              couple={couple}
              photos={entryPhotos}
              first={i === 0}
              onCancel={() => setEditingId(undefined)}
              onSaved={finishEdit}
              onDelete={() => setDeletingEntry(e)}
            />
          ) : (
            <Article
              key={e.id}
              entry={e}
              couple={couple}
              photos={entryPhotos}
              first={i === 0}
              onToggleHeart={() => toggleHeart(e.id, couple.meId, () => flipHeart(e.id))}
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
        <PanelButton label="지우기" danger busy={deleting} onPress={remove} />
        <PanelTextButton label="그대로 두기" onPress={closePanel} />
      </BottomPanel>
    </Screen>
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
    <PaperCard tilt={first ? 0.4 : -0.4} style={styles.article}>
      <View style={styles.authorRow}>
        <View style={{ flex: 1 }}>
          {first ? <PaperDate date={entry.date} /> : null}
          <PaperAuthor entry={entry} name={author?.name} note={fmt.time(entry.createdAt)} />
        </View>
        {mine ? (
          <Pressable accessibilityRole="button" accessibilityLabel="기록 편집" onPress={onEdit} style={styles.edit}>
            <Icon name="pencil" size={19} tint={colors.inkSoft} />
          </Pressable>
        ) : null}
      </View>
      {photos.length > 0 ? <ArticlePhotos photos={photos} entryId={entry.id} /> : null}
      {entry.body ? <Text style={[text('batang', 17, 31.5, colors.ink), styles.body]}>{entry.body}</Text> : null}
      <View style={styles.reactions}>
        {mine ? (
          partnerHearted ? (
            <View style={styles.heartChip}>
              <Icon name="heartFilled" size={16} />
              <Text style={text('regular', 13, 18.2, colors.inkSoft)}>{partner.name}님의 하트</Text>
            </View>
          ) : null
        ) : (
          <Pressable accessibilityRole="button" accessibilityState={{ selected: iHearted }} onPress={onToggleHeart} style={styles.heartButton}>
            <Icon name={iHearted ? 'heartFilled' : 'heartOutline'} size={20} tint={iHearted ? undefined : colors.inkSoft} />
            <Text style={text('regular', 14, 19.6, colors.inkSoft)}>하트</Text>
          </Pressable>
        )}
      </View>
    </PaperCard>
  );
}

/**
 * 내 글 편집 모드. 글을 고치고, 붙은 사진을 빼고, 기록을 지울 수 있다.
 * 저장할 때 뺀 사진을 사진첩에 남길지 고른다.
 */
function EditArticle({
  entry,
  couple,
  photos,
  first,
  onCancel,
  onSaved,
  onDelete,
}: {
  entry: DiaryEntry;
  couple: Couple;
  photos: Photo[];
  first: boolean;
  onCancel: () => void;
  onSaved: () => void;
  onDelete: () => void;
}) {
  const repos = useRepositories();
  const toast = useToast();
  const [body, setBody] = useState(entry.body);
  const [confirming, setConfirming] = useState(false);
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
    if (removed.length) {
      setConfirming(true);
      return;
    }
    setSaving(true);
    try {
      await repos.diary.updateEntry(entry.id, trimmed);
      onSaved();
    } catch {
      setSaving(false);
      toast('저장하지 못했어요. 다시 시도해 주세요.');
    }
  };

  return (
    <PaperCard style={styles.article}>
      <View style={styles.authorRow}>
        <Text style={text('bold', 15, 21, colors.ink)}>기록 편집</Text>
        <View style={{ flex: 1 }} />
        <Pressable accessibilityRole="button" disabled={saving} onPress={onCancel} hitSlop={8} style={styles.editAction}>
          <Text style={text('regular', 14, 20, colors.inkSoft)}>취소</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !changed || empty || saving }} disabled={!changed || empty || saving} onPress={save} hitSlop={8} style={styles.editAction}>
          <Text style={text('bold', 14, 20, changed && !empty && !saving ? colors.pen : 'rgba(29,28,34,0.4)')}>저장</Text>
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
        <Text style={text('regular', 12, 18, colors.inkSoft, { paddingHorizontal: 20, paddingTop: 8 })}>저장할 때 사진첩에 남길지 선택할 수 있어요.</Text>
      ) : null}

      <TextInput
        value={body}
        onChangeText={setBody}
        multiline
        autoFocus
        placeholder="이날은 어땠어요?"
        placeholderTextColor="rgba(29,28,34,0.42)"
        selectionColor={colors.pen}
        accessibilityLabel="이야기 고치기"
        textAlignVertical="top"
        style={[text('batang', 17, 31.5, colors.ink), styles.body, styles.editInput]}
      />
      {empty ? <Text style={text('regular', 12, 18, colors.danger, { paddingHorizontal: 20 })}>글이나 사진이 하나는 있어야 해요. 모두 지우려면 아래 &apos;기록 지우기&apos;를 눌러 주세요.</Text> : null}

      <Pressable accessibilityRole="button" disabled={saving} onPress={onDelete} style={styles.deleteRow}>
        <Icon name="trashRed" size={16} tint={colors.danger} />
        <Text style={text('medium', 14, 20, colors.danger)}>기록 지우기</Text>
      </Pressable>
      {confirming ? (
        <EntryPhotoRemovalPanel
          entry={entry}
          couple={couple}
          body={trimmed}
          photos={photos.filter((p) => removed.includes(p.id))}
          onClose={() => setConfirming(false)}
          onSaved={onSaved}
        />
      ) : null}
    </PaperCard>
  );
}

const PAGE_SIDE = 14;
const PHOTO_INSET = 16;

/** 옆으로 넘겨 보는 사진. 누르면 크게 본다 */
function ArticlePhotos({ photos, entryId }: { photos: Photo[]; entryId: string }) {
  const window = useWindowDimensions();
  const width = window.width - PAGE_SIDE * 2 - PHOTO_INSET * 2;
  const [index, setIndex] = useState(0);
  return (
    <View style={{ marginHorizontal: PHOTO_INSET }}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {photos.map((p) => (
          <Pressable key={p.id} accessibilityRole="button" accessibilityLabel="사진 크게 보기" onPress={() => router.push({ pathname: '/photo/[id]', params: { id: p.id, entryId } })} style={[styles.photo, { width }]}>
            <PhotoImage photo={p} />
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
  header: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  side: { flex: 1, flexDirection: 'row' },
  article: { marginHorizontal: PAGE_SIDE, marginBottom: 18, paddingTop: 18, paddingBottom: 8 },
  authorRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingLeft: 20, paddingRight: 10, paddingBottom: 12, minHeight: 38 },
  edit: { position: 'absolute', right: 8, top: -8, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  photoCount: { position: 'absolute', right: 12, top: 12, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.45)', pointerEvents: 'none' },
  photo: { aspectRatio: 390 / 293, backgroundColor: colors.surfaceAlt },
  body: { paddingTop: 12, paddingHorizontal: 20 },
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
