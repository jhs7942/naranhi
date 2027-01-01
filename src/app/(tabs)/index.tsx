import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { IconName } from '@/components/icons';
import { LeagueHomeRow } from '@/components/league/LeagueHomeRow';
import { Icon } from '@/components/ui';
import { useQuery } from '@/data/DataProvider';
import type { Couple, DateKey, DiaryEntry, Photo } from '@/data/types';
import { dayCount, fmt, today, weekday } from '@/lib/date';
import { pickMemory } from '@/lib/memory';
import { loadNews } from '@/lib/news';
import { colors, layout, shadows, text } from '@/theme/tokens';

type Demo = 'empty' | 'portrait' | 'landscape' | undefined;
type MemoryStyle = 'binder' | 'film';
type Size = { width: number; height: number };
const HOME_STYLE_KEY = 'naranhi.home.memoryStyle';

const FILM_SIDE = 10;
const FILM_TOP = 42;
const FILM_BOTTOM = 58;

/** 노트 속지 (피그마 341x477). 폭에 맞춰 커지고, 화면이 낮으면 높이만 줄어든다 */
const PAGE_RATIO = 477 / 341;
const PAGE_MIN_HEIGHT = 340;
const PAGE_LEFT = 34;
const PAGE_RIGHT = 21;
/** 날짜 줄 높이와 사진 흰 테두리 */
const PAGE_HEAD = 78;
const PRINT_BORDER = 5;
/** 사진 아래 여백, 글쓴이 줄, 글 한 줄, 속지 맨 아래 여백 */
const PRINT_GAP = 16;
const AUTHOR_HEIGHT = 28;
const LINE_HEIGHT = 26;
const PAGE_BOTTOM = 18;
/** 사진이 아무리 길어도 글 세 줄 자리는 남긴다 */
const MIN_LINES = 3;

export default function HomeScreen() {
  // ?demo=empty|portrait|landscape : 빈 화면 / 세로 사진 / 가로 사진 확인용
  const { demo } = useLocalSearchParams<{ demo?: Demo }>();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const now = today();

  // 이번에 보여 준 추억들. 마지막이 지금 화면에 있는 사진이다
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const { data, reload, refresh } = useQuery(async (r) => {
    const [couple, entries, photos] = await Promise.all([r.couple.getCouple(), r.diary.listEntries(), r.photos.listPhotos()]);
    // 다시 불러와도 보고 있던 사진은 그대로 둔다. 처음이거나 그 사진이 지워졌을 때만 새로 고른다
    const first = pickMemory(photos);
    setSeenIds((seen) => (photos.some((p) => p.id === seen.at(-1)) ? seen : first ? [first.id] : []));
    return { couple, entries, photos };
  });
  // 쓰기·글귀 쓰기에서 돌아오면 새 내용 반영
  useFocusEffect(useCallback(() => reload(), [reload]));

  // 종 아이콘의 안 읽은 표시. 홈 화면이 늦게 뜨지 않게 따로 불러온다
  const { data: hasNews, reload: reloadNews } = useQuery(async (r) => {
    const { news } = await loadNews(r, Date.now(), today());
    return news.some((n) => n.unread);
  });
  useFocusEffect(useCallback(() => reloadNews(), [reloadNews]));

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  // 사진첩의 테마와 별개로 홈에서 마지막으로 본 형식을 기억한다
  const [format, setFormat] = useState<MemoryStyle>();
  useEffect(() => {
    AsyncStorage.getItem(HOME_STYLE_KEY)
      .then((saved) => setFormat((current) => current ?? (saved === 'film' ? 'film' : 'binder')))
      .catch(() => setFormat((current) => current ?? 'binder'));
  }, []);
  const selectFormat = (next: MemoryStyle) => {
    setFormat(next);
    AsyncStorage.setItem(HOME_STYLE_KEY, next).catch(() => undefined);
  };

  // 보기 선택 줄 아래부터 떠 있는 탭 바 위까지 남은 공간
  const [area, setArea] = useState<Size>({ width: 0, height: 0 });

  const photos = data?.photos ?? [];
  const memory = demo ? findDemo(photos, demo) : photos.find((p) => p.id === seenIds.at(-1));
  const showAnother = () => {
    const next = pickMemory(photos, seenIds);
    if (!next) return;
    // 이미 본 사진이 나왔다면 한 바퀴를 다 돈 것이므로 기록을 새로 시작한다
    setSeenIds(seenIds.includes(next.id) ? [next.id] : [...seenIds, next.id]);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* 바탕이 어두운 홈에서만 상태바 글자를 밝게 한다 */}
      {focused ? <StatusBar style="light" /> : null}
      <Image source={require('@/assets/home/ground.jpg')} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={styles.header}>
        <View style={styles.brand}>
          <Text style={text('batangBold', 27, 36, colors.note.cream, { letterSpacing: -0.46 })}>나란히</Text>
          <Image source={require('@/assets/home/hearts.svg')} style={styles.hearts} />
        </View>
        <View style={styles.row}>
          <HeaderButton icon="noteBell" label={hasNews ? '알림, 안 읽은 소식 있음' : '알림'} dot={hasNews} onPress={() => router.push('/news')} />
          <HeaderButton icon="noteSettings" label="설정" onPress={() => router.push('/settings')} />
        </View>
      </View>

      <View style={styles.views}>
        <View style={[styles.row, { gap: 20 }]} accessibilityRole="radiogroup" accessibilityLabel="추억 보기">
          <ViewOption icon="noteBinder" label="바인더" checked={format === 'binder'} onPress={() => selectFormat('binder')} />
          <ViewOption icon="noteFilm" label="필름" checked={format === 'film'} onPress={() => selectFormat('film')} />
        </View>
        {memory ? (
          <Pressable accessibilityRole="button" onPress={showAnother} style={({ pressed }) => [styles.view, pressed && { opacity: 0.6 }]}>
            <Icon name="noteShuffle" size={17} tint={colors.note.creamDim} />
            <Text style={text('regular', 13, 20, colors.note.creamDim)}>다른 추억</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingBottom: Math.max(insets.bottom, layout.noteBarGap) + layout.noteBarHeight + 12 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.note.creamDim} />}>
        <View style={styles.area} onLayout={(e) => setArea({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
          {/* 띄워 두어야 카드 크기가 위에서 잰 공간을 바꾸지 않는다 */}
          {data && format && area.width > 0 ? (
            <View style={[StyleSheet.absoluteFill, styles.center]}>
              {!memory ? (
                <EmptyPage area={area} couple={data.couple} now={now} />
              ) : format === 'film' ? (
                <FilmCard area={area} photo={memory} couple={data.couple} />
              ) : (
                <MemoryPage area={area} photo={memory} couple={data.couple} entry={data.entries.find((e) => e.body && e.photoIds.includes(memory.id))} />
              )}
            </View>
          ) : null}
        </View>
        <LeagueHomeRow />
      </ScrollView>
    </View>
  );
}

function findDemo(photos: Photo[], demo: Demo): Photo | undefined {
  if (demo === 'empty') return undefined;
  return photos.find((p) => p.kind === 'photo' && (demo === 'portrait' ? p.height > p.width : p.width > p.height));
}

function HeaderButton({ icon, label, dot, onPress }: { icon: IconName; label: string; dot?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.headerButton, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={22} />
      {dot ? <View style={styles.newsDot} /> : null}
    </Pressable>
  );
}

function ViewOption({ icon, label, checked, onPress }: { icon: IconName; label: string; checked: boolean; onPress: () => void }) {
  const color = checked ? colors.note.cream : colors.note.creamDim;
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked }} onPress={onPress} style={styles.view}>
      <Icon name={icon} size={18} tint={color} />
      <Text style={text(checked ? 'bold' : 'medium', 15, 23, color)}>{label}</Text>
      {checked ? <View style={styles.viewLine} /> : null}
    </Pressable>
  );
}

function pageSize(area: Size): Size {
  const width = Math.min(area.width - 49, 420);
  return { width, height: Math.max(PAGE_MIN_HEIGHT, Math.min(width * PAGE_RATIO, area.height - 16)) };
}

/** 크림색 속지 한 장과 날짜 줄. 뒤에 종이 두 장이 살짝 비껴 보인다 */
function NotePage({ area, date, dayNo, children }: { area: Size; date: DateKey; dayNo?: number; children: ReactNode }) {
  const size = pageSize(area);
  return (
    // 남는 세로 공간은 위보다 아래에 더 둔다 (피그마 위 44, 아래 111)
    <View style={[size, { marginTop: Math.max(0, (area.height - size.height) * 0.28) }]}>
      <View style={[styles.leaf, styles.leafBack]} />
      <View style={[styles.leaf, styles.leafFront]} />
      <View style={styles.page}>
        <Image source={require('@/assets/home/paper.jpg')} style={StyleSheet.absoluteFill} contentFit="cover" />
        <View style={styles.binding} />
        <View style={styles.pageHead}>
          <View style={[styles.row, { gap: 11 }]}>
            <Text style={text('batang', 40, 48, colors.note.ink, { letterSpacing: -1.6 })}>{fmt.dotMonthDay(date)}</Text>
            <View>
              <Text style={text('batang', 13, 18, colors.note.inkSoft)}>{date.slice(0, 4)}년</Text>
              <Text style={text('batangBold', 13, 18, colors.note.ink)}>{weekday(date)}요일</Text>
            </View>
          </View>
          {dayNo === undefined ? null : (
            <View style={styles.stamp}>
              <Image source={require('@/assets/home/stamp.svg')} style={StyleSheet.absoluteFill} contentFit="fill" />
              <Icon name="noteHeart" size={15} tint={colors.note.stamp} />
              <Text style={text('bold', 13, 16, colors.note.stamp, { letterSpacing: -0.06 })}>{dayNo}일째</Text>
            </View>
          )}
        </View>
        {children}
      </View>
    </View>
  );
}

/** 사진 한 장과 그날의 글. 글이 없는 사진이면 글귀를, 글귀도 없으면 글쓰기를 보여 준다 */
function MemoryPage({ area, photo, couple, entry }: { area: Size; photo: Photo; couple: Couple; entry?: DiaryEntry }) {
  const { fontScale } = useWindowDimensions();
  const page = pageSize(area);
  const lineHeight = LINE_HEIGHT * fontScale;
  const authorHeight = entry ? AUTHOR_HEIGHT * fontScale : 0;
  const boxW = page.width - PAGE_LEFT - PAGE_RIGHT;
  // 날짜 줄과 사진 아래 여백을 뺀 높이를 사진과 글이 나눠 쓴다
  const room = page.height - PAGE_HEAD - PRINT_BORDER * 2 - PRINT_GAP - authorHeight - PAGE_BOTTOM;
  // 원본 비율을 지키면서 들어가는 가장 큰 크기로 맞춘다
  const scale = Math.max(0, Math.min((boxW - PRINT_BORDER * 2) / photo.width, (room - lineHeight * MIN_LINES) / photo.height));
  const photoW = Math.floor(photo.width * scale);
  const photoH = Math.floor(photo.height * scale);
  const lines = Math.max(1, Math.floor((room - photoH) / lineHeight));
  const dayNo = dayCount(couple.startDate, photo.takenOn);
  const author = entry && couple.members.find((m) => m.id === entry.authorId);
  const words = entry?.body ?? photo.caption;

  return (
    <NotePage area={area} date={photo.takenOn} dayNo={dayNo}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${dayNo === undefined ? '' : dayNo + '일째, '}${fmt.monthDayW(photo.takenOn)} 기록 보기`}
        onPress={() => router.push({ pathname: '/record/[date]', params: { date: photo.takenOn } })}>
        <View style={styles.print}>
          <Image source={photo.source} style={{ width: photoW, height: photoH }} contentFit="cover" />
          <Image source={require('@/assets/home/tape.jpg')} style={styles.tape} contentFit="cover" />
        </View>
        {entry ? (
          <View style={[styles.row, { height: authorHeight, gap: 6 }]}>
            <View style={[styles.authorDot, { backgroundColor: colors.note[entry.authorId] }]} />
            {author ? <Text style={text('bold', 13, 20, colors.note.ink)}>{author.name}</Text> : null}
            <Text style={text('regular', 12, 18, colors.note.inkSoft)}>{fmt.time(entry.createdAt)}</Text>
          </View>
        ) : null}
        {words ? (
          <Text numberOfLines={lines} lineBreakStrategyIOS="hangul-word" style={text('batang', 16, LINE_HEIGHT, colors.note.ink)}>
            {words}
          </Text>
        ) : null}
      </Pressable>
      {words ? null : <WriteCaption photo={photo} color={colors.note.inkSoft} />}
    </NotePage>
  );
}

function WriteCaption({ photo, color }: { photo: Photo; color: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="사진에 글쓰기"
      hitSlop={12}
      onPress={() => router.push({ pathname: '/photo-caption', params: { photoId: photo.id } })}
      style={[styles.row, { gap: 8 }]}>
      <Icon name="notePencil" size={15} tint={color} />
      <Text style={text('batang', 16, LINE_HEIGHT, color)}>글쓰기</Text>
    </Pressable>
  );
}

function EmptyPage({ area, couple, now }: { area: Size; couple: Couple; now: DateKey }) {
  return (
    <NotePage area={area} date={now} dayNo={dayCount(couple.startDate, now)}>
      <View style={styles.empty}>
        <Text style={text('batangBold', 20, 30, colors.note.ink)}>아직은 빈 일기장이에요</Text>
        <Text style={text('batang', 15, 25, colors.note.inkSoft, { textAlign: 'center' })}>{'우리 사진 한 장부터\n남겨볼까요?'}</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/compose')} style={({ pressed }) => [styles.firstButton, pressed && { opacity: 0.8 }]}>
          <Text style={text('bold', 14, 20, colors.note.cream)}>첫 사진 남기기</Text>
        </Pressable>
      </View>
    </NotePage>
  );
}

function FilmPerforations({ width }: { width: number }) {
  return (
    <View style={styles.perforations}>
      {Array.from({ length: Math.floor(width / 20) }, (_, i) => <View key={i} style={styles.perforation} />)}
    </View>
  );
}

function FilmCard({ area, photo, couple }: { area: Size; photo: Photo; couple: Couple }) {
  const scale = Math.max(0, Math.min((area.width - 40 - FILM_SIDE * 2) / photo.width, (area.height - 20 - FILM_TOP - FILM_BOTTOM) / photo.height));
  const photoW = Math.floor(photo.width * scale);
  const photoH = Math.floor(photo.height * scale);
  const dayNo = dayCount(couple.startDate, photo.takenOn);
  return (
    <View style={[styles.film, { width: photoW + FILM_SIDE * 2, marginTop: Math.max(0, (area.height - photoH - FILM_TOP - FILM_BOTTOM) / 2) }]}>
      <View style={styles.filmTop}>
        <FilmPerforations width={photoW} />
        <View style={styles.filmLabel}>
          <Text numberOfLines={1} style={text('monoMedium', 10, 15, colors.film.label, { letterSpacing: 1.3, flexShrink: 1 })}>
            {photoW < 160 ? '400' : 'NARANHI 400'}
          </Text>
          <Text style={text('monoSemiBold', 12, 16, colors.film.stamp)}>{fmt.filmLabel(photo.takenOn)}</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${dayNo === undefined ? '' : dayNo + '일째, '}${fmt.monthDayW(photo.takenOn)} 기록 보기`}
        onPress={() => router.push({ pathname: '/record/[date]', params: { date: photo.takenOn } })}>
        <Image source={photo.source} style={{ width: photoW, height: photoH }} contentFit="cover" />
      </Pressable>
      <View style={styles.filmBottom}>
        {photo.caption ? (
          <Text numberOfLines={1} style={text('pen', 19, 24, colors.white, { flex: 1 })}>
            {photo.caption}
          </Text>
        ) : (
          <WriteCaption photo={photo} color={colors.film.sprocket} />
        )}
        {dayNo === undefined ? null : <Text style={text('medium', 13, 19, colors.film.label)}>{dayNo}일째</Text>}
      </View>
      <FilmPerforations width={photoW} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.note.ground },
  row: { flexDirection: 'row', alignItems: 'center' },
  header: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 23, paddingRight: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hearts: { width: 35, height: 25, marginTop: 6, transform: [{ rotate: '-9deg' }] },
  headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  newsDot: { position: 'absolute', top: 10, right: 10, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.note.dot },
  views: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 23 },
  view: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 6 },
  viewLine: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: colors.note.cream },
  // 휴대폰을 눕혀 공간이 거의 없으면 이 높이를 지키고 화면을 밀어서 본다
  area: { flexGrow: 1, minHeight: PAGE_MIN_HEIGHT + 16 },
  center: { alignItems: 'center' },
  leaf: { position: 'absolute', borderTopLeftRadius: 2, borderBottomLeftRadius: 2, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  leafBack: { top: 5, right: -3, bottom: -7, left: 2, backgroundColor: colors.note.leafBack, transform: [{ rotate: '0.6deg' }], boxShadow: '1px 10px 19px rgba(8,3,0,0.6)' },
  leafFront: { top: 2, right: -1, bottom: -4, left: 0, backgroundColor: colors.note.leaf, transform: [{ rotate: '-0.55deg' }], boxShadow: '0px 1px 3px rgba(25,14,9,0.42)' },
  page: {
    flex: 1,
    overflow: 'hidden',
    paddingLeft: PAGE_LEFT,
    paddingRight: PAGE_RIGHT,
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: colors.note.page,
  },
  binding: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 13, backgroundImage: 'linear-gradient(to right, rgba(107,80,37,0.34), rgba(107,80,37,0))' },
  pageHead: { height: PAGE_HEAD, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stamp: { width: 92, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, transform: [{ rotate: '-8deg' }] },
  print: {
    alignSelf: 'center',
    padding: PRINT_BORDER,
    marginBottom: PRINT_GAP,
    backgroundColor: colors.note.print,
    transform: [{ rotate: '-1deg' }],
    boxShadow: '1px 5px 10px rgba(50,26,12,0.14), 0px 2px 4px rgba(56,36,15,0.22)',
  },
  tape: { position: 'absolute', top: -10, left: '50%', marginLeft: -40, width: 80, height: 20, opacity: 0.8, transform: [{ rotate: '3deg' }] },
  authorDot: { width: 7, height: 7, borderRadius: 4 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingRight: PAGE_LEFT - PAGE_RIGHT, paddingBottom: PAGE_HEAD / 2 },
  firstButton: { height: 46, marginTop: 14, paddingHorizontal: 22, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.note.buttonInk },
  film: { paddingHorizontal: FILM_SIDE, backgroundColor: colors.film.strip, borderRadius: 3, ...shadows.film },
  filmTop: { height: FILM_TOP },
  filmLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, flex: 1, paddingBottom: 4 },
  filmBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, height: FILM_BOTTOM - 20 },
  perforations: { height: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  perforation: { width: 10, height: 7, borderRadius: 1.5, backgroundColor: colors.film.sprocket },
});
