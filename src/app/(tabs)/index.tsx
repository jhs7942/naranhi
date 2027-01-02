import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { IconName } from '@/components/icons';
import { PhotoImage } from '@/components/PhotoImage';
import { HomeLeague } from '@/components/home/HomeLeague';
import { HOME_LINE_HEIGHT, HomeLine } from '@/components/home/HomeLine';
import { HomeQuiz } from '@/components/home/HomeQuiz';
import { LeagueGate } from '@/components/league/LeagueGate';
import { DayTicket, PaperCard, Tape } from '@/components/paper';
import { Icon } from '@/components/ui';
import { Waiting } from '@/components/Waiting';
import { useQuery } from '@/data/DataProvider';
import { readQuizRecords } from '@/data/quizRecords';
import type { Couple, DateKey, DiaryEntry, Photo, ScheduleEvent } from '@/data/types';
import { nextConnectStep } from '@/lib/connectFlow';
import { dayCount, fmt, eventDDay, nextMeet, today, todayInKorea, weekday } from '@/lib/date';
import { pickMemory } from '@/lib/memory';
import { loadNews } from '@/lib/news';
import { remainingQuestions } from '@/lib/quiz';
import { colors, layout, shadows, text } from '@/theme/tokens';

type Demo = 'empty' | 'portrait' | 'landscape' | 'join' | undefined;
type MemoryStyle = 'binder' | 'film';
type Size = { width: number; height: number };
const HOME_STYLE_KEY = 'naranhi.home.memoryStyle';
/** 퀴즈를 이만큼 기다려도 못 읽으면 추억을 먼저 보여 준다 */
const QUIZ_WAIT = 5000;

/** 필름 양옆의 구멍 띠 */
const FILM_EDGE = 46;

/** 노트 속지. 피그마(341x477)보다 조금 길게 해 사진을 키운다. 폭에 맞춰 커지고, 화면이 낮으면 높이만 줄어든다 */
const PAGE_RATIO = 520 / 341;
const PAGE_MIN_HEIGHT = 340;
const PAGE_LEFT = 25;
const PAGE_RIGHT = 15;
/** 날짜 줄 높이와 사진 흰 테두리 */
const PAGE_HEAD = 72;
const PRINT_BORDER = 5;
/** 사진 아래 여백, 글쓴이 줄, 글 한 줄, 속지 맨 아래 여백 */
const PRINT_GAP = 13;
const AUTHOR_HEIGHT = 28;
const LINE_HEIGHT = 26;
const PAGE_BOTTOM = 14;
const FONT_SIZE = 16;
/** 사진이 아무리 길어도 글 두 줄 자리는 남긴다. 글이 더 짧으면 그만큼만 남긴다 */
const MIN_LINES = 2;

/** 오늘의 퀴즈를 먼저 내고, 다 풀었거나 낼 문제가 없으면 추억(노트, 필름)을 보여 준다 */
export default function HomeScreen() {
  // ?demo=empty|portrait|landscape : 퀴즈를 건너뛴 빈 화면 / 세로 사진 / 가로 사진. join : 리그 쪽 고르기
  const { demo } = useLocalSearchParams<{ demo?: Demo }>();
  const insets = useSafeAreaInsets();
  const now = today();
  /** 떠 있는 탭 바가 가리는 높이 */
  const barSpace = Math.max(insets.bottom, layout.noteBarGap) + layout.noteBarHeight + 12;

  // 이번에 보여 준 추억들. 마지막이 지금 화면에 있는 사진이다
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const { data, error, reload, refresh } = useQuery(async (r) => {
    const records = await readQuizRecords(r);
    const { photos, events } = records;
    // 다시 불러와도 보고 있던 사진은 그대로 둔다. 처음이거나 그 사진이 지워졌을 때만 새로 고른다
    const first = pickMemory(photos);
    setSeenIds((seen) => (photos.some((p) => p.id === seen.at(-1)) ? seen : first ? [first.id] : []));
    return { records, couple: records.couple, entries: records.entries, photos, meet: nextMeet(events, today()) };
  });
  // 쓰기·글귀 쓰기에서 돌아오면 새 내용 반영
  useFocusEffect(useCallback(() => reload(), [reload]));

  const quiz = useQuery(async (r) => {
    const day = todayInKorea();
    return { day, quiz: await within(QUIZ_WAIT, r.quiz.getDay(day)) };
  });
  const { reload: reloadQuiz } = quiz;
  useFocusEffect(useCallback(() => reloadQuiz(), [reloadQuiz]));
  /** 방금 푼 날. 다 풀어도 결과를 접을 때까지 퀴즈를 보여 준다 */
  const [solvingDay, setSolvingDay] = useState<DateKey>();
  /** 채점이 안 돼 퀴즈를 미뤘다. 당겨서 새로고침하거나 앱을 다시 켜면 퀴즈가 돌아온다 */
  const [skipped, setSkipped] = useState(false);
  const todayQuiz = quiz.data?.quiz;
  const remaining = data && quiz.data && todayQuiz ? remainingQuestions(data.records, quiz.data.day, todayQuiz) : [];
  const showQuiz = !demo && !skipped && !!todayQuiz && (remaining.length > 0 || solvingDay === quiz.data?.day);
  // 노트가 잠깐 보였다가 퀴즈로 바뀌지 않게, 둘 중 무엇을 보여 줄지 정해질 때까지 기다린다
  const deciding = !demo && !error && (!data || quiz.loading);

  // 리그는 모두 참가한다. 온보딩에서 고르지 않은 사람에게는 여기서 묻는다
  const league = useQuery(async (r) => {
    const state = await r.league.getLeague();
    return { state, askDivision: state.status === 'notJoined' && !(await nextConnectStep(r)) };
  });
  const { reload: reloadLeague } = league;
  useFocusEffect(useCallback(() => reloadLeague(), [reloadLeague]));
  const [asked, setAsked] = useState(false);
  // 홈 위에 작성기 같은 다른 화면이 열려 있으면 띄우지 않는다. 쓰던 글을 덮지 않게
  const focused = useIsFocused();

  // 종 아이콘의 안 읽은 표시. 홈 화면이 늦게 뜨지 않게 따로 불러온다
  const { data: hasNews, reload: reloadNews } = useQuery(async (r) => {
    const { news } = await loadNews(r, Date.now(), today());
    return news.some((n) => n.unread);
  });
  useFocusEffect(useCallback(() => reloadNews(), [reloadNews]));

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    reloadLeague();
    await Promise.all([refresh(), quiz.refresh()]);
    setSkipped(false);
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

      <LeagueGate
        visible={!asked && focused && (demo === 'join' || !!league.data?.askDivision)}
        onJoined={() => {
          setAsked(true);
          reloadLeague();
        }}
        onLater={() => setAsked(true)}
      />

      {deciding ? (
        <Waiting onRetry={refresh} />
      ) : showQuiz && data && quiz.data && todayQuiz ? (
        <View style={{ flex: 1, paddingBottom: barSpace }}>
          <HomeQuiz
            key={quiz.data.day}
            day={quiz.data.day}
            records={data.records}
            answers={todayQuiz.answers}
            remaining={remaining}
            onAnswered={(answer) => {
              const { day } = quiz.data!;
              setSolvingDay(day);
              quiz.setData({ day, quiz: { ...todayQuiz, answers: [...todayQuiz.answers, answer] } });
            }}
            onFailed={() => {
              reload();
              reloadQuiz();
            }}
            onSkip={() => setSkipped(true)}
            onClose={() => {
              setSolvingDay(undefined);
              // 방금 받은 점수를 홈의 순위에 반영한다
              reloadLeague();
            }}
          />
        </View>
      ) : (
        <>
          <View style={styles.views}>
            <View style={[styles.row, { gap: 20 }]} accessibilityRole="radiogroup" accessibilityLabel="추억 보기">
              <ViewOption icon="noteBinder" label="노트" checked={format === 'binder'} onPress={() => selectFormat('binder')} />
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
            contentContainerStyle={{ flexGrow: 1, paddingBottom: barSpace }}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.note.creamDim} />}>
            <View style={styles.area} onLayout={(e) => setArea({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
              {/* 띄워 두어야 카드 크기가 위에서 잰 공간을 바꾸지 않는다 */}
              {!data && error ? <Waiting failed="기록을 불러오지 못했어요" onRetry={refresh} /> : null}
              {data && format && area.width > 0 ? (
                <View style={[StyleSheet.absoluteFill, styles.center]}>
                  {!memory ? (
                    <EmptyPage area={area} couple={data.couple} now={now} />
                  ) : format === 'film' ? (
                    <FilmCard area={area} photo={memory} couple={data.couple} meet={data.meet} now={now} />
                  ) : (
                    <MemoryPage area={area} photo={memory} couple={data.couple} now={now} entry={data.entries.find((e) => e.body && e.photoIds.includes(memory.id))} />
                  )}
                </View>
              ) : null}
            </View>
            <HomeLeague league={league.data?.state} loading={league.loading} />
          </ScrollView>
        </>
      )}
    </View>
  );
}

/** 그 시간 안에 끝나지 않으면 실패로 본다 */
function within<T>(ms: number, work: Promise<T>): Promise<T> {
  return Promise.race([work, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('시간 초과')), ms))]);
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
function NotePage({ area, date, dayNo, past, children }: { area: Size; date: DateKey; dayNo?: number; /** 오늘이 아닌 지난 기록 */ past?: boolean; children: ReactNode }) {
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
          <View style={[styles.row, { gap: 8 }]}>
            <Text style={text('batang', 40, 48, colors.note.ink, { letterSpacing: -1.6 })}>{fmt.dotMonthDay(date)}</Text>
            <View>
              <Text style={text('batang', 13, 18, colors.note.inkSoft)}>{past ? '지난 기록' : `${date.slice(0, 4)}년`}</Text>
              <Text style={text('batangBold', 13, 18, colors.note.ink)}>{past ? `${date.slice(0, 4)}년 ` : ''}{weekday(date)}요일</Text>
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

/** 사진 한 장과 그날의 글. 글이 없는 사진이면 글귀를, 글귀도 없으면 한 줄 남기기를 보여 준다 */
function MemoryPage({ area, photo, couple, now, entry }: { area: Size; photo: Photo; couple: Couple; now: DateKey; entry?: DiaryEntry }) {
  const { fontScale } = useWindowDimensions();
  const page = pageSize(area);
  const lineHeight = LINE_HEIGHT * fontScale;
  const authorHeight = entry ? AUTHOR_HEIGHT * fontScale : 0;
  const boxW = page.width - PAGE_LEFT - PAGE_RIGHT;
  // 날짜 줄과 사진 아래 여백을 뺀 높이를 사진과 글이 나눠 쓴다
  const room = page.height - PAGE_HEAD - PRINT_BORDER * 2 - PRINT_GAP - authorHeight - PAGE_BOTTOM;
  const words = entry?.body ?? photo.caption;
  // 한글 한 글자는 글자 크기만큼 넓다. 띄어쓰기는 더 좁아 실제보다 적게 잡히지 않는다
  const wordLines = words ? words.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil((line.length * FONT_SIZE * fontScale) / boxW)), 0) : 1;
  // 원본 비율을 지키면서 들어가는 가장 큰 크기로 맞춘다
  const scale = Math.max(0, Math.min((boxW - PRINT_BORDER * 2) / photo.width, (room - lineHeight * Math.min(MIN_LINES, wordLines)) / photo.height));
  const photoW = Math.floor(photo.width * scale);
  const photoH = Math.floor(photo.height * scale);
  const lines = Math.max(1, Math.floor((room - photoH) / lineHeight));
  const dayNo = dayCount(couple.startDate, photo.takenOn);
  const author = entry && couple.members.find((m) => m.id === entry.authorId);

  return (
    <NotePage area={area} date={photo.takenOn} dayNo={dayNo} past={photo.takenOn < now}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${dayNo === undefined ? '' : dayNo + '일째, '}${fmt.monthDayW(photo.takenOn)} 기록 보기`}
        onPress={() => router.push({ pathname: '/record/[date]', params: { date: photo.takenOn } })}>
        <View style={styles.print}>
          <PhotoImage photo={photo} width={photoW} height={photoH} />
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
          <Text numberOfLines={lines} lineBreakStrategyIOS="hangul-word" style={text('batang', FONT_SIZE, LINE_HEIGHT, colors.note.ink)}>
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
      hitSlop={12}
      onPress={() => router.push({ pathname: '/photo-caption', params: { photoId: photo.id } })}
      style={[styles.row, { gap: 8 }]}>
      <Icon name="notePencil" size={15} tint={color} />
      <Text style={text('batang', 16, LINE_HEIGHT, color)}>사진에 한 줄 남기기</Text>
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

/** 세로로 이어진 필름 한 컷 (피그마 A2). 글귀는 메모지에 얹고, 아래에 다음 만남을 적는다 */
function FilmCard({ area, photo, couple, meet, now }: { area: Size; photo: Photo; couple: Couple; meet?: ScheduleEvent; now: DateKey }) {
  const stripHeight = area.height - (meet ? HOME_LINE_HEIGHT : 0);
  const scale = Math.max(0, Math.min((Math.min(area.width, 460) - 24 - FILM_EDGE * 2) / photo.width, (stripHeight - 76) / photo.height));
  const photoW = Math.floor(photo.width * scale);
  const photoH = Math.floor(photo.height * scale);
  const dayNo = dayCount(couple.startDate, photo.takenOn);
  return (
    <>
      <View style={[styles.film, { width: photoW + FILM_EDGE * 2, height: stripHeight }]}>
        <FilmEdge height={stripHeight} />
        <View style={{ width: photoW, justifyContent: 'center', zIndex: 1 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${dayNo === undefined ? '' : dayNo + '일째, '}${fmt.monthDayW(photo.takenOn)} 기록 보기`}
            onPress={() => router.push({ pathname: '/record/[date]', params: { date: photo.takenOn } })}>
            <PhotoImage photo={photo} width={photoW} height={photoH} />
          </Pressable>
          <PaperCard tilt={-1.5} style={styles.filmCaption}>
            <Tape tilt={2} />
            {photo.caption ? (
              <Text numberOfLines={2} style={text('pen', 25, 31, colors.pen)}>
                {photo.caption}
              </Text>
            ) : (
              <WriteCaption photo={photo} color={colors.ink} />
            )}
            <Text style={text('regular', 11.5, 17, colors.inkSoft, { paddingTop: 3 })}>{photo.takenOn < now ? '지난 기록 · ' : ''}{fmt.fullDay(photo.takenOn)}</Text>
          </PaperCard>
        </View>
        <FilmEdge height={stripHeight} />
        {dayNo !== undefined && dayNo > 0 ? <DayTicket dayNo={dayNo} tilt={4} style={styles.filmTicket} /> : null}
      </View>
      {meet ? (
        <HomeLine label={`다음 만남 · ${fmt.monthDayW(meet.date)}`} value={meet.title} onPress={() => router.push({ pathname: '/event/[id]', params: { id: meet.id } })}>
          <Text style={text('numeral', 29, 38, colors.note.cream)}>{eventDDay(meet, now)}</Text>
        </HomeLine>
      ) : null}
    </>
  );
}

function FilmEdge({ height }: { height: number }) {
  return (
    <View style={styles.filmEdge}>
      <View style={styles.perforations}>
        {Array.from({ length: Math.floor(height / 26) }, (_, i) => (
          <View key={i} style={styles.perforation} />
        ))}
      </View>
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
    backgroundColor: colors.paper,
  },
  binding: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 13, backgroundImage: 'linear-gradient(to right, rgba(107,80,37,0.34), rgba(107,80,37,0))' },
  pageHead: { height: PAGE_HEAD, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stamp: { width: 92, height: 40, marginRight: -6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, transform: [{ rotate: '-8deg' }] },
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
  film: { flexDirection: 'row', backgroundColor: colors.film.strip, ...shadows.film },
  filmEdge: { width: FILM_EDGE, flexDirection: 'row', justifyContent: 'center' },
  perforations: { width: 26, justifyContent: 'space-around', alignItems: 'center' },
  perforation: { width: 14, height: 11, borderRadius: 2.5, backgroundColor: '#3b3330' },
  filmCaption: { alignSelf: 'flex-end', maxWidth: '100%', minWidth: 170, marginTop: -44, marginRight: -18, paddingVertical: 11, paddingHorizontal: 18 },
  filmTicket: { position: 'absolute', right: -6, top: 8, zIndex: 2 },
});
