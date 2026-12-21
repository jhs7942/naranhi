import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmPanel } from '@/components/ConfirmPanel';
import { FourCutPhoto } from '@/components/FourCut';
import { NOT_READY, useToast } from '@/components/Toast';
import { Fab, HeaderBar, Icon, TitleTabs } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import { isCaptionLocked } from '@/lib/caption';
import type { AlbumTheme, Photo } from '@/data/types';
import { fmt, monthKey, today } from '@/lib/date';
import { withParticle } from '@/lib/korean';
import { fourCutLayoutOf, pickPhotos } from '@/lib/photoFile';
import { colors, layout, shadows, text } from '@/theme/tokens';

/** 한 번에 올릴 수 있는 장수 */
const MAX_UPLOAD = 20;

/** 사진을 눌렀을 때 할 일. picked가 있으면 고르기 모드다 */
const PickContext = createContext<{ picked?: ReadonlySet<string>; onPress: (photo: Photo) => void }>({ onPress: () => undefined });

type Tab = 'photo' | 'fourcut';
const TABS = [
  { key: 'photo', label: '사진' },
  { key: 'fourcut', label: '네컷' },
] as const;
const THEMES: { key: AlbumTheme; label: string }[] = [
  { key: 'grid', label: '기본' },
  { key: 'polaroid', label: '폴라로이드' },
  { key: 'film', label: '필름' },
];

export default function AlbumScreen() {
  const repos = useRepositories();
  const [tab, setTab] = useState<Tab>('photo');
  const [theme, setTheme] = useState<AlbumTheme | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const toast = useToast();
  const { data, reload } = useQuery(async (r) => {
    const [photos, couple, fourCutCandidates] = await Promise.all([r.photos.listPhotos(), r.couple.getCouple(), r.photos.countFourCutCandidates()]);
    return { photos, couple, fourCutCandidates };
  });
  const photos = data?.photos;
  // 사진을 지우거나 글귀를 쓰고 돌아오면 반영
  useFocusEffect(useCallback(() => reload(), [reload]));

  const [picked, setPicked] = useState<ReadonlySet<string> | undefined>(undefined);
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
      toast(`사진 ${files.length}장을 남겼어요`);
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
  const tinted = tab === 'fourcut' || theme === 'polaroid';

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <HeaderBar>
        <TitleTabs tabs={TABS} value={tab} onChange={changeTab} inactiveOpacity={tab === 'photo' && theme === 'grid' ? 0.5 : 1} />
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
            accessibilityLabel={tab === 'photo' ? '별표한 사진만 보기' : '별표한 네컷만 보기'}
            accessibilityState={{ selected: favoritesOnly }}
            onPress={toggleFavorites}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <Icon name={favoritesOnly ? 'starBadge' : 'starOutline'} size={24} tint={colors.ink} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={picked ? '선택 취소' : '사진 여러 장 선택'}
            onPress={() => setPicked(picked ? undefined : new Set())}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <Icon name={picked ? 'x' : 'selectPhotos'} size={picked ? 30 : 24} tint={colors.ink} />
          </Pressable>
        </View>
      </HeaderBar>

      <View style={[styles.body, tinted && { backgroundColor: colors.albumBg }]}>
        <PickContext value={{ picked, onPress: pressPhoto }}>
          {!photos || (tab === 'photo' && !theme) ? null : visiblePhotos.length === 0 ? (
            <Text style={text('regular', 14, 23, colors.gray, { textAlign: 'center', paddingTop: 160 })}>
              {favoritesOnly ? '아직 별표한 ' : '아직 올린 '}{tab === 'fourcut' ? '네컷이' : '사진이'} 없어요
            </Text>
          ) : tab === 'fourcut' ? (
            <FourCutMasonry items={visiblePhotos} all={tabPhotos} favoritesOnly={favoritesOnly} candidates={data?.fourCutCandidates ?? 0} />
          ) : theme === 'polaroid' ? (
            <PolaroidAlbum photos={visiblePhotos} />
          ) : theme === 'film' ? (
            <FilmAlbum photos={visiblePhotos} />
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
        <View style={styles.pickBar}>
          <Text accessibilityLiveRegion="polite" style={text('medium', 14, 20, pickedPhotos.length ? colors.ink : colors.gray, { flex: 1 })}>
            {pickedPhotos.length ? `${pickedPhotos.length}장 선택` : '사진을 골라주세요'}
          </Text>
          <PickAction
            icon={allStarred ? 'starBadge' : 'starOutline'}
            label={allStarred ? '별표 빼기' : '별표'}
            disabled={pickedPhotos.length === 0 || busy}
            onPress={() => runPicked(pickedPhotos, (p) => repos.photos.setFavorite(p.id, !allStarred), allStarred ? '별표를 뺐어요' : '별표를 달았어요')}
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
        <Fab icon={tab === 'fourcut' ? 'fourcut' : 'imageFab'} label={tab === 'fourcut' ? '네컷 올리기' : '사진 올리기'} onPress={upload} />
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
    </SafeAreaView>
  );
}

function PickAction({ icon, label, disabled, onPress }: {
  icon: 'starOutline' | 'starBadge' | 'trashRed';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const tint = disabled ? colors.hint : icon === 'trashRed' ? colors.danger : colors.ink;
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

/** 사진 한 칸. 누르면 크게 보고, 고르기 모드에서는 고른다 */
function PhotoButton({ photo, style, children }: { photo: Photo; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { picked, onPress } = useContext(PickContext);
  const selected = picked?.has(photo.id) ?? false;
  return (
    <Pressable
      accessibilityRole={picked ? 'checkbox' : 'button'}
      accessibilityState={picked ? { checked: selected } : undefined}
      accessibilityLabel={`${fmt.monthDay(photo.takenOn)} 사진${photo.caption ? `, ${photo.caption}` : ''}`}
      onPress={() => onPress(photo)}
      style={style}>
      {children}
      {picked ? <View style={[styles.pickMark, selected && { backgroundColor: colors.ink }]}>{selected ? <Icon name="checkRadio" size={12} /> : null}</View> : null}
    </Pressable>
  );
}

function groupBy<T>(items: T[], key: (t: T) => string) {
  const out: { key: string; items: T[] }[] = [];
  for (const it of items) {
    const k = key(it);
    const last = out[out.length - 1];
    if (last?.key === k) last.items.push(it);
    else out.push({ key: k, items: [it] });
  }
  return out;
}

const monthTitle = (m: string) => fmt.yearMonth(`${m}-01`);

/* ---------- 기본 그리드 (5:2) ---------- */
function GridAlbum({ photos }: { photos: Photo[] }) {
  const { width } = useWindowDimensions();
  const cell = (width - 4) / 3;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 88 }}>
      {groupBy(photos, (p) => monthKey(p.takenOn)).map((month) => (
        <View key={month.key}>
          <View style={styles.gridMonth}>
            <Text style={text('bold', 20, 28, colors.ink, { letterSpacing: -0.2 })}>{monthTitle(month.key)}</Text>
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
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 96 }}>
      {groupBy(photos, (p) => monthKey(p.takenOn)).map((month) => (
        <View key={month.key}>
          <CountHeader title={monthTitle(month.key)} count={month.items.length} />
          <View style={styles.polaroidGrid}>
            {month.items.map((p) => (
              <PhotoButton key={p.id} photo={p} style={[styles.polaroid, shadows.polaroid, { width: cardW }]}>
                <View style={{ width: photoW, height: photoW, backgroundColor: colors.photoBg }}>
                  <Image source={p.source} style={StyleSheet.absoluteFill} contentFit="cover" />
                  {/* 위시리스트를 이루며 찍은 사진 (128:346) */}
                  {p.wishId ? <Icon name="wand" size={20} style={styles.wishBadge} /> : null}
                </View>
                <View style={styles.polaroidFoot}>
                  <Text style={text('pen', (p.caption?.length ?? 0) > 8 ? 14 : 16, 17, colors.handInk, { flex: 1 })}>
                    {fmt.dotMonthDay(p.takenOn)}
                    {p.caption ? ` ${p.caption}` : ''}
                  </Text>
                  {p.favorite ? <Icon name="starBadge" size={12} tint={colors.muted} /> : null}
                </View>
              </PhotoButton>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

/* ---------- 필름 (28:2) ---------- */
function FilmAlbum({ photos }: { photos: Photo[] }) {
  const { width } = useWindowDimensions();
  const stripW = width - 24;
  const frameW = (stripW - 16 - 12) / 3;
  const frameH = frameW * (84 / 113);
  const sprockets = Math.floor((stripW - 20) / 21);
  const Sprockets = () => (
    <View style={styles.sprocketRow}>
      {Array.from({ length: sprockets }, (_, i) => (
        <View key={i} style={styles.sprocket} />
      ))}
    </View>
  );
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 88 }}>
      {groupBy(photos, (p) => monthKey(p.takenOn)).map((month, mi) => (
        <View key={month.key} style={mi > 0 ? { paddingTop: 6 } : null}>
          <View style={styles.filmMonth}>
            <Text style={text('bold', 20, 28, colors.ink, { letterSpacing: -0.2 })}>{monthTitle(month.key)}</Text>
            <Text style={text('mono', 10, 14, colors.gray, { letterSpacing: 0.6 })}>ROLL · {fmt.roll(month.key + '-01')}</Text>
          </View>
          {groupBy(month.items, (p) => p.takenOn).map((day) => {
            const strips = groupBy(day.items.map((p, i) => ({ p, i })), ({ i }) => String(Math.floor(i / 3)));
            return (
              <View key={day.key}>
                <View style={styles.filmDay}>
                  <Text style={[text('bold', 13, 18.2, colors.text2), { flex: 1 }]}>
                    {fmt.monthDayW(day.key)}
                  </Text>
                  <Text style={text('monoMedium', 10, 14, colors.gray, { letterSpacing: 0.6 })}>{day.items.length} EXP</Text>
                  <Icon name="filmRoll" size={14} />
                </View>
                {strips.map((strip) => (
                  <View key={strip.key} style={[styles.filmStrip, shadows.film, { width: stripW }]}>
                    <Sprockets />
                    <Text style={[text('mono', 7, 9.8, colors.film.label, { letterSpacing: 1.68 }), { paddingTop: 4, paddingBottom: 3, paddingHorizontal: 2 }]}>
                      NARANHI 400 · {fmt.filmLabel(day.key)}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {[0, 1, 2].map((slot) => {
                        const cell = strip.items[slot];
                        const n = cell ? String(cell.i + 1).padStart(2, '0') : '';
                        return (
                          <View key={slot} style={{ width: frameW, gap: 3 }}>
                            <View style={[styles.frame, { height: frameH }, !cell && { backgroundColor: colors.film.frameEmpty }]}>
                              {cell ? (
                                <PhotoButton photo={cell.p} style={StyleSheet.absoluteFill}>
                                  <Image source={cell.p.source} style={StyleSheet.absoluteFill} contentFit="cover" />
                                  <Text style={[text('monoSemiBold', 8.5, 11.9, colors.film.stamp, { letterSpacing: 0.51 }), styles.stamp]}>
                                    {fmt.filmStamp(day.key)}
                                  </Text>
                                </PhotoButton>
                              ) : null}
                            </View>
                            <Text style={[text('mono', 7, 9.8, colors.film.label, { letterSpacing: 0.98 }), { paddingLeft: 2 }]}>
                              {cell ? `${n}  ▸  ${n}A` : ' '}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                    <Sprockets />
                  </View>
                ))}
              </View>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}

/* ---------- 네컷 메이슨리 (77:2) ---------- */
function fourCutHeight(photo: Photo, width: number) {
  return width * (photo.height / photo.width);
}

function FourCutMasonry({ items, all, favoritesOnly, candidates }: { items: Photo[]; all: Photo[]; favoritesOnly: boolean; candidates: number }) {
  const toast = useToast();
  const { width } = useWindowDimensions();
  const colW = (width - 32 - 28) / 3;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 96 }}>
      {/* 보관함에서 네컷을 찾아 주는 기능. 찾은 사진이 있을 때만, 즐겨찾기만 볼 때는 숨긴다 */}
      {candidates === 0 || favoritesOnly ? null : (
        <View style={{ paddingTop: 10, paddingHorizontal: 16 }}>
          <Pressable accessibilityRole="button" onPress={() => toast(NOT_READY)} style={styles.banner}>
            <Text style={[text('bold', 13, 18.2), { flex: 1 }]}>보관함에서 네컷으로 보이는 사진 {candidates}장을 찾았어요</Text>
            <Text style={text('regular', 13, 18.2, colors.gray)}>›</Text>
          </Pressable>
        </View>
      )}
      {groupBy(items, (p) => monthKey(p.takenOn)).map((month) => {
        const wide = month.items.filter((p) => p.fourCutLayout === 'wide');
        const rest = month.items.filter((p) => p.fourCutLayout !== 'wide');
        // 가장 짧은 열에 차례로 쌓는다
        const cols: Photo[][] = [[], [], []];
        const heights = [0, 0, 0];
        for (const p of rest) {
          const i = heights.indexOf(Math.min(...heights));
          cols[i].push(p);
          heights[i] += fourCutHeight(p, colW) + 35;
        }
        return (
          <View key={month.key}>
            <CountHeader title={monthTitle(month.key)} count={month.items.length} />
            {wide.map((p) => (
              <PhotoButton key={p.id} photo={p} style={{ marginHorizontal: 16, marginBottom: 14, gap: 5 }}>
                <FourCutPhoto photo={p} all={all} width={width - 32} height={fourCutHeight(p, width - 32)} style={shadows.fourCut} />
                <Caption photo={p} />
              </PhotoButton>
            ))}
            <View style={{ flexDirection: 'row', gap: 14, paddingHorizontal: 16 }}>
              {cols.map((col, ci) => (
                <View key={ci} style={{ width: colW, gap: 14 }}>
                  {col.map((p) => (
                    <PhotoButton key={p.id} photo={p} style={{ gap: 5 }}>
                      <FourCutPhoto
                        photo={p}
                        all={all}
                        width={colW}
                        height={fourCutHeight(p, colW)}
                        style={shadows.fourCut}
                      />
                      <Caption photo={p} />
                    </PhotoButton>
                  ))}
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

function Caption({ photo }: { photo: Photo }) {
  return (
    <View style={styles.caption}>
      <Text style={text('regular', 11, 15.4, colors.gray)}>{fmt.dotMonthDay(photo.takenOn)}</Text>
      {photo.favorite ? <Icon name="starBadge" size={11} tint={colors.muted} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pickBar: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 7,
    paddingLeft: layout.screenPadding, paddingRight: layout.screenPadding - 12,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, backgroundColor: colors.white,
  },
  pickButton: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, paddingHorizontal: 12, borderRadius: 12 },
  pickDivider: { width: 1, height: 16, backgroundColor: colors.border },
  pickMark: { position: 'absolute', right: 6, top: 6, width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.white, backgroundColor: 'rgba(0,0,0,0.25)', alignItems: 'center', justifyContent: 'center' },
  screen: { flex: 1, backgroundColor: colors.white },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 5 },
  iconButton: { width: 34, height: 44, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: colors.surface },
  body: { flex: 1, backgroundColor: colors.white },
  menu: { position: 'absolute', top: 100, right: 16, width: 180, backgroundColor: colors.white, borderRadius: 14, paddingVertical: 8 },
  menuItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 44, paddingHorizontal: 14 },
  menuDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.ink },
  gridMonth: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingTop: 14, paddingHorizontal: 20 },
  gridDay: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 38, paddingHorizontal: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  star: { position: 'absolute', left: 6, bottom: 6, filter: 'drop-shadow(0px 0px 2px rgba(0,0,0,0.6))' } as object,
  countHeader: { height: 51, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  polaroidGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 13, paddingHorizontal: 16 },
  polaroid: { backgroundColor: colors.white, borderRadius: 3, padding: 7, paddingBottom: 0 },
  wishBadge: { position: 'absolute', left: 4, top: 4 },
  polaroidFoot: { minHeight: 30, flexDirection: 'row', alignItems: 'flex-start', gap: 2, paddingHorizontal: 2, paddingVertical: 6 },
  filmMonth: { height: 52, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 2 },
  filmDay: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingBottom: 8, paddingHorizontal: 20 },
  filmStrip: { marginHorizontal: 12, marginBottom: 8, backgroundColor: colors.film.strip, borderRadius: 3, paddingVertical: 6, paddingHorizontal: 8 },
  sprocketRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2 },
  sprocket: { width: 10, height: 7, borderRadius: 1.5, backgroundColor: colors.film.sprocket },
  frame: { borderRadius: 2, overflow: 'hidden', backgroundColor: colors.film.frame },
  stamp: { position: 'absolute', right: 6, bottom: 4 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.white, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 },
  caption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
});
