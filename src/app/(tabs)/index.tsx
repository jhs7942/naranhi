import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DayRow } from '@/components/EntryRow';
import { ScheduleRow } from '@/components/ScheduleRow';
import { Icon, IconButton } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { Couple, DateKey, DiaryEntry, Photo, ScheduleEvent } from '@/data/types';
import { dayCount, dDay, fmt, parse, today, weekday } from '@/lib/date';
import { colors, shadows, text } from '@/theme/tokens';

type Demo = 'empty' | 'portrait' | 'landscape' | undefined;

export default function HomeScreen() {
  // ?demo=empty|portrait|landscape : 피그마 화면별(42:2 / 58:2 / 36:2) 확인용
  const { demo } = useLocalSearchParams<{ demo?: Demo }>();
  const repos = useRepositories();
  const now = today();

  const { data } = useQuery(async (r) => {
    const [couple, events, entries, photos] = await Promise.all([
      r.couple.getCouple(),
      r.schedule.listEvents(),
      r.diary.listEntries(),
      r.photos.listPhotos(),
    ]);
    return { couple, events, entries, photos };
  });

  // 검증용 ?demo=empty|portrait|landscape 는 렌더 중에 계산, 평소엔 무작위 추억을 비동기로 고른다
  const isDemo = demo === 'empty' || demo === 'portrait' || demo === 'landscape';
  const demoMemory = useMemo(() => {
    if (!data || !isDemo || demo === 'empty') return undefined;
    const fits = (p: Photo) => (demo === 'portrait' ? p.height > p.width : p.width > p.height);
    return data.photos.find((p) => p.kind === 'photo' && fits(p));
  }, [data, demo, isDemo]);

  const [randomMemory, setMemory] = useState<Photo | undefined | null>(null);
  useEffect(() => {
    if (!data || isDemo) return;
    let alive = true;
    repos.photos.pickRandomMemory().then((p) => alive && setMemory(p));
    return () => {
      alive = false;
    };
  }, [data, isDemo, repos]);
  const memory = isDemo ? (data ? demoMemory : null) : randomMemory;

  const [showEgg, setShowEgg] = useState(false);

  if (!data || memory === null) return <SafeAreaView edges={['top']} style={styles.screen} />;
  const { couple, events, entries, photos } = data;
  const isEmpty = memory === undefined;
  const nextMeet = events.find((e) => e.kind === 'meet' && e.date >= now);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.header}>
        <Text style={text('medium', 15, 21, colors.text2)}>{fmt.longDay(now)}</Text>
        <View style={styles.headerIcons}>
          <IconButton icon="bell" label="알림" box={24} onPress={() => {}} />
          <IconButton icon="settings" label="설정" box={24} onPress={() => {}} />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        <View style={{ zIndex: 2 }}>
          <DDaySection
            count={dayCount(couple.startDate, now)}
            nextMeet={isEmpty ? undefined : nextMeet}
            today={now}
            onPressMeet={() => setShowEgg((v) => !v)}
          />
          {showEgg ? <MissYouPopover onSend={() => setShowEgg(false)} /> : null}
        </View>

        {isEmpty ? (
          <EmptyMemory />
        ) : (
          <MemorySection
            photo={memory}
            couple={couple}
            onShuffle={() => repos.photos.pickRandomMemory(memory.id).then(setMemory)}
          />
        )}

        {!isEmpty ? <RecentSection couple={couple} entries={entries} photos={photos} /> : null}
        {!isEmpty ? <UpcomingSection events={events} today={now} /> : null}
      </ScrollView>

      {showEgg ? <Pressable accessibilityLabel="닫기" style={StyleSheet.absoluteFill} onPress={() => setShowEgg(false)} /> : null}
    </SafeAreaView>
  );
}

function DDaySection({ count, nextMeet, today: now, onPressMeet }: { count?: number; nextMeet?: ScheduleEvent; today: DateKey; onPressMeet: () => void }) {
  return (
    <View style={styles.ddaySection}>
      {/* 처음 만난 날을 아직 정하지 않았으면 날수를 보여 주지 않는다 */}
      <View style={[styles.count, count === undefined && { opacity: 0 }]}>
        <Text style={text('bold', 54, 54, colors.ink, { letterSpacing: -1.89 })}>{count ?? 0}</Text>
        <Text style={[text('bold', 19, 26.6), { marginLeft: 3, marginBottom: -1 }]}>일째</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="다음 만남"
        onPress={nextMeet ? onPressMeet : () => router.push('/schedule')}
        style={styles.meet}>
        <Text style={text('regular', 12.5, 15.625, colors.gray)}>다음 만남</Text>
        {nextMeet ? (
          <>
            <Text style={text('bold', 24, 30, colors.ink, { letterSpacing: -0.48 })}>{dDay(now, nextMeet.date)}</Text>
            <Text numberOfLines={1} style={text('regular', 13, 16.25, colors.text2)}>
              {fmt.monthDayW(nextMeet.date)} · {nextMeet.title}
            </Text>
          </>
        ) : (
          <Text style={text('bold', 18, 28.8, colors.text2, { letterSpacing: -0.36 })}>정하기</Text>
        )}
      </Pressable>
    </View>
  );
}

/** D-2를 누르면 나오는 이스터에그 (68:5) */
function MissYouPopover({ onSend }: { onSend: () => void }) {
  return (
    <View style={styles.popover}>
      <Image source={require('@/assets/figma/popover-pointer.svg')} style={styles.pointer} />
      <Pressable
        accessibilityRole="button"
        // TODO(push): 상대에게 '보고 싶어' 푸시 보내기 (Expo Push)
        onPress={onSend}
        style={[styles.missYou, shadows.popover]}>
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

function MemorySection({ photo, couple, onShuffle }: { photo: Photo; couple: Couple; onShuffle: () => void }) {
  const { width } = useWindowDimensions();
  const cardW = Math.min(width, 430) - 40;
  const photoW = cardW - 28;
  // 사진 메타데이터의 가로/세로로 레이아웃 선택 (가로 322x242, 세로 322x429)
  const portrait = photo.height > photo.width;
  const photoH = Math.round(photoW * (portrait ? 429 / 322 : 242 / 322));
  const dayNo = dayCount(couple.startDate, photo.takenOn);
  const label = `${dayNo === undefined ? "" : `${dayNo}일째 · `}${parse(photo.takenOn).getMonth() + 1}월 ${parse(photo.takenOn).getDate()}일 ${weekday(photo.takenOn)}`;

  return (
    <View style={styles.memorySection}>
      <View style={styles.memoryHead}>
        <View />
        <ShufflePill onPress={onShuffle} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} 추억`}
        onPress={() => router.push({ pathname: '/record/[date]', params: { date: photo.takenOn } })}
        style={[styles.polaroid, shadows.card, { width: cardW, height: photoH + 14 + 72 }]}>
        <View style={[styles.polaroidPhoto, { width: photoW, height: photoH }]}>
          <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" />
          <Text style={[text('pen', 22, undefined, colors.handInk), styles.handLabel]}>{label}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/compose', params: { date: photo.takenOn } })}
          style={[styles.writeRow, { top: 14 + photoH + 18 }]}>
          <Icon name="pencil" size={14} />
          <Text style={text('pen', 19, undefined, colors.muted)}>글쓰기</Text>
        </Pressable>
      </Pressable>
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
        <Text style={text('bold', 15.5, 21.7, colors.ink, { textAlign: 'center' })}>아직 떠올릴 추억이 없어요</Text>
        <Text style={[text('regular', 13, 20.15, colors.gray, { textAlign: 'center' }), { paddingTop: 6, paddingBottom: 14 }]}>
          {'사진을 남기면 어느 날 여기서\n다시 만나게 돼요.'}
        </Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/compose')} style={styles.primaryButton}>
          <Icon name="imageWhite" size={18} />
          <Text style={text('bold', 14, 19.6, colors.white)}>첫 사진 남기기</Text>
        </Pressable>
      </View>
    </View>
  );
}

function RecentSection({ couple, entries, photos }: { couple: Couple; entries: DiaryEntry[]; photos: Photo[] }) {
  const days = useMemo(() => {
    const dates = [...new Set(entries.map((e) => e.date))].slice(0, 3);
    return dates.map((d) => ({
      date: d,
      entries: entries.filter((e) => e.date === d),
      photos: photos.filter((p) => entries.some((e) => e.date === d && e.photoIds.includes(p.id))),
    }));
  }, [entries, photos]);
  return (
    <View style={{ paddingTop: 18 }}>
      <View style={styles.sectionHead}>
        <Text style={text('bold', 13, 18.2, colors.gray)}>지난 기록</Text>
      </View>
      {days.map((d, i) => (
        <DayRow
          key={d.date}
          date={d.date}
          entries={d.entries}
          photos={d.photos}
          couple={couple}
          showMonth
          divider={i > 0}
          onPress={() => router.push({ pathname: '/record/[date]', params: { date: d.date } })}
        />
      ))}
    </View>
  );
}

function UpcomingSection({ events, today: now }: { events: ScheduleEvent[]; today: DateKey }) {
  const upcoming = events.filter((e) => e.date > now).slice(0, 2);
  if (upcoming.length === 0) return null;
  return (
    <View style={{ paddingTop: 18, paddingHorizontal: 20 }}>
      <Text style={text('bold', 13, 18.2, colors.gray)}>다가오는 일정</Text>
      <View style={{ paddingTop: 6 }}>
        {upcoming.map((e, i) => (
          <ScheduleRow key={e.id} event={e} today={now} divider={i > 0} showTag={false} onPress={() => router.push('/schedule')} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 12 },
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  ddaySection: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingTop: 4, paddingBottom: 18, paddingHorizontal: 20 },
  count: { flexDirection: 'row', alignItems: 'flex-end' },
  meet: { alignItems: 'flex-end', paddingTop: 4, paddingBottom: 3, paddingLeft: 12, borderRadius: 10, flexShrink: 1 },
  popover: { position: 'absolute', right: 14, top: '100%', marginTop: -12, alignItems: 'flex-end' },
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
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  polaroid: { backgroundColor: colors.white, borderRadius: 4 },
  polaroidPhoto: { position: 'absolute', left: 14, top: 14, borderRadius: 1, overflow: 'hidden' },
  handLabel: { position: 'absolute', left: 14, top: 12 },
  writeRow: { position: 'absolute', left: 22, flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  sectionHead: { height: 26, justifyContent: 'center', paddingHorizontal: 20 },
});
