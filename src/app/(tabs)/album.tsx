import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Waiting } from '@/components/Waiting';
import { FilmRolls } from '@/components/album/FilmRolls';
import { FourCutWall } from '@/components/album/FourCutWall';
import { PhotoButton, PickContext } from '@/components/album/PhotoButton';
import { ConfirmPanel } from '@/components/ConfirmPanel';
import { Screen, useTabBarSpace, WishTag } from '@/components/paper';
import { useToast } from '@/components/Toast';
import { HeaderBar, Icon, TitleTabs } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import { isCaptionLocked } from '@/lib/caption';
import type { DateKey, AlbumTheme, Photo } from '@/data/types';
import { fmt, monthKey, today, monthStart } from '@/lib/date';
import { groupBy } from '@/lib/group';
import { withParticle } from '@/lib/korean';
import { fourCutLayoutOf, pickPhotos } from '@/lib/photoFile';
import { colors, layout, shadows, text } from '@/theme/tokens';

/** 한 번에 올릴 수 있는 장수 */
const MAX_UPLOAD = 20;

type Tab = 'photo' | 'fourcut';
const TABS = [
  { key: 'photo', label: '사진' },
  { key: 'fourcut', label: '네컷' },
] as const;
const THEMES: { key: AlbumTheme; label: string }[] = [
  { key: 'film', label: '필름' },
  { key: 'grid', label: '모아보기' },
  { key: 'polaroid', label: '폴라로이드' },
];

export default function AlbumScreen() {
  const repos = useRepositories();
  const [tab, setTab] = useState<Tab>('photo');
  const [theme, setTheme] = useState<AlbumTheme | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const toast = useToast();
  const { data, error, reload, refresh } = useQuery(async (r) => {
    const [photos, couple, fourCutCandidates] = await Promise.all([r.photos.listPhotos(), r.couple.getCouple(), r.photos.countFourCutCandidates()]);
    return { photos, couple, fourCutCandidates };
  });
  const photos = data?.photos;
  // 사진을 지우거나 글귀를 쓰고 돌아오면 반영
  useFocusEffect(useCallback(() => reload(), [reload]));

  const [picked, setPicked] = useState<ReadonlySet<string> | undefined>(undefined);
  /** 필름에서 보고 있는 달 */
  const [month, setMonth] = useState<DateKey | undefined>(undefined);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const tabPhotos = useMemo(() => photos?.filter((p) => p.kind === tab) ?? [], [photos, tab]);
  const visiblePhotos = useMemo(() => favoritesOnly ? tabPhotos.filter((p) => p.favorite) : tabPhotos, [tabPhotos, favoritesOnly]);
  const pickedPhotos = picked ? visiblePhotos.filter((p) => picked.has(p.id)) : [];
  const partner = data?.couple.members.find((m) => m.id !== data.couple.meId);
  // 상대가 글귀를 쓴 사진은 지울 수 없다
  const removable = data ? pickedPhotos.filter((p) => !isCaptionLocked(p, data.couple.meId, data.couple.members)) : [];
  const allStarred = pickedPhotos.length > 0 && pickedPhotos.every((p) => p.favorite);

  const pressPhoto = (photo: Photo) => {
    if (!picked) {
      router.push({ pathname: '/photo/[id]', params: { id: photo.id, ...(favoritesOnly ? { favorites: '1' } : {}) } });
      return;
    }
    const next = new Set(picked);
    if (!next.delete(photo.id)) next.add(photo.id);
    setPicked(next);
  };
  const changeTab = (next: Tab) => {
    setTab(next);
    setMenuOpen(false);
    // 다른 탭의 사진이 함께 골라져 있지 않게 비운다
    if (picked) setPicked(new Set());
  };

  /** 안 보이는 달의 사진이 함께 골라져 있지 않게 비운다 */
  const changeMonth = (next: DateKey) => {
    setMonth(next);
    if (picked) setPicked(new Set());
  };

  const upload = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const files = await pickPhotos(MAX_UPLOAD);
      if (files.length === 0) return;
      await repos.photos.addPhotos(
        files.map((f) => ({
          uri: f.uri,
          width: f.width,
          height: f.height,
          // 한 장이든 여러 장이든 각 사진의 찍은 날로 넣는다. 찍은 날을 알 수 없는 사진(캡처, 받은 사진)만 오늘로 둔다
          takenOn: f.takenOn ?? today(),
          kind: tab,
          fourCutLayout: tab === 'fourcut' ? fourCutLayoutOf(f.width, f.height) : undefined,
        })),
      );
      // 사진은 찍은 날의 달로 들어간다. 올린 사진이 바로 보이게 그 달로 옮긴다
      const months = new Set(files.map((f) => monthStart(f.takenOn ?? today())));
      setMonth([...months].sort().at(-1));
      toast(months.size > 1 ? `사진 ${files.length}장을 찍은 달마다 나눠 담았어요` : `사진 ${files.length}장을 남겼어요`);
      reload();
    } catch {
      toast('사진을 올리지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };
  /** 고른 사진에 같은 일을 한다. 하나라도 안 되면 알린다 */
  const runPicked = async (targets: Photo[], action: (photo: Photo) => Promise<void>, done: string) => {
    setBusy(true);
    const results = await Promise.allSettled(targets.map(action));
    setBusy(false);
    setConfirming(false);
    const failed = results.filter((result) => result.status === 'rejected').length;
    toast(failed > 0 ? `${failed}장은 하지 못했어요. 다시 시도해 주세요.` : done);
    if (failed === 0) setPicked(undefined);
    reload();
  };

  // 사진첩 테마는 기기 로컬(AsyncStorage)에 저장
  useEffect(() => {
    repos.settings.getAlbumTheme().then(setTheme);
  }, [repos]);
  const chooseTheme = (t: AlbumTheme) => {
    setTheme(t);
    setMenuOpen(false);
    repos.settings.setAlbumTheme(t);
  };

  const toggleFavorites = () => {
    setFavoritesOnly((value) => !value);
    if (picked) setPicked(new Set());
  };
  const barSpace = useTabBarSpace();

  return (
    <Screen ground="film" edges={['top']}>
      <HeaderBar>
        <TitleTabs tabs={TABS} value={tab} onChange={changeTab} />
        <View style={styles.row}>
          {tab === 'photo' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="사진첩 테마"
              onPress={() => setMenuOpen((v) => !v)}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
              <Icon name="filter" size={24} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tab === 'photo' ? '아끼는 사진만 보기' : '아끼는 네컷만 보기'}
            accessibilityState={{ selected: favoritesOnly }}
            onPress={toggleFavorites}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <Icon name={favoritesOnly ? 'starBadge' : 'starOutline'} size={24} tint={favoritesOnly ? colors.orange : colors.text} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={picked ? '선택 취소' : '사진 여러 장 선택'}
            onPress={() => setPicked(picked ? undefined : new Set())}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <Icon name={picked ? 'x' : 'selectPhotos'} size={picked ? 30 : 24} tint={colors.text} />
          </Pressable>
        </View>
      </HeaderBar>

      <View style={{ flex: 1 }}>
        <PickContext value={{ picked, onPress: pressPhoto }}>
          {!photos && error ? (
            <Waiting failed="사진을 불러오지 못했어요" onRetry={refresh} />
          ) : !photos || (tab === 'photo' && !theme) ? null : tab === 'photo' && theme === 'film' ? (
            <FilmRolls photos={visiblePhotos} picked={month} onPickMonth={changeMonth} favoritesOnly={favoritesOnly} />
          ) : visiblePhotos.length === 0 ? (
            <Text style={text('regular', 14, 23, colors.gray, { textAlign: 'center', paddingTop: 160 })}>
              {favoritesOnly ? '아직 아끼는 ' : '아직 올린 '}{tab === 'fourcut' ? '네컷이' : '사진이'} 없어요
            </Text>
          ) : tab === 'fourcut' ? (
            <FourCutWall items={visiblePhotos} all={tabPhotos} favoritesOnly={favoritesOnly} candidates={data?.fourCutCandidates ?? 0} />
          ) : theme === 'polaroid' ? (
            <PolaroidAlbum photos={visiblePhotos} />
          ) : (
            <GridAlbum photos={visiblePhotos} />
          )}
        </PickContext>
      </View>

      {tab === 'photo' && menuOpen ? (
        <>
          <Pressable accessibilityLabel="닫기" style={StyleSheet.absoluteFill} onPress={() => setMenuOpen(false)} />
          {/* 테마 선택 메뉴: 피그마에 디자인이 없어 최소 스타일 */}
          <View style={[styles.menu, shadows.popover]}>
            <Text style={[text('bold', 12, 16.8, colors.gray), { paddingHorizontal: 14, paddingVertical: 6 }]}>사진첩 테마</Text>
            {THEMES.map((t) => (
              <Pressable key={t.key} accessibilityRole="menuitem" onPress={() => chooseTheme(t.key)} style={styles.menuItem}>
                <Text style={text(theme === t.key ? 'bold' : 'regular', 15, 21)}>{t.label}</Text>
                {theme === t.key ? <View style={styles.menuDot} /> : null}
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      {picked ? (
        <View style={[styles.pickBar, { marginBottom: barSpace }]}>
          <Text accessibilityLiveRegion="polite" style={text('medium', 14, 20, pickedPhotos.length ? colors.text : colors.gray, { flex: 1 })}>
            {pickedPhotos.length ? `${pickedPhotos.length}장 선택` : '사진을 골라주세요'}
          </Text>
          <PickAction
            icon={allStarred ? 'starBadge' : 'starOutline'}
            label={allStarred ? '아끼기 취소' : '아끼기'}
            disabled={pickedPhotos.length === 0 || busy}
            onPress={() => runPicked(pickedPhotos, (p) => repos.photos.setFavorite(p.id, !allStarred), `아끼는 ${tab === 'fourcut' ? '네컷' : '사진'}에${allStarred ? '서 뺐어요' : ' 담았어요'}`)}
          />
          <View style={styles.pickDivider} />
          <PickAction
            icon="trashRed"
            label="삭제"
            disabled={pickedPhotos.length === 0 || busy}
            onPress={() => (removable.length > 0 ? setConfirming(true) : toast('상대가 한 줄을 남긴 사진은 지울 수 없어요'))}
          />
        </View>
      ) : (
        <Pressable accessibilityRole="button" accessibilityState={{ busy }} disabled={busy} onPress={upload} style={({ pressed }) => [styles.upload, shadows.button, { bottom: barSpace }, (pressed || busy) && { opacity: 0.7 }]}>
          <Icon name="plus" size={18} tint={colors.buttonInk} />
          <Text style={text('bold', 14, 20, colors.buttonInk)}>{busy ? '올리는 중' : tab === 'fourcut' ? '네컷 올리기' : '사진 올리기'}</Text>
        </Pressable>
      )}

      <ConfirmPanel
        visible={confirming}
        title={`사진 ${removable.length}장을 삭제할까요?`}
        message={[
          removable.length < pickedPhotos.length ? `${partner ? withParticle(partner.name, '가') : '상대가'} 한 줄을 남긴 ${pickedPhotos.length - removable.length}장은 남겨둘게요.\n` : '',
          partner && removable.some((p) => p.uploadedBy === partner.id) ? `${withParticle(partner.name, '에게')} 삭제 알림이 가고, 되돌릴 수 없어요.` : '둘의 사진첩에서 사라지고, 되돌릴 수 없어요.',
        ].join('')}
        confirmLabel="삭제"
        busy={busy}
        onConfirm={() => runPicked(removable, (p) => repos.photos.deletePhoto(p.id), '사진을 지웠어요')}
        onClose={() => setConfirming(false)}
      />
    </Screen>
  );
}

function PickAction({ icon, label, disabled, onPress }: {
  icon: 'starOutline' | 'starBadge' | 'trashRed';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const tint = disabled ? colors.hint : icon === 'trashRed' ? colors.dangerText : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.pickButton, pressed && styles.pressed]}>
      <Icon name={icon} size={20} tint={tint} />
      <Text style={text('medium', 14, 20, tint)}>{label}</Text>
    </Pressable>
  );
}

const monthTitle = (m: string) => fmt.yearMonth(`${m}-01`);

/* ---------- 기본 그리드 (5:2) ---------- */
function GridAlbum({ photos }: { photos: Photo[] }) {
  const { width } = useWindowDimensions();
  const cell = (width - 4) / 3;
  const bottomSpace = useTabBarSpace();
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: bottomSpace + 50 }}>
      {groupBy(photos, (p) => monthKey(p.takenOn)).map((month) => (
        <View key={month.key}>
          <View style={styles.gridMonth}>
            <Text style={text('bold', 20, 28, colors.text, { letterSpacing: -0.2 })}>{monthTitle(month.key)}</Text>
          </View>
          {groupBy(month.items, (p) => p.takenOn).map((day) => (
            <View key={day.key}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${fmt.longDay(day.key)} 기록 보기`}
                onPress={() => router.push({ pathname: '/record/[date]', params: { date: day.key } })}
                style={styles.gridDay}>
                <Text style={text('medium', 13.5, 18.9, colors.text2)}>
                  {fmt.monthDayW(day.key)}
                </Text>
                <Icon name="chevronRightSm" size={13} />
              </Pressable>
              <View style={styles.grid}>
                {day.items.map((p) => (
                  <PhotoButton key={p.id} photo={p} style={{ width: cell, height: cell, backgroundColor: colors.surfaceAlt }}>
                    <Image source={p.source} style={StyleSheet.absoluteFill} contentFit="cover" />
                    {p.favorite ? <Icon name="starBadge" size={13} style={styles.star} /> : null}
                  </PhotoButton>
                ))}
              </View>
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

function CountHeader({ title, count }: { title: string; count: number }) {
  return (
    <View style={styles.countHeader}>
      <Text style={text('bold', 15, 21)}>{title}</Text>
      <Text style={text('medium', 12, 16.8, colors.gray)}>{count}장</Text>
    </View>
  );
}

/* ---------- 폴라로이드 (74:2) ---------- */
function PolaroidAlbum({ photos }: { photos: Photo[] }) {
  const { width } = useWindowDimensions();
  const cardW = (width - 32 - 24) / 3;
  const photoW = cardW - 14;
  const bottomSpace = useTabBarSpace();
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: bottomSpace + 50 }}>
      {groupBy(photos, (p) => monthKey(p.takenOn)).map((month) => (
        <View key={month.key}>
          <CountHeader title={monthTitle(month.key)} count={month.items.length} />
          <View style={styles.polaroidGrid}>
            {month.items.map((p) => (
              <PhotoButton key={p.id} photo={p} style={[styles.polaroid, shadows.polaroid, { width: cardW }]}>
                <View style={{ width: photoW, height: photoW, backgroundColor: colors.photoBg }}>
                  <Image source={p.source} style={StyleSheet.absoluteFill} contentFit="cover" />
                  {/* 위시리스트를 이루며 찍은 사진 (128:346) */}
                  {p.wishId ? <WishTag style={styles.wishBadge} /> : null}
                </View>
                <View style={styles.polaroidFoot}>
                  <Text style={text('pen', (p.caption?.length ?? 0) > 8 ? 14 : 16, 17, colors.pen, { flex: 1 })}>
                    <Text style={text('mono', 9.5, 17, colors.inkSoft)}>{fmt.dotMonthDay(p.takenOn)}</Text>
                    {p.caption ? ` ${p.caption}` : ''}
                  </Text>
                  {p.favorite ? <Icon name="starBadge" size={12} tint={colors.orange} /> : null}
                </View>
              </PhotoButton>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pickBar: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 7,
    paddingLeft: layout.screenPadding, paddingRight: layout.screenPadding - 12,
    marginHorizontal: 18, borderRadius: 28, borderWidth: 1, borderColor: colors.note.barBorder, backgroundColor: colors.note.bar,
  },
  pickButton: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, paddingHorizontal: 12, borderRadius: 12 },
  pickDivider: { width: 1, height: 16, backgroundColor: colors.border },
  upload: { position: 'absolute', right: 22, height: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, borderRadius: 24, backgroundColor: colors.button },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 5 },
  iconButton: { width: 34, height: 44, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: colors.surface },
  menu: { position: 'absolute', top: 100, right: 16, width: 180, borderWidth: 1, borderColor: colors.panelBorder, backgroundColor: colors.panel, borderRadius: 14, paddingVertical: 8 },
  menuItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 44, paddingHorizontal: 14 },
  menuDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.orange },
  gridMonth: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingTop: 14, paddingHorizontal: 20 },
  gridDay: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 38, paddingHorizontal: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  star: { position: 'absolute', left: 6, bottom: 6, filter: 'drop-shadow(0px 0px 2px rgba(0,0,0,0.6))' } as object,
  countHeader: { height: 51, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  polaroidGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 13, paddingHorizontal: 16 },
  polaroid: { backgroundColor: colors.white, borderRadius: 3, padding: 7, paddingBottom: 0 },
  wishBadge: { position: 'absolute', left: 4, top: 4 },
  polaroidFoot: { minHeight: 30, flexDirection: 'row', alignItems: 'flex-start', gap: 2, paddingHorizontal: 2, paddingVertical: 6 },
});
