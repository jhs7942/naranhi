import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';

import { PhotoImage } from '@/components/PhotoImage';
import { BigTitle } from '@/components/BigTitle';
import { useTabBarSpace, WishTag } from '@/components/paper';
import { Icon, IconButton } from '@/components/ui';
import type { DateKey, Photo } from '@/data/types';
import { addMonth, fmt, monthStart, parse, prevMonth, today } from '@/lib/date';
import { ROLL_SIZE, windRolls, type RollFrame } from '@/lib/rolls';
import { colors, text } from '@/theme/tokens';
import { PhotoButton } from './PhotoButton';

const SIDE = 10;
const GAP = 10;
/** 보이는 롤에서 이만큼 떨어진 롤까지만 사진을 그린다 */
const NEAR = 3;

/**
 * 사진첩 · 필름 (피그마 C1, C3, C4, C5). 한 달씩 보고, 사진을 24장짜리 세로 필름에 감아 보여 준다.
 * 롤이 하나나 둘인 달은 크게, 셋이 넘으면 옆으로 민다.
 */
export function FilmRolls({ photos, picked, onPickMonth, favoritesOnly }: { photos: Photo[]; /** 화살표로 고른 달. 고르기 전에는 사진이 있는 가장 최근 달 */ picked?: DateKey; onPickMonth: (month: DateKey) => void; favoritesOnly: boolean }) {
  const newest = monthStart(today());
  const range = useMemo(() => {
    const days = photos.map((p) => p.takenOn).sort();
    return { oldest: days.length ? monthStart(days[0]) : newest, latest: days.length ? monthStart(days[days.length - 1]) : newest };
  }, [photos, newest]);
  const month = picked ?? range.latest;
  const last = range.latest > newest ? range.latest : newest;
  const monthPhotos = useMemo(() => photos.filter((p) => monthStart(p.takenOn) === month), [photos, month]);
  const rolls = useMemo(() => windRolls(monthPhotos), [monthPhotos]);
  const canPrev = month > range.oldest;
  const canNext = month < last;

  return (
    <View style={{ flex: 1 }}>
      <BigTitle value={parse(month).getMonth() + 1} unit="월" note={String(parse(month).getFullYear())}>
        <View style={styles.arrows}>
          <View style={!canPrev && styles.off}>
            <IconButton icon="chevronLeft20" size={20} label="이전 달" onPress={canPrev ? () => onPickMonth(prevMonth(month)) : undefined} />
          </View>
          <View style={!canNext && styles.off}>
            <IconButton icon="chevronRight20" size={20} label="다음 달" onPress={canNext ? () => onPickMonth(addMonth(month)) : undefined} />
          </View>
        </View>
      </BigTitle>
      <Rolls key={month} rolls={rolls} total={monthPhotos.length} favoritesOnly={favoritesOnly} />
    </View>
  );
}

function Rolls({ rolls, total, favoritesOnly }: { rolls: RollFrame[][]; total: number; favoritesOnly: boolean }) {
  const { width } = useWindowDimensions();
  const bottomSpace = useTabBarSpace();
  const scroller = useRef<ScrollViewInstance>(null);
  const [first, setFirst] = useState(0);
  // 사진이 없는 달은 빈 롤 하나를 보여 준다. 아끼는 사진만 볼 때는 그리지 않는다
  const shown = rolls.length || favoritesOnly ? rolls : [[]];
  const columns = Math.min(3, Math.max(1, shown.length));
  const stripWidth = columns === 1 ? Math.min(210, width - 60) : (width - SIDE * 2 - GAP * (columns - 1)) / columns;
  const step = stripWidth + GAP;
  const many = shown.length > 3;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.countRow}>
        <Text style={text('regular', 12, 17, colors.gray)}>{/* 한 롤이면 장수는 롤에 붙은 종이에 적혀 있다 */}
          {rolls.length > 1 ? `${total}장 · ${rolls.length}롤` : total ? '' : favoritesOnly ? '아끼는 사진이 없는 달' : '아직 한 장도 없는 달'}</Text>
        {many ? (
          <View style={styles.gauge}>
            <Text style={text('medium', 12, 17, colors.orange)}>
              {first + 1}–{Math.min(first + 3, rolls.length)}롤
            </Text>
            {rolls.map((_, i) => (
              <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${i + 1}롤로 가기`} hitSlop={{ top: 16, bottom: 16 }} onPress={() => scroller.current?.scrollTo({ x: i * step, animated: true })} style={styles.gaugeHit}>
                <View style={[styles.gaugeBar, i >= first && i < first + 3 && { backgroundColor: colors.orange }]} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: bottomSpace + 50 }} showsVerticalScrollIndicator={false}>
        <ScrollView
          ref={scroller}
          horizontal
          scrollEnabled={many}
          showsHorizontalScrollIndicator={false}
          snapToInterval={step}
          decelerationRate="fast"
          scrollEventThrottle={32}
          onScroll={(e) => setFirst(Math.max(0, Math.min(rolls.length - 3, Math.round(e.nativeEvent.contentOffset.x / step))))}
          contentContainerStyle={[styles.strips, columns === 1 && { flexGrow: 1, justifyContent: 'center' }]}>
          {shown.map((frames, i) => (
            <Strip key={i} index={i} frames={frames} width={stripWidth} alone={columns === 1} live={i >= first - NEAR && i < first + 3 + NEAR} showBlanks={i === shown.length - 1 && !favoritesOnly} />
          ))}
        </ScrollView>
      </ScrollView>
    </View>
  );
}

function Strip({ index, frames, width, alone, live, showBlanks }: { index: number; frames: RollFrame[]; width: number; alone: boolean; live: boolean; /** 안 찍은 칸을 이어서 보여 준다 (마지막 롤) */ showBlanks: boolean }) {
  const frameWidth = width * (2 / 3);
  const frameHeight = frameWidth * (4 / 3);
  const pitch = frameHeight + 9;
  const edge = (width - frameWidth) / 2;
  const left = ROLL_SIZE - frames.length;
  const from = frames[0]?.photo.takenOn;
  const to = frames.at(-1)?.photo.takenOn;
  const blanks = showBlanks ? Math.min(left, alone && frames.length < 3 ? 3 : 2) : 0;
  const label = from && to ? alone ? `${fmt.monthDay(from)}${to === from ? '' : ` ~ ${parse(to).getDate()}일`} · ${frames.length}장` : `${index + 1}롤 · ${fmt.dotRange(from, to)}` : undefined;

  return (
    <View style={{ width, paddingTop: index % 2 ? 2 : 14 }}>
      <View style={styles.leader} />
      {frames.map(({ photo, stamp }, i) => (
        <View key={photo.id} style={{ height: pitch }}>
          <FilmBase />
          <Text style={[styles.side, text('mono', 8, 11, colors.gray), { left: edge * 0.28, top: frameHeight / 2 - 8 }]}>{String(index * ROLL_SIZE + i + 1).padStart(2, '0')}</Text>
          <PhotoButton photo={photo} style={{ position: 'absolute', left: edge, top: 4, width: frameWidth, height: frameHeight, backgroundColor: '#141311' }}>
            {live ? <PhotoImage photo={photo} dark /> : null}
            {photo.favorite ? <Icon name="starBadge" size={13} tint={colors.orange} style={styles.star} /> : null}
            {photo.wishId ? <WishTag style={styles.wish} /> : null}
          </PhotoButton>
          {stamp ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${fmt.longDay(stamp.date)} 기록 보기`}
              hitSlop={8}
              onPress={() => router.push({ pathname: '/record/[date]', params: { date: stamp.date } })}
              style={[styles.stampHit, { width: edge, height: frameHeight * 0.6 }]}>
              <Text style={[styles.side, text('monoSemiBold', 9, 12, colors.orange), { right: -58, top: 4, width: 70 }]}>
                {fmt.dotMonthDay(stamp.date)}
                {stamp.count > 1 ? ` ×${stamp.count}` : ''}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ))}
      {Array.from({ length: blanks }, (_, i) => (
        <View key={`blank-${i}`} style={{ height: pitch }}>
          <FilmBase />
          <View style={{ position: 'absolute', top: 4, left: edge, width: frameWidth, height: frameHeight, backgroundColor: '#131210' }} />
        </View>
      ))}
      {label ? (
        <View style={[styles.label, { top: index % 2 ? -2 : 8, transform: [{ rotate: index % 2 ? '1.2deg' : '-1.8deg' }] }]}>
          <Text numberOfLines={1} style={text('medium', 10.5, 15, colors.ink)}>{label}</Text>
        </View>
      ) : null}
    </View>
  );
}

const FilmBase = () => <Image source={require('@/assets/paper/film-frame.svg')} style={StyleSheet.absoluteFill} contentFit="fill" />;

const styles = StyleSheet.create({
  arrows: { flexDirection: 'row' },
  off: { opacity: 0.3 },
  countRow: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingBottom: 4 },
  gauge: { flex: 1, maxWidth: 210, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 3 },
  gaugeHit: { flex: 1, maxWidth: 16 },
  gaugeBar: { height: 7, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.28)' },
  strips: { gap: GAP, paddingHorizontal: SIDE, paddingTop: 6 },
  leader: { height: 26, backgroundColor: '#1b1a18' },
  label: { position: 'absolute', left: 10, paddingHorizontal: 7, paddingVertical: 1, backgroundColor: colors.paper, boxShadow: '1px 2px 4px rgba(0,0,0,0.4)' },
  side: { position: 'absolute', transformOrigin: 'left top', transform: [{ rotate: '90deg' }] },
  stampHit: { position: 'absolute', right: 0, top: 4 },
  star: { position: 'absolute', left: 6, bottom: 6, filter: 'drop-shadow(0px 0px 2px rgba(0,0,0,0.6))' } as object,
  wish: { position: 'absolute', left: 4, top: 4 },
});
