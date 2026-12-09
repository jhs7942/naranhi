import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { colors } from '@/theme/tokens';

// 배경 없는 빨간 하트(#E5484D). sent-heart.png는 흰 동그라미 배경이 있어 움직이면 둔해 보여서 쓰지 않는다
const HEART = require('@/assets/figma/ic-heart.svg');

/** 효과 전체 크기. 큰 하트가 이 상자 한가운데에서 시작한다 */
export const BURST_SIZE = 140;
/** 큰 하트 크기 */
const MAIN = 46;
/** 효과가 끝나는 시간(ms). 부르는 쪽은 이 뒤에 컴포넌트를 내린다 */
export const BURST_MS = 1_700;

/** 퍼져 나가는 작은 하트들: 각도(도, 0이 오른쪽, -90이 위), 거리, 크기, 시작 지연 */
const SPARKS = [
  { angle: -90, distance: 52, size: 15, delay: 90 },
  { angle: -140, distance: 48, size: 12, delay: 140 },
  { angle: -40, distance: 50, size: 13, delay: 120 },
  { angle: -175, distance: 40, size: 10, delay: 200 },
  { angle: -5, distance: 42, size: 11, delay: 180 },
  { angle: -115, distance: 62, size: 9, delay: 240 },
  { angle: -65, distance: 60, size: 10, delay: 260 },
];

/**
 * '보고 싶어'를 보낸 뒤 나오는 하트 효과.
 * 1. 큰 하트가 작게 시작해 통 튀어 오르며 살짝 흔들린다
 * 2. 동그란 물결이 퍼지고, 작은 하트들이 사방으로 흩어진다
 * 3. 모두 위로 둥실 떠오르며 사라진다
 * 기기에서 '동작 줄이기'를 켰으면 움직임 없이 나타났다 사라지기만 한다.
 */
export function SentHeartBurst() {
  const reduced = useReducedMotion();
  return (
    <View style={styles.box}>
      {reduced ? null : <Ring />}
      {reduced ? null : SPARKS.map((spark) => <Spark key={spark.angle} {...spark} />)}
      <MainHeart reduced={reduced} />
    </View>
  );
}

function MainHeart({ reduced }: { reduced: boolean }) {
  const scale = useSharedValue(reduced ? 1 : 0.2);
  const rotate = useSharedValue(0);
  const rise = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      opacity.value = withSequence(withTiming(1, { duration: 200 }), withDelay(1_100, withTiming(0, { duration: 300 })));
      return;
    }
    // 톡 튀어나오기: 크게 부풀었다가 제자리로
    opacity.value = withSequence(withTiming(1, { duration: 120 }), withDelay(1_050, withTiming(0, { duration: 450 })));
    scale.value = withSequence(withSpring(1.25, { damping: 6, stiffness: 260 }), withSpring(1, { damping: 9, stiffness: 180 }), withDelay(650, withTiming(0.85, { duration: 450 })));
    // 두근거리듯 좌우로 한 번 흔들기
    rotate.value = withDelay(
      150,
      withSequence(withTiming(-10, { duration: 110 }), withTiming(8, { duration: 130 }), withTiming(-4, { duration: 120 }), withTiming(0, { duration: 120 })),
    );
    // 마지막에 위로 둥실
    rise.value = withDelay(800, withTiming(-46, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [reduced, opacity, scale, rotate, rise]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: rise.value }, { scale: scale.value }, { rotate: `${rotate.value}deg` }],
  }));
  return (
    <Animated.View style={[styles.main, style]}>
      <Image source={HEART} style={StyleSheet.absoluteFill} contentFit="contain" />
    </Animated.View>
  );
}

/** 하트 뒤로 한 번 퍼지는 연한 분홍 빛 */
function Ring() {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(60, withTiming(1, { duration: 650, easing: Easing.out(Easing.quad) }));
  }, [progress]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.35 * (1 - progress.value),
    transform: [{ scale: 0.3 + progress.value * 1.2 }],
  }));
  return <Animated.View style={[styles.ring, style]} />;
}

function Spark({ angle, distance, size, delay }: (typeof SPARKS)[number]) {
  const progress = useSharedValue(0);
  const drift = useSharedValue(0);
  useEffect(() => {
    // 바깥으로 빠르게 튀어 나갔다가 천천히 위로 떠오른다
    progress.value = withDelay(delay, withTiming(1, { duration: 520, easing: Easing.out(Easing.back(1.6)) }));
    drift.value = withDelay(delay + 300, withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }));
  }, [delay, progress, drift]);

  const rad = (angle * Math.PI) / 180;
  const style = useAnimatedStyle(() => ({
    // 나타날 때 켜지고, 떠오르면서 꺼진다
    opacity: Math.min(1, progress.value * 2) * (1 - drift.value),
    transform: [
      { translateX: Math.cos(rad) * distance * progress.value },
      { translateY: Math.sin(rad) * distance * progress.value - drift.value * 28 },
      { scale: 0.3 + progress.value * 0.7 - drift.value * 0.3 },
      { rotate: `${(angle + 90) * 0.25}deg` },
    ],
  }));
  return (
    <Animated.View style={[styles.spark, { width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }, style]}>
      <Image source={HEART} style={StyleSheet.absoluteFill} contentFit="contain" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { width: BURST_SIZE, height: BURST_SIZE, pointerEvents: 'none' },
  main: { position: 'absolute', left: (BURST_SIZE - MAIN) / 2, top: (BURST_SIZE - MAIN) / 2, width: MAIN, height: MAIN },
  ring: {
    position: 'absolute',
    left: (BURST_SIZE - 80) / 2,
    top: (BURST_SIZE - 80) / 2,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.red,
  },
  spark: { position: 'absolute', left: BURST_SIZE / 2, top: BURST_SIZE / 2 },
});
