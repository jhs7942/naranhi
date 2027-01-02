import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { BottomPanel, PanelButton, PanelTextButton } from '@/components/BottomPanel';
import { BgmToggle } from '@/components/compose/BgmToggle';
import { ChristmasStrip } from '@/components/compose/ChristmasStrip';
import { useComposeBgm } from '@/components/compose/useComposeBgm';
import { PaperAuthor, PaperDate } from '@/components/DayPaper';
import { MonthCalendar } from '@/components/MonthCalendar';
import { PaperCard, Screen, Tape } from '@/components/paper';
import { useToast } from '@/components/Toast';
import { Icon, IconButton } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { Couple, DateKey, DiaryEntry } from '@/data/types';
import { track } from '@/lib/analytics';
import { isChristmasSeason } from '@/lib/bgm';
import { dayCount, fmt, today } from '@/lib/date';
import { withParticle } from '@/lib/korean';
import { pendingPhotoFile, pickDiaryPhotos, removePendingPhoto, type DiaryPhoto, type PickedPhoto } from '@/lib/photoFile';
import { colors, text } from '@/theme/tokens';

const PLACEHOLDER = 'rgba(29,28,34,0.42)';

/** 상대 글 쪽지가 종이를 밀어내는 높이 */
const PEEK_HEIGHT = 48;

/** 글 하나에 붙일 수 있는 사진 수 */
const MAX_PHOTOS = 10;

/** 기록 · 작성기 (피그마 B2). id를 주면 내가 쓴 글을 고친다. wishId를 주면 붙인 사진을 그 위시에 잇는다 */
export default function ComposeScreen() {
  const params = useLocalSearchParams<{ date?: string; id?: string; wishId?: string }>();
  const { data } = useQuery(async (r) => {
    const [couple, entries] = await Promise.all([r.couple.getCouple(), params.id ? r.diary.listEntries() : []]);
    return { couple, entry: entries.find((e) => e.id === params.id && e.authorId === couple.meId) };
  });
  // 고칠 글은 불러온 뒤에 열어야 입력창에 내용이 들어간다. 새 글은 바로 쓸 수 있다
  if (params.id && !data) return <Screen />;
  return <Editor couple={data?.couple} entry={data?.entry} initialDate={data?.entry?.date ?? params.date ?? today()} wishId={params.wishId} />;
}

function Editor({ couple, entry, initialDate, wishId }: { couple?: Couple; entry?: DiaryEntry; initialDate: DateKey; wishId?: string }) {
  const repos = useRepositories();
  const toast = useToast();
  const meId = couple?.meId;
  const [date, setDate] = useState(initialDate);
  const [body, setBody] = useState(entry?.body ?? '');
  const [photos, setPhotos] = useState<DiaryPhoto[]>([]);
  /** 이미 저장한 사진의 id. 글 저장만 실패해 다시 남길 때 사진이 두 번 올라가지 않게 한다 */
  const savedPhotos = useRef(new Map<string, string>());
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [panel, setPanel] = useState<'date' | 'leave' | undefined>(undefined);
  /** 기기 저장까지 실패했는지. 쓴 글은 그대로 두고 아래 막대에서 다시 시도한다 */
  const [failed, setFailed] = useState(false);
  const closePanel = () => setPanel(undefined);
  // 배경음악. 12월 15일~25일에는 크리스마스 곡과 아래 꾸밈이 나온다
  const bgm = useComposeBgm(today());
  const christmas = isChristmasSeason(today());

  const dayNo = dayCount(couple?.startDate, date);
  const me = couple?.members.find((m) => m.id === meId);

  const changed = body.trim() !== (entry?.body ?? '').trim() || photos.length > 0;
  // 사진만 남겨도 된다. 사진이 붙은 글은 내용을 비울 수도 있다
  const hasContent = body.trim().length > 0 || photos.length > 0 || !!entry?.photoIds.length;
  const canSave = changed && hasContent && !saving && !picking && !!meId;

  const attach = async () => {
    if (picking || saving) return;
    if (photos.length >= MAX_PHOTOS) {
      toast(`사진은 ${MAX_PHOTOS}장까지 붙일 수 있어요`);
      return;
    }
    setPicking(true);
    try {
      const added = await pickDiaryPhotos(MAX_PHOTOS - photos.length);
      setPhotos((list) => [...list, ...added]);
      for (const item of added) {
        item.ready.then((photo) => {
          if (photo) return;
          setPhotos((list) => list.filter((p) => p !== item));
          toast('준비하지 못한 사진이 있어요. 다시 선택해 주세요.');
        });
      }
    } catch {
      toast('사진을 불러오지 못했어요');
    } finally {
      setPicking(false);
    }
  };
  const discard = (item: DiaryPhoto) => {
    item.ready.then((photo) => {
      if (photo && !savedPhotos.current.has(photo.uri)) removePendingPhoto(pendingPhotoFile(photo.uri));
    }).catch(() => undefined);
  };
  /** 준비가 끝난 순서와 무관하게 붙인 순서대로 저장한다. */
  const savePhotos = async (ready: PickedPhoto[]) => {
    const fresh = ready.filter((p) => !savedPhotos.current.has(p.uri));
    if (fresh.length > 0) {
      // 일기에 붙인 사진은 찍은 날이 아니라 일기 날짜에 모은다
      const ids = await repos.photos.addPhotos(
        fresh.map(({ uri, width, height, fourCutLayout }) => ({
          uri, width, height, takenOn: date, kind: fourCutLayout ? 'fourcut' : 'photo', fourCutLayout, wishId,
        })),
      );
      fresh.forEach((p, i) => savedPhotos.current.set(p.uri, ids[i]));
    }
    return ready.flatMap((p) => savedPhotos.current.get(p.uri) ?? []);
  };

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setFailed(false);
    try {
      if (entry) await repos.diary.updateEntry(entry.id, body.trim());
      else {
        const ready = (await Promise.all(photos.map((p) => p.ready))).filter((p): p is PickedPhoto => !!p);
        if (ready.length !== photos.length) return;
        await repos.diary.createEntry({ date, authorId: meId, body: body.trim(), photoIds: await savePhotos(ready) });
        // 애널리틱스: 새 일기 (글 내용은 보내지 않고 사진 수와 글이 있는지만)
        track({ name: 'diary_create', params: { photo_count: ready.length, has_text: body.trim().length > 0 } });
      }
      closePanel();
      router.back();
    } catch {
      // 인터넷이 안 되는 것은 실패가 아니다(나중에 올린다). 기기 저장까지 실패했을 때만 여기로 온다
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  // 쓰던 글이 실수로 사라지지 않게 한 번 묻는다
  const close = () => {
    if (saving) return;
    if (changed) setPanel('leave');
    else router.back();
  };
  // 안드로이드 뒤로 버튼도 똑같이 묻는다. 위에 기록 상세를 열었을 때는 그 화면이 닫히게 둔다
  useFocusEffect(useCallback(() => {
    if (!changed) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!saving) setPanel('leave');
      return true;
    });
    return () => subscription.remove();
  }, [changed, saving]));

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={styles.header}>
          <View style={styles.headerSide}>
            <IconButton icon="x" size={28} label="닫기" onPress={close} />
          </View>
          {/* 이미 남긴 글은 날짜를 바꾸지 않는다 */}
          <Pressable accessibilityRole="button" accessibilityLabel="날짜 바꾸기" disabled={!!entry || saving} onPress={() => setPanel('date')} style={styles.dateButton}>
            <Text style={text('medium', 14, 20, colors.text2)}>
              {date === today() ? '오늘' : fmt.monthDayW(date)}
              {dayNo === undefined ? '' : ` · ${dayNo}일째`}
            </Text>
            {entry ? null : <Icon name="chevronDownSm" size={14} />}
          </Pressable>
          <View style={[styles.headerSide, { alignItems: 'flex-end', paddingRight: 8 }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSave }}
              disabled={!canSave}
              onPress={save}
              hitSlop={6}
              style={[styles.saveButton, !canSave && { opacity: 0.45 }]}>
              <Text style={text('bold', 15, 21, colors.buttonInk)}>{saving ? '저장 중' : '남기기'}</Text>
            </Pressable>
          </View>
        </View>

        {couple && !entry ? <PartnerPeek couple={couple} date={date} /> : null}

        <PaperCard style={styles.page}>
          <PaperDate date={date} />
          {meId ? <PaperAuthor entry={{ authorId: meId }} name={me?.name} note="쓰는 중" /> : null}
          <View style={styles.editor}>
            <TextInput
              value={body}
              editable={!saving}
              onChangeText={setBody}
              placeholder={date === today() ? '오늘은 어땠어요?' : '이날은 어땠어요?'}
              placeholderTextColor={PLACEHOLDER}
              selectionColor={colors.pen}
              accessibilityLabel="이야기"
              multiline
              autoFocus
              textAlignVertical="top"
              style={[text('batang', 17, 30, colors.ink), styles.input]}
            />
            {photos.length > 0 ? (
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.prints} contentContainerStyle={styles.printList}>
                {photos.map((p, i) => (
                  <View key={`${i}-${p.preview}`} style={[styles.print, { transform: [{ rotate: i % 2 ? '3deg' : '-4deg' }] }]}>
                    <Image source={{ uri: p.preview }} style={styles.printImage} contentFit="cover" />
                    {i === 0 ? <Tape style={styles.printTape} /> : null}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${i + 1}번째 사진 빼기`}
                      hitSlop={10}
                      disabled={saving}
                      onPress={() => {
                        discard(p);
                        setPhotos((list) => list.filter((x) => x !== p));
                      }}
                      style={styles.photoRemove}>
                      <Icon name="x" size={14} tint={colors.white} />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            ) : null}
          </View>
          {christmas ? (
            <View style={styles.christmas}>
              <ChristmasStrip />
            </View>
          ) : null}
        </PaperCard>

        <View style={styles.toolbar}>
          {/* 이미 남긴 글은 내용만 고친다. 사진은 사진첩에서 관리한다 */}
          {entry ? null : <IconButton icon="photoAttach" label="사진 첨부" onPress={attach} />}
          {/* 설정을 읽기 전에는 버튼이 잠깐 '꺼짐'으로 보였다 바뀌지 않게 숨긴다 */}
          {bgm.ready ? <BgmToggle on={bgm.on} onPress={bgm.toggle} /> : null}
          <View style={{ flex: 1 }} />
          {failed ? (
            <View accessibilityLiveRegion="polite" style={styles.failed}>
              <View style={styles.failedDot} />
              <Text style={text('regular', 12.5, 18, colors.text2)}>저장하지 못했어요</Text>
              <Pressable accessibilityRole="button" onPress={save} hitSlop={12}>
                <Text style={text('bold', 12.5, 18, colors.do.fg)}>다시 시도</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={text('mono', 11, 16, colors.gray)}>{picking ? '사진을 준비하고 있어요' : `${Array.from(body.trim()).length}자`}</Text>
          )}
        </View>
      </KeyboardAvoidingView>

      <BottomPanel visible={panel === 'date'} title="언제 이야기인가요?" onClose={closePanel}>
        <MonthCalendar value={date} max={today()} onChange={setDate} />
        <View style={{ paddingTop: 16 }}>
          <PanelButton label={`${fmt.longDay(date)}로 쓰기`} onPress={closePanel} />
        </View>
      </BottomPanel>
      <BottomPanel visible={panel === 'leave'} title="쓰던 글이 있어요" message="지금 닫으면 쓴 내용이 사라져요." onClose={closePanel}>
        <PanelButton label="계속 쓰기" onPress={closePanel} />
        <PanelTextButton
          label="저장하지 않고 닫기"
          onPress={() => {
            photos.forEach(discard);
            closePanel();
            router.back();
          }}
        />
      </BottomPanel>
    </Screen>
  );
}

/** 상대가 그날 먼저 쓴 글이 있으면 종이 위로 살짝 보인다. 누르면 그날 기록을 읽는다 */
function PartnerPeek({ couple, date }: { couple: Couple; date: DateKey }) {
  const { data } = useQuery((r) => r.diary.listEntriesByDate(date), [date]);
  const theirs = data?.find((e) => e.date === date && e.authorId !== couple.meId && e.body.trim());
  const partner = couple.members.find((m) => m.id !== couple.meId);
  if (!theirs || !partner) return null;
  return (
    <SlideIn>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/record/[date]', params: { date } })} style={styles.peek}>
        <PaperCard tilt={1.2} style={styles.peekCard}>
          <Text style={text('regular', 11.5, 17, colors.inkSoft)}>
            {withParticle(partner.name, '가')} 먼저 남긴 {date === today() ? '오늘' : '이날'} · 눌러서 읽기
          </Text>
          <Text numberOfLines={1} style={text('pen', 25, 31, colors.pen)}>
            {theirs.body.trim()}
          </Text>
        </PaperCard>
      </Pressable>
    </SlideIn>
  );
}

/** 글을 쓰는 중에 늦게 와도 종이가 갑자기 밀리지 않게 천천히 자리를 낸다 */
function SlideIn({ children }: { children: ReactNode }) {
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.set(withTiming(1, { duration: 260 }));
  }, [shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.get(), marginTop: (shown.get() - 1) * PEEK_HEIGHT }));
  return <Animated.View style={[{ zIndex: 1 }, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  header: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  headerSide: { flex: 1, alignItems: 'flex-start' },
  dateButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 10 },
  peek: { alignSelf: 'flex-end', width: '66%', maxWidth: 360, marginRight: 14, marginBottom: -22, zIndex: 1 },
  peekCard: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10 },
  page: { flex: 1, marginHorizontal: 12, paddingTop: 20, paddingHorizontal: 24 },
  editor: { flex: 1, flexDirection: 'row', gap: 10, paddingTop: 10 },
  input: { flex: 1, padding: 0, paddingBottom: 16, outlineStyle: 'none' } as object,
  christmas: { marginHorizontal: -24 },
  prints: { flexGrow: 0, width: 116, marginRight: -12 },
  printList: { gap: 14, paddingTop: 14, paddingBottom: 20, paddingHorizontal: 8 },
  print: { width: 98, padding: 5, paddingBottom: 14, backgroundColor: colors.white, boxShadow: '2px 5px 12px rgba(40,30,20,0.28)' },
  printImage: { width: 88, height: 98 },
  printTape: { width: 46, height: 15, marginLeft: -23, top: -8 },
  photoRemove: { position: 'absolute', right: -2, top: -2, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  toolbar: { height: 60, marginHorizontal: 20, marginTop: 12, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 10, paddingRight: 20, borderRadius: 30, borderWidth: 1, borderColor: colors.note.barBorder, backgroundColor: colors.note.bar },
  failed: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  failedDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.danger },
  saveButton: { height: 38, paddingHorizontal: 16, borderRadius: 19, backgroundColor: colors.button, alignItems: 'center', justifyContent: 'center' },
});
