import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BURST_MS, BURST_SIZE, SentHeartBurst } from '@/components/SentHeartBurst';
import { Icon, IconButton } from '@/components/ui';
import { useQuery } from '@/data/DataProvider';
import type { Couple, DateKey, Photo, ScheduleEvent } from '@/data/types';
import { dayCount, dDay, fmt, today } from '@/lib/date';
import { pickMemory } from '@/lib/memory';
import { buildNews } from '@/lib/news';
import { useSendMiss } from '@/lib/useSendMiss';
import { colors, shadows, text } from '@/theme/tokens';

type Demo = 'empty' | 'portrait' | 'landscape' | undefined;
type MemoryStyle = 'polaroid' | 'film';
const HOME_STYLE_KEY = 'naranhi.home.memoryStyle';

/** '보고 싶어' 말풍선이 D-day 아래 12만큼 겹쳐 나온다 */
const POPOVER_OVERLAP = 12;
/** 보낸 하트의 가운데 위치: 오른쪽에서 64.5, 말풍선 자리 위쪽에서 24.5 (피그마 49 크기 하트 기준) */
const HEART_RIGHT = 64.5;
const HEART_TOP = 24.5;
/** 폴라로이드 흰 테두리: 위와 양옆, 글귀가 들어가는 아래 */
const FRAME = 14;
const FRAME_BOTTOM = 72;
const FILM_TOP = 42;
const FILM_BOTTOM = 58;

export default function HomeScreen() {
  // ?demo=empty|portrait|landscape : 피그마 화면별(홈 1 / 세로 사진 / 가로 사진) 확인용
  const { demo } = useLocalSearchParams<{ demo?: Demo }>();
  const [sendMiss] = useSendMiss();
  const now = today();

  // 이번에 보여 준 추억들. 마지막이 지금 화면에 있는 사진이다
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const { data, reload, refresh } = useQuery(async (r) => {
    const [couple, events, photos] = await Promise.all([r.couple.getCouple(), r.schedule.listEvents(), r.photos.listPhotos()]);
    // 다시 불러와도 보고 있던 사진은 그대로 둔다. 처음이거나 그 사진이 지워졌을 때만 새로 고른다
    const first = pickMemory(photos);
    setSeenIds((seen) => (photos.some((p) => p.id === seen.at(-1)) ? seen : first ? [first.id] : []));
    return { couple, events, photos };
  });
  // 한줄쓰기·일정 추가에서 돌아오면 새 내용 반영
  useFocusEffect(useCallback(() => reload(), [reload]));

  // 종 아이콘의 안 읽은 표시. 홈 화면이 늦게 뜨지 않게 따로 불러온다
  const { data: hasNews, reload: reloadNews } = useQuery(async (r) => {
    const [couple, events, entries, notices, notify, read] = await Promise.all([
      r.couple.getCouple(),
      r.schedule.listEvents(),
      r.diary.listEntries(),
      r.notices.listNotices(),
      r.settings.getNotify(),
      r.settings.getNewsRead(),
    ]);
    return buildNews({ couple, events, entries, notices, notify, read, now: Date.now() }).some((n) => n.unread);
  });
  useFocusEffect(useCallback(() => reloadNews(), [reloadNews]));

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const [showEgg, setShowEgg] = useState(false);
  const [ddayHeight, setDdayHeight] = useState(0);
  const [showHeart, setShowHeart] = useState(false);
  useEffect(() => {
    if (!showHeart) return;
    const timer = setTimeout(() => setShowHeart(false), BURST_MS);
    return () => clearTimeout(timer);
  }, [showHeart]);

  if (!data) return <SafeAreaView edges={['top']} style={styles.screen} />;
  const { couple, events, photos } = data;
  const memory = demo ? findDemo(photos, demo) : photos.find((p) => p.id === seenIds.at(-1));
  // 여러 날 일정은 마지막 날까지 '다음 만남'으로 본다
  const nextMeet = events.find((e) => e.kind === 'meet' && (e.endDate ?? e.date) >= now);

  const showAnother = () => {
    const next = pickMemory(photos, seenIds);
    if (!next) return;
    // 이미 본 사진이 나왔다면 한 바퀴를 다 돈 것이므로 기록을 새로 시작한다
    setSeenIds(seenIds.includes(next.id) ? [next.id] : [...seenIds, next.id]);
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.header}>
        <Text style={text('medium', 15, 21, colors.text2)}>{fmt.longDay(now)}</Text>
        <View style={styles.headerIcons}>
          <View>
            <IconButton icon="bell" label={hasNews ? '알림, 안 읽은 소식 있음' : '알림'} box={24} onPress={() => router.push('/news')} />
            {hasNews ? <View style={styles.newsDot} /> : null}
          </View>
          <IconButton icon="settings" label="설정" box={24} onPress={() => router.push('/settings')} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.gray} />}>
        <View style={{ zIndex: 2 }} onLayout={(e) => setDdayHeight(e.nativeEvent.layout.height)}>
          <DDaySection count={dayCount(couple.startDate, now)} nextMeet={nextMeet} today={now} onPressMeet={() => setShowEgg((v) => !v)} />
        </View>

        {memory ? <MemorySection photo={memory} couple={couple} onShuffle={showAnother} /> : <EmptyMemory />}

        {/* 말풍선 바깥을 누르면 닫힌다. 말풍선보다 아래에 깔아야 말풍선을 누를 수 있다 */}
        {showEgg ? <Pressable accessibilityLabel="닫기" style={[StyleSheet.absoluteFill, styles.popoverBackdrop]} onPress={() => setShowEgg(false)} /> : null}
        {showEgg ? (
          <MissYouPopover
            top={ddayHeight - POPOVER_OVERLAP}
            onSend={async () => {
              setShowEgg(false);
              if (await sendMiss()) setShowHeart(true);
            }}
          />
        ) : null}
        {showHeart ? (
          // 하트 효과 상자의 한가운데가 원래 하트 자리에 오도록 놓는다
          <View style={[styles.sentHeart, { right: HEART_RIGHT - BURST_SIZE / 2, top: ddayHeight - POPOVER_OVERLAP + HEART_TOP - BURST_SIZE / 2 }]}>
            <SentHeartBurst />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function findDemo(photos: Photo[], demo: Demo): Photo | undefined {
  if (demo === 'empty') return undefined;
  return photos.find((p) => p.kind === 'photo' && (demo === 'portrait' ? p.height > p.width : p.width > p.height));
}

function DDaySection({ count, nextMeet, today: now, onPressMeet }: { count?: number; nextMeet?: ScheduleEvent; today: DateKey; onPressMeet: () => void }) {
  return (
    <View style={styles.ddaySection}>
      {/* 처음 만난 날을 아직 정하지 않았으면 날수를 보여 주지 않는다 */}
      <View style={[styles.count, count === undefined && { opacity: 0 }]}>
        <Text style={text('bold', 54, 54, colors.ink, { letterSpacing: -1.89 })}>{count ?? 0}</Text>
        <Text style={[text('bold', 19, 26.6), { marginLeft: 3, marginBottom: -1 }]}>일째</Text>
      </View>
      {nextMeet ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`다음 만남 ${nextMeet.title}`} onPress={onPressMeet} style={[styles.meet, styles.meetWithPlan]}>
          <View style={styles.meetTitle}>
            {/* 제목이 길면 제목만 줄이고 D-day는 항상 보여 준다 */}
            <Text numberOfLines={1} style={[text('bold', 16, 22), { flexShrink: 1 }]}>
              {nextMeet.title}
            </Text>
            <Text style={text('bold', 24, 30, colors.ink, { letterSpacing: -0.48 })}>{nextMeet.date <= now ? 'D-day' : dDay(now, nextMeet.date)}</Text>
          </View>
          <Text style={text('regular', 13, 16.25, colors.text2)}>{fmt.monthDayW(nextMeet.date)}</Text>
        </Pressable>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="다음 만남 정하기" onPress={() => router.push('/schedule')} style={styles.meet}>
          <Text style={text('regular', 12.5, 15.625, colors.gray)}>다음 만남</Text>
          <Text style={text('bold', 18, 28.8, colors.text2, { letterSpacing: -0.36 })}>정하기</Text>
        </Pressable>
      )}
    </View>
  );
}

/** D-2를 누르면 나오는 이스터에그 (68:5) */
function MissYouPopover({ top, onSend }: { top: number; onSend: () => void }) {
  return (
    <View style={[styles.popover, { top }]}>
      <Image source={require('@/assets/figma/popover-pointer.svg')} style={styles.pointer} />
      <Pressable accessibilityRole="button" onPress={onSend} style={[styles.missYou, shadows.popover]}>
        <Icon name="heart" size={18} />
        <Text style={text('bold', 15, undefined, colors.white)}>보고 싶어</Text>
      </Pressable>
    </View>
  );
}

function ShufflePill({ onPress, disabled }: { onPress?: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.pill, disabled && { opacity: 0.6 }]}>
      <Icon name={disabled ? 'refreshMuted' : 'refresh'} size={15} />
      <Text style={text('medium', 12.5, 17.5, disabled ? colors.gray : colors.text2)}>다른 추억</Text>
    </Pressable>
  );
}

function FilmPerforations({ width }: { width: number }) {
  return (
    <View style={styles.perforations}>
      {Array.from({ length: Math.floor(width / 20) }, (_, i) => <View key={i} style={styles.perforation} />)}
    </View>
  );
}

function MemorySection({ photo, couple, onShuffle }: { photo: Photo; couple: Couple; onShuffle: () => void }) {
  // 사진첩의 테마와 별개로 홈에서 마지막으로 본 형식을 기억한다.
  const [format, setFormat] = useState<MemoryStyle>();
  useEffect(() => {
    AsyncStorage.getItem(HOME_STYLE_KEY)
      .then((saved) => setFormat((current) => current ?? (saved === 'film' ? 'film' : 'polaroid')))
      .catch(() => setFormat((current) => current ?? 'polaroid'));
  }, []);
  const selectFormat = (next: MemoryStyle) => {
    setFormat(next);
    AsyncStorage.setItem(HOME_STYLE_KEY, next).catch(() => undefined);
  };
  const film = format === 'film';
  const inset = film ? 10 : FRAME;
  const top = film ? FILM_TOP : FRAME;
  const bottom = film ? FILM_BOTTOM : FRAME_BOTTOM;
  // '다른 추억' 아래부터 하단 탭 위까지 남은 공간
  const [area, setArea] = useState({ width: 0, height: 0 });
  // 원본 비율을 지키면서 남은 공간에 들어가는 가장 큰 크기로 맞춘다
  const scale = Math.max(0, Math.min((area.width - inset * 2) / photo.width, (area.height - top - bottom) / photo.height));
  const photoW = Math.floor(photo.width * scale);
  const photoH = Math.floor(photo.height * scale);
  const dayNo = dayCount(couple.startDate, photo.takenOn);
  const dateLabel = fmt.monthDayW(photo.takenOn);

  return (
    <View style={[styles.memorySection, { flexGrow: 1 }]}>
      <View style={styles.memoryHead}>
        <View style={styles.formats} accessibilityRole="radiogroup" accessibilityLabel="추억 사진 형식">
          <Pressable accessibilityRole="radio" accessibilityState={{ checked: !film }} onPress={() => selectFormat('polaroid')} hitSlop={6}>
            <Text style={text(film ? 'regular' : 'bold', 13, 20, film ? colors.gray : colors.ink)}>폴라로이드</Text>
          </Pressable>
          <View style={styles.formatDivider} />
          <Pressable accessibilityRole="radio" accessibilityState={{ checked: film }} onPress={() => selectFormat('film')} hitSlop={6}>
            <Text style={text(film ? 'bold' : 'regular', 13, 20, film ? colors.ink : colors.gray)}>필름</Text>
          </Pressable>
        </View>
        <ShufflePill onPress={onShuffle} />
      </View>
      <View style={styles.memoryArea} onLayout={(e) => setArea({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
        {/* 카드를 띄워 두어야 카드 크기가 위에서 잰 공간을 바꾸지 않는다 */}
        <View style={[StyleSheet.absoluteFill, styles.memoryCenter]}>
          {photoW > 0 && format ? (
            <View style={[film ? styles.film : styles.polaroid, { width: photoW + inset * 2, paddingHorizontal: inset }]}>
              {film ? (
                <View style={styles.filmTop}>
                  <FilmPerforations width={photoW} />
                  <View style={styles.filmLabel}>
                    <Text numberOfLines={1} style={text('monoMedium', 10, 15, colors.film.label, { letterSpacing: 1.3, flexShrink: 1 })}>
                      {photoW < 160 ? '400' : 'NARANHI 400'}
                    </Text>
                    <Text style={text('monoSemiBold', 12, 16, colors.film.stamp)}>{fmt.filmLabel(photo.takenOn)}</Text>
                  </View>
                </View>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${dayNo === undefined ? '' : dayNo + '일째, '}${dateLabel} 기록 보기`}
                onPress={() => router.push({ pathname: '/record/[date]', params: { date: photo.takenOn } })}
                style={[styles.memoryPhoto, { width: photoW, height: photoH }]}>
                <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" />
                {film ? null : (
                  <View pointerEvents="none" style={styles.handLabel}>
                    <Image source={require('@/assets/icons/memory-date-shade.svg')} style={styles.dateShade} contentFit="fill" />
                    {dayNo === undefined ? null : <Text style={[text('pen', 27, 29, colors.white), styles.handShadow]}>{dayNo}일째</Text>}
                    <Text style={[text('pen', 21, 23, colors.white), styles.handShadow]}>{dateLabel}</Text>
                  </View>
                )}
              </Pressable>
              <View style={film ? styles.filmBottom : styles.polaroidBottom}>
                {photo.caption ? (
                  <Text numberOfLines={1} style={text('pen', 19, 24, film ? colors.white : colors.ink, { flex: 1, textAlign: film ? 'left' : 'center' })}>
                    {photo.caption}
                  </Text>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="사진에 글쓰기"
                    hitSlop={12}
                    onPress={() => router.push({ pathname: '/photo-caption', params: { photoId: photo.id } })}
                    style={[styles.writeRow, !film && { marginLeft: 8 }]}>
                    <Icon name="pencil" size={14} tint={film ? colors.film.sprocket : undefined} />
                    <Text style={text('pen', 19, 24, film ? colors.film.sprocket : colors.muted)}>글쓰기</Text>
                  </Pressable>
                )}
                {film && dayNo !== undefined ? <Text style={text('medium', 13, 19, colors.film.label)}>{dayNo}일째</Text> : null}
              </View>
              {film ? <FilmPerforations width={photoW} /> : null}
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function EmptyMemory() {
  return (
    <View style={styles.memorySection}>
      <View style={styles.memoryHead}>
        <Text style={text('bold', 13, 18.2, colors.text2)}>그때 우리</Text>
        <ShufflePill disabled />
      </View>
      <View style={styles.emptyCard}>
        <View style={styles.stack}>
          <View style={[styles.stackCard, { left: 4, transform: [{ rotate: '-12deg' }] }]} />
          <View style={[styles.stackCard, { left: 36, transform: [{ rotate: '11deg' }] }]} />
          <View style={[styles.stackCard, styles.stackFront]}>
            <Icon name="imageSmall" size={18} />
          </View>
        </View>
        <Text style={text('bold', 15.5, 21.7, colors.ink, { textAlign: 'center' })}>아직은 빈 일기장이에요</Text>
        <Text style={[text('regular', 13, 20.15, colors.gray, { textAlign: 'center' }), { paddingTop: 6, paddingBottom: 14 }]}>
          {'우리 사진 한 장부터\n남겨볼까요?'}
        </Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/compose')} style={styles.primaryButton}>
          <Icon name="imageWhite" size={18} />
          <Text style={text('bold', 14, 19.6, colors.white)}>첫 사진 남기기</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 12 },
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  newsDot: { position: 'absolute', top: 0, right: 0, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.red, pointerEvents: 'none' },
  sentHeart: { position: 'absolute', zIndex: 3, pointerEvents: 'none' },
  ddaySection: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingTop: 4, paddingBottom: 18, paddingHorizontal: 20 },
  count: { flexDirection: 'row', alignItems: 'flex-end' },
  meet: { alignItems: 'flex-end', paddingTop: 4, paddingBottom: 3, paddingLeft: 12, borderRadius: 10, flexShrink: 1 },
  meetWithPlan: { paddingTop: 20 },
  meetTitle: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, maxWidth: '100%' },
  popover: { position: 'absolute', right: 14, zIndex: 2, alignItems: 'flex-end' },
  popoverBackdrop: { zIndex: 1 },
  pointer: { width: 16, height: 8, marginRight: 18 },
  missYou: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.ink,
    borderRadius: 999,
    paddingLeft: 16,
    paddingRight: 18,
    paddingVertical: 12,
    marginTop: -1,
  },
  memorySection: { paddingTop: 6, paddingBottom: 4, paddingHorizontal: 20 },
  memoryHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  // 휴대폰을 눕혀 공간이 거의 없으면 이 높이를 지키고 화면을 밀어서 본다
  memoryArea: { flexGrow: 1, minHeight: 260 },
  memoryCenter: { alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  formats: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  formatDivider: { width: 1, height: 11, backgroundColor: colors.dashed },
  polaroid: { backgroundColor: colors.white, borderRadius: 4, paddingTop: FRAME, ...shadows.card },
  memoryPhoto: { borderRadius: 1, overflow: 'hidden' },
  handLabel: { position: 'absolute', left: 14, top: 12 },
  dateShade: { position: 'absolute', left: -14, right: -120, top: -12, bottom: -82 },
  handShadow: { textShadowColor: 'rgba(0,0,0,0.65)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  polaroidBottom: { height: FRAME_BOTTOM, flexDirection: 'row', alignItems: 'center' },
  writeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  film: { backgroundColor: colors.film.strip, borderRadius: 3, ...shadows.film },
  filmTop: { height: FILM_TOP },
  filmLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, flex: 1, paddingBottom: 4 },
  filmBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, height: FILM_BOTTOM - 20 },
  perforations: { height: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  perforation: { width: 10, height: 7, borderRadius: 1.5, backgroundColor: colors.film.sprocket },
  emptyCard: {
    height: 236,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.dashed,
  },
  stack: { width: 86, height: 62, marginBottom: 14 },
  stackCard: { position: 'absolute', top: 2, width: 46, height: 56, borderRadius: 5, backgroundColor: colors.paper, boxShadow: '0px 2px 6px rgba(40,36,30,0.12)' },
  stackFront: { left: 20, top: 0, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 2px 3px rgba(40,36,30,0.12)' },
  primaryButton: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.ink },
});
