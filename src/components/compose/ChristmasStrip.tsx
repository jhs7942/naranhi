import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

/** 크리스마스 띠의 색 (앱 기본 색과 어울리게 채도를 조금 낮췄다) */
const XMAS = { tree: '#3f8f5a', treeDark: '#2f7448', star: '#f2c94c', red: '#d2524a', ribbon: '#f6e3a1', snow: '#ffffff', ground: '#eef3f6' };

/** 띠 높이 */
const HEIGHT = 46;

/**
 * 일기 작성 화면 아래쪽 크리스마스 꾸밈 (12월 15일~25일).
 * 눈 덮인 언덕 위에 작은 트리·선물 상자가 있고 눈송이가 천천히 내린다.
 * 그림 파일 없이 View로만 그려 어느 기기에서나 똑같이 보인다. 터치는 막지 않는다
 */
export function ChristmasStrip() {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.strip}>
      {/* 눈송이: 위치·크기·속도를 조금씩 달리해 자연스럽게 */}
      {FLAKES.map((f, i) => (
        <Snowflake key={i} {...f} />
      ))}
      {/* 위쪽에 늘어진 꼬마 전구 줄 */}
      <View style={styles.wire} />
      <View style={styles.lights}>
        {LIGHTS.map((color, i) => (
          <View key={i} style={[styles.bulb, { backgroundColor: color, marginTop: i % 2 ? 4 : 1 }]} />
        ))}
      </View>
      {/* 눈 덮인 바닥 */}
      <View style={styles.ground} />
      {/* 트리와 선물 */}
      <View style={styles.scene}>
        <Tree size={30} star />
        <Present color={XMAS.red} />
        <View style={{ flex: 1 }} />
        <Present color={XMAS.tree} small />
        <Tree size={22} />
        <Tree size={34} star />
      </View>
    </View>
  );
}

/** 전구 색. 빨강·노랑·초록·파랑을 번갈아 단다 */
const LIGHTS = Array.from({ length: 14 }, (_, i) => ['#e0645c', '#f2c94c', '#5fae78', '#7fa6dd'][i % 4]);

const FLAKES = [
  { left: '8%', size: 4, duration: 5200, delay: 0 },
  { left: '22%', size: 3, duration: 6400, delay: 1800 },
  { left: '37%', size: 5, duration: 5800, delay: 900 },
  { left: '51%', size: 3, duration: 7000, delay: 2600 },
  { left: '64%', size: 4, duration: 6000, delay: 400 },
  { left: '78%', size: 3, duration: 6800, delay: 3200 },
  { left: '91%', size: 5, duration: 5400, delay: 1300 },
] as const;

/** 위에서 바닥까지 천천히 내려오며 좌우로 살짝 흔들리는 눈송이 */
function Snowflake({ left, size, duration, delay }: (typeof FLAKES)[number]) {
  // 애니메이션 값은 한 번만 만든다
  const [fall] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([Animated.delay(delay), Animated.timing(fall, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true })]),
    );
    loop.start();
    return () => loop.stop();
  }, [fall, duration, delay]);
  const translateY = fall.interpolate({ inputRange: [0, 1], outputRange: [-size, HEIGHT - 8] });
  const translateX = fall.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, 3, 0, -3, 0] });
  const opacity = fall.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 1, 1, 0] });
  return (
    <Animated.View
      style={[styles.flake, { left, width: size, height: size, borderRadius: size / 2, opacity, transform: [{ translateY }, { translateX }] }]}
    />
  );
}

/** 삼각형 두 겹으로 만든 작은 트리. star면 꼭대기에 노란 별(동그라미) */
function Tree({ size, star }: { size: number; star?: boolean }) {
  const half = size / 2;
  return (
    <View style={{ alignItems: 'center', marginHorizontal: 3 }}>
      {star ? <View style={[styles.star, { marginBottom: -2 }]} /> : null}
      {/* 위 칸 (작은 삼각형) */}
      <View style={[styles.triangle, { borderLeftWidth: half * 0.7, borderRightWidth: half * 0.7, borderBottomWidth: size * 0.45, borderBottomColor: XMAS.tree }]} />
      {/* 아래 칸 (큰 삼각형, 위 칸과 살짝 겹친다) */}
      <View style={[styles.triangle, { marginTop: -size * 0.18, borderLeftWidth: half, borderRightWidth: half, borderBottomWidth: size * 0.55, borderBottomColor: XMAS.treeDark }]} />
      {/* 줄기 */}
      <View style={{ width: size * 0.16, height: size * 0.14, backgroundColor: '#8a6a4f' }} />
    </View>
  );
}

/** 리본을 십자로 두른 선물 상자 */
function Present({ color, small }: { color: string; small?: boolean }) {
  const size = small ? 11 : 14;
  return (
    <View style={{ width: size, height: size, marginHorizontal: 3, backgroundColor: color, borderRadius: 2, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[StyleSheet.absoluteFill, { left: size / 2 - 1, width: 2, backgroundColor: XMAS.ribbon }]} />
      <View style={[StyleSheet.absoluteFill, { top: size / 2 - 1, height: 2, backgroundColor: XMAS.ribbon }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { height: HEIGHT, overflow: 'hidden', backgroundColor: '#f3f7fa' },
  wire: { position: 'absolute', left: 0, right: 0, top: 3, height: 1, backgroundColor: '#c9d3da' },
  lights: { position: 'absolute', left: 10, right: 10, top: 2, flexDirection: 'row', justifyContent: 'space-between' },
  bulb: { width: 5, height: 7, borderRadius: 3 },
  ground: { position: 'absolute', left: -20, right: -20, bottom: -14, height: 26, borderRadius: 40, backgroundColor: XMAS.ground },
  scene: { position: 'absolute', left: 14, right: 14, bottom: 4, flexDirection: 'row', alignItems: 'flex-end' },
  triangle: { width: 0, height: 0, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderStyle: 'solid' },
  star: { width: 6, height: 6, borderRadius: 3, backgroundColor: XMAS.star },
  // 밝은 배경에서도 보이게 눈송이 테두리를 연한 하늘색으로
  flake: { position: 'absolute', top: 0, backgroundColor: XMAS.snow, borderWidth: 1, borderColor: '#bccfdc' },
});
