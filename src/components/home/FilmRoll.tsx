import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, Keyframe } from 'react-native-reanimated';

import { Icon } from '@/components/ui';
import type { DateKey, Photo, ScheduleEvent } from '@/data/types';
import { fmt, meetDDay } from '@/lib/date';
import { colors, shadows, text } from '@/theme/tokens';

/** 화면 양옆에서 필름 띠까지 */
const SIDE = 30;
/** 띠 가장자리에서 사진 칸까지 (구멍 줄이 들어가는 폭) */
const RAIL = 52;
/** 사진 칸 사이 */
const GAP = 12;
/** 한 칸에 뚫린 구멍 수 */
const HOLES_PER_FRAME = 8;
/** 구멍 줄이 띠 가장자리에서 떨어진 거리 */
const HOLE_INSET = 27;
const HOLE = { width: 20, height: 14 };
/** 띠 바깥에 적힌 바코드 무늬. 채운 칸과 빈 칸 */
const BARCODE = [1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1];
/** 메모가 사진 칸 아래쪽을 덮는 높이 */
export const FILM_MEMO_OVERLAP = 44;
const MEMO_WIDTH = 246;

const SLIDE_MS = 700;
const ease = Easing.inOut(Easing.cubic);

/** 화면 너비에서 필름 띠와 사진 칸 크기 */
export function filmGeometry(width: number) {
  const stripWidth = width - SIDE * 2;
  const frameWidth = stripWidth - RAIL * 2;
  const frameHeight = Math.round(frameWidth * 1.5);
  return { stripWidth, frameWidth, frameHeight, step: frameHeight + GAP };
}

interface StripProps {
  width: number;
  height: number;
  /** 지금 사진 칸의 위쪽 위치 */
  frameTop: number;
  current?: Photo;
  above: Photo[];
  below: Photo[];
  /** 사진이 필름에서 몇 번째인지 */
  numberOf: (photo: Photo) => number;
  /** '다른 추억'을 눌러 바뀐 사진이면 띠가 한 칸 올라가며 들어온다 */
  slide: boolean;
  onPickFirst: () => void;
}

/** 화면을 세로로 지나가는 필름 띠. 가운데 칸이 지금 보여 주는 추억이다 */
export function FilmStrip({ width, height, frameTop, current, above, below, numberOf, slide, onPickFirst }: StripProps) {
  const { stripWidth, frameWidth, frameHeight, step } = filmGeometry(width);
  // 사진이 없으면 빈 칸으로 띠를 채운다
  const extra = Math.ceil(Math.max(frameTop, height - frameTop) / step) + 1;
  const slots: { offset: number; photo?: Photo }[] = [
    ...Array.from({ length: extra }, (_, i) => ({ offset: -(i + 1), photo: above[i] })),
    { offset: 0, photo: current },
    ...Array.from({ length: extra }, (_, i) => ({ offset: i + 1, photo: below[i] })),
  ];
  const holeStep = step / HOLES_PER_FRAME;
  const holes = Array.from({ length: (extra * 2 + 1) * HOLES_PER_FRAME }, (_, i) => frameTop - 10 + (i - extra * HOLES_PER_FRAME) * holeStep);

  const rollIn = new Keyframe({
    0: { transform: [{ translateY: step }] },
    100: { transform: [{ translateY: 0 }], easing: ease },
  }).duration(SLIDE_MS);

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.clip]}>
      <View style={[styles.strip, shadows.filmRoll, { left: SIDE, width: stripWidth }]} />
      <Animated.View key={current?.id ?? 'empty'} entering={slide ? rollIn : undefined} pointerEvents="box-none" style={[styles.moving, { left: SIDE, width: stripWidth }]}>
        {holes.map((top) => (
          <View key={top} importantForAccessibility="no-hide-descendants">
            <View style={[styles.hole, { top, left: HOLE_INSET }]} />
            <View style={[styles.hole, { top, right: HOLE_INSET }]} />
          </View>
        ))}
        {slots.map(({ offset, photo }) => {
          const top = frameTop + offset * step;
          const frame = { top, left: RAIL, width: frameWidth, height: frameHeight };
          return (
            <View key={offset} pointerEvents="box-none">
              <EdgeMarks top={top} number={photo ? numberOf(photo) : undefined} stripWidth={stripWidth} />
              {offset !== 0 ? (
                <View importantForAccessibility="no-hide-descendants" style={[styles.frame, frame]}>
                  {photo ? <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
                </View>
              ) : current ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${fmt.monthDayW(current.takenOn)} 기록 보기`}
                  onPress={() => router.push({ pathname: '/record/[date]', params: { date: current.takenOn } })}
                  style={[styles.frame, frame]}>
                  <Image source={current.source} style={StyleSheet.absoluteFill} contentFit="cover" />
                </Pressable>
              ) : (
                <View style={[styles.frame, styles.emptyFrame, frame]}>
                  <Text style={text('regular', 14, 20, colors.filmRoll.soft)}>첫 사진을 넣어 두세요</Text>
                  <Pressable accessibilityRole="button" onPress={onPickFirst} style={({ pressed }) => [styles.pick, pressed && { opacity: 0.85 }]}>
                    <Icon name="homePlus" size={17} />
                    <Text style={text('medium', 14, 20, colors.white)}>사진 고르기</Text>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}
      </Animated.View>
    </View>
  );
}

/** 띠 가장자리에 찍힌 주황 글씨: 칸 번호, 필름 이름, 바코드 */
function EdgeMarks({ top, number, stripWidth }: { top: number; number?: number; stripWidth: number }) {
  const edge = text('monoMedium', 10, 13, colors.filmRoll.edge, { letterSpacing: 1.5 });
  return (
    <View importantForAccessibility="no-hide-descendants" pointerEvents="none">
      {number === undefined ? null : (
        <>
          <Vertical top={top + 122} left={-14} length={26} turn="90deg">
            <Text style={text('monoSemiBold', 17, 22, colors.filmRoll.edge, { letterSpacing: 1.5 })}>{number}</Text>
          </Vertical>
          <Vertical top={top + 244} left={stripWidth - 22} length={48} turn="-90deg">
            <Text style={text('monoSemiBold', 11, 14, colors.filmRoll.edge, { letterSpacing: 1.5 })}>→ {number}A</Text>
          </Vertical>
        </>
      )}
      <Vertical top={top - 70} left={-18} length={62} turn="90deg">
        <Text style={edge}>FILM 135</Text>
      </Vertical>
      <View style={[styles.barcode, { top: top + 22, left: stripWidth - 21 }]}>
        {BARCODE.map((on, i) => (
          <View key={i} style={[styles.bar, !on && styles.barOff]} />
        ))}
      </View>
    </View>
  );
}

/** 세로로 세워 적은 글자. length는 세운 뒤의 높이 */
function Vertical({ top, left, length, turn, children }: { top: number; left: number; length: number; turn: string; children: ReactNode }) {
  return (
    <View style={[styles.vertical, { top: top + length / 2 - 8, left, width: length, transform: [{ rotate: turn }] }]}>
      {children}
    </View>
  );
}

/** 띠 위아래를 어둡게 덮어 머리글과 아래 글씨가 읽히게 한다. bottomFrom부터 아래가 어둡다 */
export function FilmFades({ bottomFrom }: { bottomFrom: number }) {
  const fade = colors.filmRoll.fade;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={[`${fade}f0`, `${fade}f0`, `${fade}00`]} locations={[0, 0.3, 1]} style={styles.topFade} />
      <LinearGradient colors={[`${fade}00`, `${fade}ed`, `${fade}ed`]} locations={[0, 0.34, 1]} style={[styles.bottomFade, { top: bottomFrom }]} />
    </View>
  );
}

/** 지금 칸 아래쪽에 테이프로 붙인 메모. 글귀와 날짜, 필름에서 몇 번째인지 적는다 */
export function FilmMemo({ photo, dayNo, number, total, top, width, slide }: { photo: Photo; dayNo?: number; number: number; total: number; top: number; width: number; slide: boolean }) {
  const memoIn = new Keyframe({
    0: { opacity: 0, transform: [{ translateY: -24 }, { rotate: '-4deg' }] },
    100: { opacity: 1, transform: [{ translateY: 0 }, { rotate: '0deg' }], easing: Easing.out(Easing.cubic) },
  })
    .duration(460)
    .delay(SLIDE_MS - 120);
  const memoOut = new Keyframe({
    0: { opacity: 1, transform: [{ translateY: 0 }] },
    100: { opacity: 0, transform: [{ translateY: -24 }], easing: ease },
  }).duration(240);
  const meta = [fmt.dotDate(photo.takenOn), dayNo === undefined ? undefined : `${dayNo}일째`, `${number}/${total}`].filter(Boolean).join(' · ');

  return (
    <Animated.View key={photo.id} entering={slide ? memoIn : undefined} exiting={memoOut} style={[styles.memoWrap, { top, left: Math.min(width - MEMO_WIDTH - 14, (width - MEMO_WIDTH) / 2 + 58) }]}>
      <View style={[styles.memo, shadows.slip]}>
        {photo.caption ? (
          // 이미 쓴 글귀는 홈에서 고칠 수 없는 글자로만 보여 준다. 고치기는 사진첩에서 한다
          <Text numberOfLines={1} style={text('pen', 31, 34, colors.binder.pen)}>
            {photo.caption}
          </Text>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="사진에 글쓰기"
            onPress={() => router.push({ pathname: '/photo-caption', params: { photoId: photo.id } })}
            style={styles.write}>
            <Icon name="pencil" size={16} />
            <Text style={text('pen', 26, 34, colors.binder.paperCaption)}>글쓰기</Text>
          </Pressable>
        )}
        <Text numberOfLines={1} style={text('mono', 10.5, 16, colors.filmRoll.meta, { letterSpacing: 0.6 })}>
          {meta}
        </Text>
        <View style={styles.tape} />
      </View>
    </Animated.View>
  );
}

/** 필름 보기의 다음 만남 줄. 정해진 만남이 없으면 적어 두라고 권한다 */
export function FilmMeetRow({ meet, today, onPress }: { meet?: ScheduleEvent; today: DateKey; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={meet ? `다음 만남 ${meet.title}, ${fmt.monthDayW(meet.date)}, ${meetDDay(meet, today)}` : '다음 만남 정하기'}
      onPress={onPress}
      style={({ pressed }) => [styles.meetRow, pressed && { opacity: 0.8 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={text('regular', 12, 16, colors.filmRoll.soft)}>{meet ? `다음 만남 · ${fmt.longDay(meet.date)}` : '다음 만남'}</Text>
        <Text numberOfLines={1} style={text('medium', 16, 21, colors.white)}>
          {meet ? meet.title : '언제 만날지 적어 두기'}
        </Text>
      </View>
      {meet ? <Text style={text('serifItalic', 36, 40, colors.white)}>{meetDDay(meet, today)}</Text> : <Icon name="homeChevron" size={15} tint={colors.white} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  strip: { position: 'absolute', top: 0, bottom: 0, backgroundColor: colors.filmRoll.base },
  moving: { position: 'absolute', top: 0, bottom: 0 },
  hole: { position: 'absolute', ...HOLE, borderRadius: 3.5, backgroundColor: colors.filmRoll.hole },
  frame: { position: 'absolute', borderRadius: 2, overflow: 'hidden', backgroundColor: colors.film.frameEmpty },
  emptyFrame: { alignItems: 'center', justifyContent: 'center', gap: 14 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 20, borderRadius: 22, backgroundColor: colors.binder.pen },
  vertical: { position: 'absolute', height: 16, alignItems: 'center', justifyContent: 'center' },
  barcode: { position: 'absolute', width: 12, gap: 9.4 },
  bar: { height: 4, backgroundColor: colors.filmRoll.edge },
  barOff: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.filmRoll.edge },
  topFade: { position: 'absolute', left: 0, right: 0, top: 0, height: 190 },
  bottomFade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  memoWrap: { position: 'absolute', width: MEMO_WIDTH },
  memo: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 18,
    gap: 4,
    backgroundColor: colors.binder.tracing,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    transform: [{ rotate: '2.5deg' }],
  },
  write: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 34 },
  tape: { position: 'absolute', left: 98, top: -12, width: 58, height: 20, backgroundColor: colors.filmRoll.tape, transform: [{ rotate: '-5deg' }] },
  meetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 22,
    paddingTop: 13,
    paddingBottom: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.filmRoll.rule,
  },
});
