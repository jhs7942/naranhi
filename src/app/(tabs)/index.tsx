import { Image } from 'expo-image';
import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { FilmFades, FilmMeetRow, FilmMemo, FilmStrip, FILM_MEMO_OVERLAP, filmGeometry } from '@/components/home/FilmRoll';
import { DayTicket, EmptyPrint, FOOTER_HEIGHT, HomeStyleTabs, MeetCard, ShuffleLabel } from '@/components/home/HomeSlips';
import { MemoryPhoto } from '@/components/home/MemoryPhoto';
import { Sleeve } from '@/components/home/Sleeve';
import type { IconName } from '@/components/icons';
import { BURST_MS, BURST_SIZE, SentHeartBurst } from '@/components/SentHeartBurst';
import { useTabBarSpace } from '@/components/TabBar';
import { Icon } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { DateKey, HomeStyle, Photo } from '@/data/types';
import { dayCount, fmt, nextMeet, today, weekday } from '@/lib/date';
import { filmNeighbors, filmRoll, pickMemory } from '@/lib/memory';
import { loadNews } from '@/lib/news';
import { useSendMiss } from '@/lib/useSendMiss';
import { colors, shadows, text } from '@/theme/tokens';

type Demo = 'empty' | 'portrait' | 'landscape' | undefined;

/** '보고 싶어' 말풍선이 다음 만남 카드 아래쪽에 겹쳐 나오는 위치 (속지 바닥 기준) */
const POPOVER_BOTTOM = -30;
/** 보낸 하트의 가운데 위치 (화면 오른쪽, 속지 바닥 기준) */
const HEART_RIGHT = 72;

export default function HomeScreen() {
  // ?demo=empty|portrait|landscape : 피그마 화면별(홈 1 / 세로 사진 / 가로 사진) 확인용
  const { demo } = useLocalSearchParams<{ demo?: Demo }>();
  const [sendMiss] = useSendMiss();
  const now = today();
  const tabBarSpace = useTabBarSpace();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const repos = useRepositories();
  // 바인더로 볼지 필름으로 볼지. 이번에 고른 것이 있으면 저장된 값보다 먼저 쓴다
  const [pickedStyle, setPickedStyle] = useState<HomeStyle>();
  const { data: savedStyle } = useQuery((r) => r.settings.getHomeStyle().catch((): HomeStyle => 'binder'));
  const homeStyle = pickedStyle ?? savedStyle;
  const [filmBox, setFilmBox] = useState({ width: 0, height: 0 });
  const [filmWindow, setFilmWindow] = useState({ y: 0, height: 0 });
  const [filmMeet, setFilmMeet] = useState({ y: 0, height: 0 });

  // 이번에 보여 준 추억들. 마지막이 지금 화면에 있는 사진이다
  const [seenIds, setSeenIds] = useState<string[]>([]);
  // 처음 뜬 사진은 그대로 놓고, '다른 추억'을 누른 뒤부터 사진이 떠오르게 한다
  const [shuffled, setShuffled] = useState(false);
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

  const [showEgg, setShowEgg] = useState(false);
  /** 속지의 크기. 사진과 말풍선 자리를 여기에 맞춘다 */
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [showHeart, setShowHeart] = useState(false);
  useEffect(() => {
    if (!showHeart) return;
    const timer = setTimeout(() => setShowHeart(false), BURST_MS);
    return () => clearTimeout(timer);
  }, [showHeart]);

  if (!data || !homeStyle) return <HomeBackground />;
  const { couple, events, photos } = data;
  const memory = demo ? findDemo(photos, demo) : photos.find((p) => p.id === seenIds.at(-1));
  // 여러 날 일정은 마지막 날까지 '다음 만남'으로 본다
  const meet = nextMeet(events, now);
  const count = dayCount(couple.startDate, now);

  const showAnother = () => {
    const next = pickMemory(photos, seenIds);
    if (!next) return;
    setShuffled(true);
    // 이미 본 사진이 나왔다면 한 바퀴를 다 돈 것이므로 기록을 새로 시작한다
    setSeenIds(seenIds.includes(next.id) ? [next.id] : [...seenIds, next.id]);
  };

  const film = homeStyle === 'film';
  const changeStyle = (next: HomeStyle) => {
    setPickedStyle(next);
    // 저장하지 못해도 지금 화면은 바뀐다. 다음에 열 때만 예전 방식으로 보인다
    repos.settings.setHomeStyle(next).catch(() => undefined);
  };
  const openEgg = () => (meet ? setShowEgg((v) => !v) : router.push('/schedule'));

  // 필름 보기: 띠 위의 칸 위치와 메모·말풍선 자리를 화면에서 잰 값으로 맞춘다
  const roll = filmRoll(photos);
  const rollIndex = new Map(roll.map((p, i) => [p.id, i + 1]));
  const neighbors = memory ? filmNeighbors(roll, memory, seenIds, 4) : { above: [], below: [], number: 0 };
  const { frameHeight } = filmGeometry(filmBox.width);
  const frameTop = filmWindow.y + (filmWindow.height - frameHeight) / 2;
  const meetBottom = filmMeet.y + filmMeet.height;
  // '보고 싶어' 말풍선과 보낸 하트의 위치 (바인더는 속지 바닥, 필름은 다음 만남 줄 아래 기준)
  const eggTop = film ? meetBottom - 6 : area.height + POPOVER_BOTTOM;
  const heartTop = film ? meetBottom - 20 : area.height;

  const footer = (
    <View style={[styles.footer, film && styles.filmFooter]}>
      <HomeStyleTabs value={homeStyle} onChange={changeStyle} />
      {memory ? (
        <ShuffleLabel onPress={showAnother} />
      ) : (
        <Text style={[text('regular', 13, 18, colors.binder.onDarkSoft), styles.emptyHint]}>{'사진이 모이면\n여기서 추억을 넘겨 볼 수 있어요.'}</Text>
      )}
    </View>
  );
  const egg = (
    <>
      {/* 말풍선 바깥을 누르면 닫힌다. 말풍선보다 아래에 깔아야 말풍선을 누를 수 있다 */}
      {showEgg ? <Pressable accessibilityLabel="닫기" style={[StyleSheet.absoluteFill, styles.popoverBackdrop]} onPress={() => setShowEgg(false)} /> : null}
      {showEgg ? (
        <MissYouPopover
          top={eggTop}
          onSend={async () => {
            setShowEgg(false);
            if (await sendMiss()) setShowHeart(true);
          }}
        />
      ) : null}
      {showHeart ? (
        // 하트 효과 상자의 한가운데가 말풍선이 있던 자리에 오도록 놓는다
        <View style={[styles.sentHeart, { right: HEART_RIGHT - BURST_SIZE / 2, top: heartTop - BURST_SIZE / 2 }]}>
          <SentHeartBurst />
        </View>
      ) : null}
    </>
  );
  const refreshControl = <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.binder.onDarkSoft} />;

  if (film) {
    return (
      <View style={styles.screen}>
        <HomeBackground />
        {focused ? <StatusBar style="light" /> : null}
        <ScrollView
          contentContainerStyle={[styles.filmContent, { paddingTop: insets.top, paddingBottom: tabBarSpace + 16 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setFilmBox(e.nativeEvent.layout)} />
          {filmBox.width > 0 && filmWindow.height > 0 ? (
            <FilmStrip
              width={filmBox.width}
              height={filmBox.height}
              frameTop={frameTop}
              current={memory}
              above={neighbors.above}
              below={neighbors.below}
              numberOf={(p) => rollIndex.get(p.id) ?? 0}
              slide={shuffled}
              onPickFirst={() => router.push('/compose')}
            />
          ) : null}
          {filmMeet.height > 0 ? <FilmFades bottomFrom={filmMeet.y - 80} /> : null}
          <HomeHeader date={now} hasNews={hasNews === true} />
          <View style={[styles.filmWindow, { minHeight: frameHeight + 40 }]} onLayout={(e) => setFilmWindow(e.nativeEvent.layout)}>
            {count === undefined ? null : <DayTicket count={count} style={styles.filmTicket} />}
          </View>
          {memory && filmWindow.height > 0 ? (
            <FilmMemo
              photo={memory}
              dayNo={dayCount(couple.startDate, memory.takenOn)}
              number={neighbors.number}
              total={roll.length}
              top={frameTop + frameHeight - FILM_MEMO_OVERLAP}
              width={filmBox.width}
              slide={shuffled}
            />
          ) : null}
          <View onLayout={(e) => setFilmMeet(e.nativeEvent.layout)}>
            <FilmMeetRow meet={meet} today={now} onPress={openEgg} />
          </View>
          {footer}
          {egg}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <HomeBackground />
      {/* 배경이 어두운 화면이라 보고 있는 동안만 상태바 글자를 밝게 한다 */}
      {focused ? <StatusBar style="light" /> : null}
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <HomeHeader date={now} hasNews={hasNews === true} />
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace + 16 }]} showsVerticalScrollIndicator={false} refreshControl={refreshControl}>
          <View style={styles.sleeve} onLayout={(e) => setArea({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
            <Sleeve mark={memory ? `NARANHI ARCHIVE · ${fmt.dotDate(memory.takenOn)}` : undefined}>
              {memory ? null : <EmptyPrint onPress={() => router.push('/compose')} />}
              {memory && area.width > 0 ? <MemoryPhoto photo={memory} dayNo={dayCount(couple.startDate, memory.takenOn)} area={area} fly={shuffled} /> : null}
              <MeetCard meet={meet} today={now} onPress={openEgg} />
              {/* 처음 만난 날을 아직 정하지 않았으면 번호표를 끼우지 않는다 */}
              {count === undefined ? null : <DayTicket count={count} />}
            </Sleeve>
          </View>
          {footer}
          {egg}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function findDemo(photos: Photo[], demo: Demo): Photo | undefined {
  if (demo === 'empty') return undefined;
  return photos.find((p) => p.kind === 'photo' && (demo === 'portrait' ? p.height > p.width : p.width > p.height));
}

function HomeBackground() {
  return <Image source={require('@/assets/textures/leather.jpg')} style={[StyleSheet.absoluteFill, { backgroundColor: colors.binder.leather }]} contentFit="cover" />;
}

function HomeHeader({ date, hasNews }: { date: DateKey; hasNews: boolean }) {
  return (
    <View style={styles.header}>
      <View accessible accessibilityLabel={fmt.longDay(date)}>
        <Text style={text('medium', 12, 16, colors.binder.onDarkSoft)}>나란히</Text>
        <View style={styles.date}>
          <Text style={text('serifItalic', 38, 42, colors.binder.onDark)}>{fmt.dotMonthDay(date)}</Text>
          <Text style={[text('regular', 13, 18, colors.binder.onDarkSoft), { marginBottom: 5 }]}>{weekday(date)}요일</Text>
        </View>
      </View>
      <View style={styles.headerIcons}>
        <HeaderButton icon="homeBell" label={hasNews ? '알림, 안 읽은 소식 있음' : '알림'} dot={hasNews} onPress={() => router.push('/news')} />
        <HeaderButton icon="homeSettings" label="설정" onPress={() => router.push('/settings')} />
      </View>
    </View>
  );
}

function HeaderButton({ icon, label, dot, onPress }: { icon: IconName; label: string; dot?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.headerButton, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={22} />
      {dot ? <View style={styles.newsDot} /> : null}
    </Pressable>
  );
}

/** 다음 만남을 누르면 나오는 이스터에그 (68:5) */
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.binder.leather },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 8, paddingBottom: 8 },
  date: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  headerIcons: { flexDirection: 'row', paddingTop: 6 },
  headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  newsDot: { position: 'absolute', top: 11, right: 11, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.binder.news },
  content: { flexGrow: 1, paddingHorizontal: 10 },
  // 화면이 낮으면 이 높이를 지키고 밀어서 본다
  sleeve: { flexGrow: 1, minHeight: 500 },
  footer: { height: FOOTER_HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingLeft: 12, paddingRight: 4 },
  filmFooter: { paddingLeft: 22, paddingRight: 14 },
  filmContent: { flexGrow: 1 },
  filmWindow: { flexGrow: 1 },
  filmTicket: { left: 'auto', bottom: 'auto', right: 12, top: 8, transform: [{ rotate: '-5deg' }] },
  emptyHint: { flex: 1, textAlign: 'right' },
  sentHeart: { position: 'absolute', zIndex: 3, pointerEvents: 'none' },
  popover: { position: 'absolute', right: 24, zIndex: 2, alignItems: 'flex-end' },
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
});
