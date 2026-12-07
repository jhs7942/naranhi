import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FourCut } from '@/components/FourCut';
import { Fab, HeaderBar, Icon, IconButton, TitleTabs } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { AlbumTheme, Photo } from '@/data/types';
import { fmt, monthKey, weekday, parse } from '@/lib/date';
import { colors, shadows, text } from '@/theme/tokens';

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
  const { data: photos } = useQuery((r) => r.photos.listPhotos());

  // 사진첩 테마는 기기 로컬(AsyncStorage)에 저장
  useEffect(() => {
    repos.settings.getAlbumTheme().then(setTheme);
  }, [repos]);
  const chooseTheme = (t: AlbumTheme) => {
    setTheme(t);
    setMenuOpen(false);
    repos.settings.setAlbumTheme(t);
  };

  const plain = useMemo(() => photos?.filter((p) => p.kind === 'photo') ?? [], [photos]);
  const fourCuts = useMemo(() => photos?.filter((p) => p.kind === 'fourcut') ?? [], [photos]);
  const tinted = tab === 'fourcut' || theme === 'polaroid';

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <HeaderBar>
        <TitleTabs tabs={TABS} value={tab} onChange={setTab} inactiveOpacity={tab === 'photo' && theme === 'grid' ? 0.5 : 1} />
        <View style={styles.row}>
          <IconButton icon="filter" label="골라 보기" onPress={() => setMenuOpen((v) => !v)} />
          <Pressable accessibilityRole="button" style={styles.textButton}>
            <Text style={text('regular', 16, 22.4)}>선택</Text>
          </Pressable>
        </View>
      </HeaderBar>

      <View style={[styles.body, tinted && { backgroundColor: colors.albumBg }]}>
        {photos && theme ? (
          tab === 'fourcut' ? (
            <FourCutMasonry items={fourCuts} />
          ) : theme === 'polaroid' ? (
            <PolaroidAlbum photos={plain} />
          ) : theme === 'film' ? (
            <FilmAlbum photos={plain} />
          ) : (
            <GridAlbum photos={plain} />
          )
        ) : null}
      </View>

      {menuOpen ? (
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

      <Fab
        icon={tab === 'fourcut' ? 'fourcut' : 'imageFab'}
        label={tab === 'fourcut' ? '네컷 올리기' : '사진 올리기'}
        onPress={() => {
          // TODO: expo-image-picker로 사진 선택 → 리사이즈·EXIF 제거 → 업로드 큐
        }}
      />
    </SafeAreaView>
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
          <Pressable accessibilityRole="button" style={styles.gridMonth}>
            <Text style={text('bold', 20, 28, colors.ink, { letterSpacing: -0.2 })}>{monthTitle(month.key)}</Text>
            <Icon name="chevronDownMd" size={15} />
          </Pressable>
          {groupBy(month.items, (p) => p.takenOn).map((day) => (
            <View key={day.key}>
              <Pressable accessibilityRole="button" style={styles.gridDay}>
                <Text style={text('medium', 13.5, 18.9, colors.text2)}>
                  {parse(day.key).getMonth() + 1}월 {parse(day.key).getDate()}일 {weekday(day.key)}
                </Text>
                <Icon name="chevronRightSm" size={13} />
              </Pressable>
              <View style={styles.grid}>
                {day.items.map((p) => (
                  <Pressable key={p.id} accessibilityRole="button" accessibilityLabel="사진 보기" style={{ width: cell, height: cell, backgroundColor: colors.surfaceAlt }}>
                    <Image source={p.source} style={StyleSheet.absoluteFill} contentFit="cover" />
                    {p.favorite ? <Icon name="starBadge" size={13} style={styles.star} /> : null}
                  </Pressable>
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
              <View key={p.id} style={[styles.polaroid, shadows.polaroid, { width: cardW }]}>
                <View style={{ width: photoW, height: photoW, backgroundColor: colors.photoBg }}>
                  <Image source={p.source} style={StyleSheet.absoluteFill} contentFit="cover" />
                  {/* 위시리스트를 이루며 찍은 사진 (128:346) */}
                  {p.wishId ? (
                    <View style={styles.wishBadge}>
                      <Icon name="checkBadge" size={10} />
                      <Text style={text('bold', 10, 14, colors.white)}>위시</Text>
                    </View>
                  ) : null}
                </View>
                <View style={styles.polaroidFoot}>
                  <Text numberOfLines={1} style={[text('pen', 16, 16, colors.handInk), { flexShrink: 1 }]}>
                    {fmt.dotMonthDay(p.takenOn)}
                    {p.caption ? ` ${p.caption}` : ''}
                  </Text>
                  {p.favorite ? <Icon name="starBadge" size={12} tint={colors.muted} /> : null}
                </View>
              </View>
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
                    {parse(day.key).getMonth() + 1}월 {parse(day.key).getDate()}일 {weekday(day.key)}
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
                                <>
                                  <Image source={cell.p.source} style={StyleSheet.absoluteFill} contentFit="cover" />
                                  <Text style={[text('monoSemiBold', 8.5, 11.9, colors.film.stamp, { letterSpacing: 0.51 }), styles.stamp]}>
                                    {fmt.filmStamp(day.key)}
                                  </Text>
                                </>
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
const FOURCUT_RATIO: Record<string, number> = { strip: 3, grid: 1.5, tall: 2.4, wide: 129 / 358 };

function FourCutMasonry({ items }: { items: Photo[] }) {
  const { width } = useWindowDimensions();
  const colW = (width - 32 - 28) / 3;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 96 }}>
      <View style={{ paddingTop: 10, paddingHorizontal: 16 }}>
        <Pressable accessibilityRole="button" style={styles.banner}>
          <Text style={[text('bold', 13, 18.2), { flex: 1 }]}>보관함에서 네컷으로 보이는 사진 4장을 찾았어요</Text>
          <Text style={text('regular', 13, 18.2, colors.gray)}>›</Text>
        </Pressable>
      </View>
      {groupBy(items, (p) => monthKey(p.takenOn)).map((month) => {
        const wide = month.items.filter((p) => p.fourCutLayout === 'wide');
        const rest = month.items.filter((p) => p.fourCutLayout !== 'wide');
        // 가장 짧은 열에 차례로 쌓는다
        const cols: Photo[][] = [[], [], []];
        const heights = [0, 0, 0];
        for (const p of rest) {
          const i = heights.indexOf(Math.min(...heights));
          cols[i].push(p);
          heights[i] += colW * FOURCUT_RATIO[p.fourCutLayout ?? 'grid'] + 35;
        }
        return (
          <View key={month.key}>
            <CountHeader title={monthTitle(month.key)} count={month.items.length} />
            {wide.map((p) => (
              <View key={p.id} style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 5 }}>
                <FourCut sources={sourcesNear(items, p)} layout="wide" width={width - 32} height={(width - 32) * FOURCUT_RATIO.wide} style={shadows.fourCut} />
                <Caption photo={p} />
              </View>
            ))}
            <View style={{ flexDirection: 'row', gap: 14, paddingHorizontal: 16 }}>
              {cols.map((col, ci) => (
                <View key={ci} style={{ width: colW, gap: 14 }}>
                  {col.map((p) => (
                    <View key={p.id} style={{ gap: 5 }}>
                      <FourCut
                        sources={sourcesNear(items, p)}
                        layout={p.fourCutLayout ?? 'grid'}
                        width={colW}
                        height={colW * FOURCUT_RATIO[p.fourCutLayout ?? 'grid']}
                        style={shadows.fourCut}
                      />
                      <Caption photo={p} />
                    </View>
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

/** 목업: 네컷 칸에 채울 사진 */
function sourcesNear(all: Photo[], p: Photo) {
  const i = all.indexOf(p);
  return [0, 1, 2, 3].map((k) => all[(i + k) % all.length].source);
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
  screen: { flex: 1, backgroundColor: colors.white },
  row: { flexDirection: 'row', alignItems: 'center' },
  textButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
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
  wishBadge: { position: 'absolute', left: 5, top: 5, flexDirection: 'row', alignItems: 'center', gap: 3, paddingLeft: 5, paddingRight: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(25,26,24,0.72)' },
  polaroidFoot: { height: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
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
