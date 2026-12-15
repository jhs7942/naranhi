import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomPanel, PanelButton, PanelTextButton } from '@/components/BottomPanel';
import { BgmToggle } from '@/components/compose/BgmToggle';
import { ChristmasStrip } from '@/components/compose/ChristmasStrip';
import { useComposeBgm } from '@/components/compose/useComposeBgm';
import { MonthCalendar } from '@/components/connect/MonthCalendar';
import { useToast } from '@/components/Toast';
import { Icon, IconButton } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { DateKey, DiaryEntry } from '@/data/types';
import { track } from '@/lib/analytics';
import { isChristmasSeason } from '@/lib/bgm';
import { fmt, today } from '@/lib/date';
import { pendingPhotoFile, pickDiaryPhotos, removePendingPhoto, type DiaryPhoto, type PickedPhoto } from '@/lib/photoFile';
import { colors, text } from '@/theme/tokens';

/** 글 하나에 붙일 수 있는 사진 수 */
const MAX_PHOTOS = 10;

/** 기록 2 · 작성기. id를 주면 내가 쓴 글을 고친다. wishId를 주면 붙인 사진을 그 위시에 잇는다 */
export default function ComposeScreen() {
  const params = useLocalSearchParams<{ date?: string; id?: string; wishId?: string }>();
  const { data } = useQuery(async (r) => {
    const [couple, entries] = await Promise.all([r.couple.getCouple(), params.id ? r.diary.listEntries() : []]);
    return { meId: couple.meId, entry: entries.find((e) => e.id === params.id && e.authorId === couple.meId) };
  });
  // 고칠 글은 불러온 뒤에 열어야 입력창에 내용이 들어간다. 새 글은 바로 쓸 수 있다
  if (params.id && !data) return <SafeAreaView style={styles.screen} />;
  return <Editor meId={data?.meId} entry={data?.entry} initialDate={data?.entry?.date ?? params.date ?? today()} wishId={params.wishId} />;
}

function Editor({ meId, entry, initialDate, wishId }: { meId?: DiaryEntry['authorId']; entry?: DiaryEntry; initialDate: DateKey; wishId?: string }) {
  const repos = useRepositories();
  const toast = useToast();
  const [date, setDate] = useState(initialDate);
  const [body, setBody] = useState(entry?.body ?? '');
  const [photos, setPhotos] = useState<DiaryPhoto[]>([]);
  /** 이미 저장한 사진의 id. 글 저장만 실패해 다시 남길 때 사진이 두 번 올라가지 않게 한다 */
  const savedPhotos = useRef(new Map<string, string>());
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [panel, setPanel] = useState<'date' | 'failed' | 'leave' | undefined>(undefined);
  const closePanel = () => setPanel(undefined);
  // 배경음악. 12월 15일~25일에는 크리스마스 곡과 아래 꾸밈이 나온다
  const bgm = useComposeBgm(today());
  const christmas = isChristmasSeason(today());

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
      setPanel('failed');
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
  // 안드로이드 뒤로 버튼도 똑같이 묻는다
  useEffect(() => {
    if (!changed) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!saving) setPanel('leave');
      return true;
    });
    return () => subscription.remove();
  }, [changed, saving]);

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={styles.header}>
          <View style={styles.headerSide}>
            <Pressable accessibilityRole="button" onPress={close} style={styles.close}>
              <Text style={text('regular', 16, 22.4)}>닫기</Text>
            </Pressable>
          </View>
          {/* 이미 남긴 글은 날짜를 바꾸지 않는다 */}
          <Pressable accessibilityRole="button" accessibilityLabel="날짜 바꾸기" disabled={!!entry || saving} onPress={() => setPanel('date')} style={styles.dateButton}>
            <Text style={text('bold', 16, 19.2)}>
              {date === today() ? '오늘 ' : ''}
              {fmt.monthDayW(date)}
            </Text>
            {entry ? null : <Icon name="chevronDown" size={14} />}
          </Pressable>
          <View style={[styles.headerSide, { alignItems: 'flex-end', paddingRight: 8 }]}>
            {/* 설정을 읽기 전에는 버튼이 잠깐 '꺼짐'으로 보였다 바뀌지 않게 숨긴다 */}
            {bgm.ready ? <BgmToggle on={bgm.on} onPress={bgm.toggle} /> : null}
          </View>
        </View>

        <View style={styles.editor}>
          <TextInput
            value={body}
            editable={!saving}
            onChangeText={setBody}
            placeholder={date === today() ? '오늘은 어땠어요?' : '이날은 어땠어요?'}
            placeholderTextColor={colors.gray}
            accessibilityLabel="이야기"
            multiline
            autoFocus
            textAlignVertical="top"
            style={[text('batang', 18, 32.4), styles.input]}
          />
        </View>

        {photos.length > 0 ? (
          <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.photos}>
            {photos.map((p, i) => (
              <View key={`${i}-${p.preview}`} style={styles.photo}>
                <Image source={{ uri: p.preview }} style={StyleSheet.absoluteFill} contentFit="cover" />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${i + 1}번째 사진 빼기`}
                  hitSlop={8}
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

        {christmas ? <ChristmasStrip /> : null}
        {/* 크리스마스 띠의 눈 덮인 땅이 툴바로 이어지도록 그때는 경계선을 뺀다 */}
        <View style={[styles.toolbar, christmas && { borderTopWidth: 0 }]}>
          {/* 이미 남긴 글은 내용만 고친다. 사진은 사진첩에서 관리한다 */}
          {entry ? null : <IconButton icon="photoAttach" label="사진 첨부" onPress={attach} />}
          {picking ? <Text style={text('regular', 12.5, 18, colors.gray)}>사진을 준비하고 있어요</Text> : null}
          <View style={{ flex: 1 }} />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSave }}
            disabled={!canSave}
            onPress={save}
            style={[styles.saveButton, canSave && { backgroundColor: colors.ink }]}>
            <Text style={text('bold', 15, 21, canSave ? colors.white : colors.gray)}>{saving ? '저장 중…' : '남기기'}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <BottomPanel visible={panel === 'date'} title="언제 이야기인가요?" onClose={closePanel}>
        <MonthCalendar value={date} max={today()} onChange={setDate} />
        <View style={{ paddingTop: 16 }}>
          <PanelButton label={`${fmt.longDay(date)}로 쓰기`} onPress={closePanel} />
        </View>
      </BottomPanel>
      {/* 기록 3 · 기기 저장 실패 */}
      <BottomPanel visible={panel === 'failed'} title="아직 남기지 못했어요" message={'쓴 글과 사진은 그대로 두었어요.\n기기 저장 공간을 확인한 뒤 다시 남겨주세요.'} onClose={closePanel}>
        <PanelButton label="다시 남기기" disabled={saving} onPress={save} />
        <PanelTextButton label="계속 쓰기" onPress={closePanel} />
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  headerSide: { flex: 1, alignItems: 'flex-start' },
  close: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  dateButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 10 },
  editor: { flex: 1, paddingTop: 8, paddingHorizontal: 22, paddingBottom: 12 },
  input: { flex: 1, padding: 2, outlineStyle: 'none' } as object,
  photos: { gap: 8, paddingHorizontal: 22, paddingVertical: 10 },
  photo: { width: 72, height: 72, borderRadius: 8, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  photoRemove: { position: 'absolute', right: 4, top: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  toolbar: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 4, paddingRight: 12, borderTopWidth: 1, borderTopColor: colors.border },
  saveButton: { height: 40, paddingHorizontal: 18, borderRadius: 20, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
});
