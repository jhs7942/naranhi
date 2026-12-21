import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, Keyframe } from 'react-native-reanimated';

import { Icon } from '@/components/ui';
import type { Photo } from '@/data/types';
import { fmt } from '@/lib/date';
import { colors, shadows, text } from '@/theme/tokens';
import { FOOTER_HEIGHT, SHUFFLE_CENTER_RIGHT, SLIPS_BOTTOM } from './HomeSlips';
import { SPINE } from './Sleeve';

/** 인화지의 흰 테두리 */
const FRAME = 11;
const TOP = 14;
const MEMO = { width: 218, height: 152 };
/** 메모가 사진 아래쪽을 덮는 높이 */
const MEMO_OVERLAP = 66;
/** 글귀가 이보다 길면 글씨를 줄여 두 줄에 넣는다 */
const LONG_CAPTION = 14;

const LIFT_MS = 800;
const ease = Easing.inOut(Easing.cubic);

interface Area {
  width: number;
  height: number;
}

/** 원본 비율을 지키면서 속지의 남은 자리에 들어가는 가장 큰 크기와 위치 */
function place(photo: Photo, area: Area) {
  const maxW = area.width - SPINE - 44;
  const maxH = area.height - SLIPS_BOTTOM - TOP - (MEMO.height - MEMO_OVERLAP);
  const scale = Math.max(0, Math.min((maxW - FRAME * 2) / photo.width, (maxH - FRAME * 2) / photo.height));
  const width = Math.floor(photo.width * scale) + FRAME * 2;
  const height = Math.floor(photo.height * scale) + FRAME * 2;
  const centerX = Math.min(area.width * 0.635, area.width - 26 - width / 2);
  // 가로 사진처럼 낮으면 사진과 메모를 한 덩어리로 보고 가운데에 둔다
  const top = TOP + Math.max(0, (maxH - height) / 2);
  return { width, height, left: centerX - width / 2, top, memoTop: top + height - MEMO_OVERLAP };
}

/**
 * 속지에 끼운 사진과 그 위의 트레이싱지 메모.
 * fly면(다른 추억을 눌러 바뀐 사진) 사진이 '다른 추억' 라벨에서 떠올라 제자리에 놓이고, 메모가 뒤따라 얹힌다.
 * 기기에서 '동작 줄이기'를 켰으면 Reanimated가 움직임을 건너뛴다.
 */
export function MemoryPhoto({ photo, dayNo, area, fly }: { photo: Photo; dayNo?: number; area: Area; fly: boolean }) {
  const box = place(photo, area);
  const dateLabel = fmt.monthDayW(photo.takenOn);
  // 사진 가운데에서 라벨 가운데(속지 오른쪽 아래 바깥)까지의 거리
  const fromX = area.width - SHUFFLE_CENTER_RIGHT - (box.left + box.width / 2);
  const fromY = area.height + FOOTER_HEIGHT / 2 - (box.top + box.height / 2);

  const photoIn = new Keyframe({
    0: { opacity: 0, transform: [{ translateX: fromX }, { translateY: fromY }, { scale: 0.12 }] },
    15: { opacity: 1, transform: [{ translateX: fromX * 0.96 }, { translateY: fromY * 0.94 }, { scale: 0.17 }] },
    100: { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }], easing: ease },
  }).duration(LIFT_MS);
  const photoOut = new Keyframe({
    0: { opacity: 1, transform: [{ translateY: 0 }, { rotate: '0deg' }] },
    100: { opacity: 0, transform: [{ translateY: -96 }, { rotate: '-3deg' }], easing: ease },
  }).duration(360);
  const memoIn = new Keyframe({
    0: { opacity: 0, transform: [{ translateY: -30 }, { rotate: '-7deg' }] },
    100: { opacity: 1, transform: [{ translateY: 0 }, { rotate: '0deg' }], easing: Easing.out(Easing.cubic) },
  })
    .duration(500)
    .delay(LIFT_MS);
  const memoOut = new Keyframe({
    0: { opacity: 1, transform: [{ translateY: 0 }] },
    100: { opacity: 0, transform: [{ translateY: -30 }], easing: ease },
  }).duration(260);

  return (
    <>
      <Animated.View
        key={`photo-${photo.id}`}
        entering={fly ? photoIn : undefined}
        exiting={photoOut}
        style={[styles.abs, { left: box.left, top: box.top, width: box.width, height: box.height }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${dayNo === undefined ? '' : dayNo + '일째, '}${dateLabel} 기록 보기`}
          onPress={() => router.push({ pathname: '/record/[date]', params: { date: photo.takenOn } })}
          style={[styles.print, shadows.print]}>
          <Image source={require('@/assets/textures/paper.jpg')} style={StyleSheet.absoluteFill} contentFit="cover" />
          <Image source={photo.source} style={styles.image} contentFit="cover" />
        </Pressable>
      </Animated.View>

      <Animated.View key={`memo-${photo.id}`} entering={fly ? memoIn : undefined} exiting={memoOut} style={[styles.abs, MEMO, { left: SPINE + 10, top: box.memoTop }]}>
        <View style={[styles.memo, shadows.slip]}>
          {photo.caption ? (
            // 이미 쓴 글귀는 홈에서 고칠 수 없는 글자로만 보여 준다. 고치기는 사진첩에서 한다
            <View style={styles.caption}>
              <Text numberOfLines={2} style={photo.caption.length > LONG_CAPTION ? text('pen', 26, 30, colors.binder.pen) : text('pen', 32, 35, colors.binder.pen)}>
                {photo.caption}
              </Text>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="사진에 글쓰기"
              onPress={() => router.push({ pathname: '/photo-caption', params: { photoId: photo.id } })}
              style={[styles.caption, styles.write]}>
              <Icon name="pencil" size={16} />
              <Text style={text('pen', 24, 28, colors.binder.paperCaption)}>글쓰기</Text>
            </Pressable>
          )}
          <View style={styles.dateRow}>
            <Text style={text('pen', 24, 28, colors.binder.pen)}>{fmt.dotMonthDayW(photo.takenOn)}</Text>
            {dayNo === undefined ? null : (
              <View style={styles.circled}>
                <Image source={require('@/assets/figma/pen-circle-day.svg')} style={StyleSheet.absoluteFill} contentFit="fill" />
                <Text style={text('pen', 24, 28, colors.binder.pen)}>{dayNo}일째</Text>
              </View>
            )}
          </View>
        </View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  print: { flex: 1, backgroundColor: colors.binder.paper, transform: [{ rotate: '3deg' }] },
  image: { position: 'absolute', left: FRAME, right: FRAME, top: FRAME, bottom: FRAME },
  memo: {
    flex: 1,
    paddingTop: 16,
    paddingHorizontal: 20,
    backgroundColor: colors.binder.tracing,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    transform: [{ rotate: '-3deg' }],
  },
  caption: { height: 76, justifyContent: 'center' },
  write: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 8 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 36 },
  circled: { height: 36, paddingHorizontal: 17, alignItems: 'center', justifyContent: 'center' },
});
