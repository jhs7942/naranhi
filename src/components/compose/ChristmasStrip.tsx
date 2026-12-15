import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type DimensionValue } from 'react-native';

/**
 * 크리스마스 띠의 색. juice B안(파스텔) 팔레트를 그대로 가져왔다.
 * 앱의 흰 화면·먹색 글씨와 어울리게 채도가 낮은 세이지·로즈·피치 톤이다
 */
const XMAS = {
  cream: '#fbf7f5',
  rail: '#f7f5f1',
  hillBack: '#eef0ec',
  snow: '#ffffff',
  snowShade: '#e3e8e4',
  leaf: '#7a937c',
  leafLight: '#8ea590',
  trunk: '#8d745d',
  rose: '#e8b4a8',
  roseDeep: '#c47a6c',
  ribbon: '#f3e3dc',
  bow: '#f6e8e2',
  bowLine: '#e8d3cc',
  bulbOff: '#f7f8f4',
  bulbLine: '#d9ded9',
  wire: '#dfe3de',
  flake: '#e2e7e3',
  coal: '#3a3834',
  cheek: '#f1c6bd',
};
/** 전구가 켜졌을 때 색 (따뜻한 흰빛·연두·로즈·피치) */
const BULB_ON = ['#ffe9d6', '#dcefd9', '#f2c2b8', '#f6dccb'];

/** 띠 높이. 위쪽 30px 정도는 흰 화면에서 서서히 물드는 그라디언트 구간이다 */
const HEIGHT = 112;

/**
 * 일기 작성 화면 아래쪽 크리스마스 꾸밈 (12월 15일~25일).
 * - 위는 글쓰기 영역의 흰색에서 크림색으로 서서히 물들고, 아래는 눈 덮인 땅이 툴바의 흰색으로 이어진다 (경계선 없음)
 * - 가운데에 서로 기대 선 눈사람 둘(커플)과 그 사이로 떠오르는 하트가 주인공
 * - 왼쪽엔 큰 트리와 작은 트리, 오른쪽엔 선물 상자와 트리. 위로는 늘어진 파스텔 전구가 반짝이고 눈이 내린다
 * 그림 파일 없이 View로만 그려 어느 기기에서나 똑같이 보인다. 터치는 막지 않는다
 */
export function ChristmasStrip() {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.strip}>
      {/* 배경: 흰색 → 크림색 (위가 투명해서 글쓰기 영역과 경계 없이 이어진다) */}
      <LinearGradient colors={['rgba(251,247,245,0)', XMAS.cream, XMAS.rail]} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} />

      {/* 늘어진 전구 줄 */}
      <Garland />

      {/* 먼 눈송이 (언덕 뒤) */}
      {FLAKES.slice(0, 5).map((f, i) => (
        <Snowflake key={`b${i}`} {...f} />
      ))}

      {/* 뒤 언덕 */}
      <View style={[styles.hill, { left: -50, width: 230, height: 64, bottom: -20, backgroundColor: XMAS.hillBack }]} />
      <View style={[styles.hill, { right: -60, width: 250, height: 70, bottom: -24, backgroundColor: XMAS.hillBack }]} />

      {/* 뒤쪽 작은 트리들 (멀리 있는 느낌으로 연하게) */}
      <PopIn delay={0} style={{ position: 'absolute', left: 58, bottom: 28 }}>
        <Tree size={26} color={XMAS.leafLight} />
      </PopIn>
      <PopIn delay={40} style={{ position: 'absolute', right: 96, bottom: 30 }}>
        <Tree size={22} color={XMAS.leafLight} />
      </PopIn>

      {/* 앞 언덕: 흰 눈. 아래 툴바의 흰색과 그대로 이어진다 */}
      <View style={[styles.hill, styles.hillFront, { left: -30, right: -30, height: 52, bottom: -30 }]} />

      {/* 왼쪽: 큰 트리 */}
      <PopIn delay={80} style={{ position: 'absolute', left: 16, bottom: 12 }}>
        <Tree size={52} color={XMAS.leaf} star ornaments />
      </PopIn>

      {/* 가운데: 서로 기대 선 눈사람 커플과 떠오르는 하트 */}
      <PopIn delay={160} style={{ position: 'absolute', left: '50%', bottom: 10, marginLeft: -40 }}>
        <SnowCouple />
      </PopIn>

      {/* 오른쪽: 선물 상자 둘과 트리 */}
      <PopIn delay={220} style={{ position: 'absolute', right: 64, bottom: 12 }}>
        <Present size={22} box={XMAS.roseDeep} lid={XMAS.rose} hop />
      </PopIn>
      <PopIn delay={260} style={{ position: 'absolute', right: 46, bottom: 12 }}>
        <Present size={14} box={XMAS.rose} lid={XMAS.leaf} />
      </PopIn>
      <PopIn delay={120} style={{ position: 'absolute', right: 12, bottom: 12 }}>
        <Tree size={40} color={XMAS.leaf} star />
      </PopIn>

      {/* 반짝이 */}
      <Sparkle left="31%" top={50} size={9} delay={0} />
      <Sparkle left="69%" top={44} size={7} delay={900} />
      <Sparkle left="88%" top={38} size={6} delay={1700} />

      {/* 가까운 눈송이 (장면 앞) */}
      {FLAKES.slice(5).map((f, i) => (
        <Snowflake key={`f${i}`} {...f} />
      ))}
    </View>
  );
}

/* ───────── 애니메이션 도우미 ───────── */

/** 처음 열 때 아래에서 통통 튀어 올라오는 등장 효과 */
function PopIn({ delay, style, children }: { delay: number; style: object; children: ReactNode }) {
  const [rise] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.sequence([Animated.delay(delay), Animated.spring(rise, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true })]);
    anim.start();
    return () => anim.stop();
  }, [rise, delay]);
  const translateY = rise.interpolate({ inputRange: [0, 1], outputRange: [30, 0] });
  return <Animated.View style={[style, { transform: [{ translateY }] }]}>{children}</Animated.View>;
}

/** 0→1→0을 계속 오가는 값. 반짝임·숨쉬기·흔들기에 쓴다 */
function usePulse(duration: number, delay = 0) {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const ease = Easing.inOut(Easing.sin);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: duration / 2, easing: ease, useNativeDriver: true }),
        Animated.timing(value, { toValue: 0, duration: duration / 2, easing: ease, useNativeDriver: true }),
      ]),
    );
    // 시작을 어긋나게 해서 한꺼번에 움직이지 않게 한다
    const timer = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(timer);
      loop.stop();
    };
  }, [value, duration, delay]);
  return value;
}

/* ───────── 전구 줄 ───────── */

/** 전구 수. 줄이 U자로 두 번 늘어진다 */
const BULBS = 11;

function Garland() {
  return (
    <View style={styles.garland}>
      {Array.from({ length: BULBS }, (_, i) => {
        // 사인 곡선으로 처지는 깊이를 정해 줄이 늘어진 것처럼 보이게 한다
        const sag = Math.abs(Math.sin((i / (BULBS - 1)) * Math.PI * 2)) * 8;
        return <Bulb key={i} on={BULB_ON[i % BULB_ON.length]} top={sag} duration={2400 + (i % 3) * 300} delay={(i * 370) % 2000} />;
      })}
    </View>
  );
}

/** 꺼진 흰 전구 위에 켜진 색이 서서히 차오르는 꼬마 전구 */
function Bulb({ on, top, duration, delay }: { on: string; top: number; duration: number; delay: number }) {
  const glow = usePulse(duration, delay);
  const scale = glow.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.3] });
  return (
    <View style={{ alignItems: 'center', marginTop: top }}>
      <View style={styles.bulbStem} />
      <View style={styles.bulbCap} />
      <View style={{ alignItems: 'center', justifyContent: 'center' }}>
        {/* 은은히 번지는 빛 */}
        <Animated.View style={[styles.halo, { backgroundColor: on, opacity: glow, transform: [{ scale }] }]} />
        <View style={styles.bulb}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: on, opacity: glow }]} />
        </View>
      </View>
    </View>
  );
}

/* ───────── 반짝이 · 눈송이 ───────── */

/** 가는 막대 두 개를 엇갈려 만든 ✦ 모양. 커졌다 사라졌다 한다 */
function Sparkle({ left, top, size, delay }: { left: DimensionValue; top: number; size: number; delay: number }) {
  const twinkle = usePulse(2600, delay);
  const scale = twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  return (
    <Animated.View style={{ position: 'absolute', left, top, width: size, height: size, opacity: twinkle, transform: [{ scale }, { rotate: '45deg' }] }}>
      <View style={[styles.sparkBar, { left: size / 2 - 0.75, top: 0, width: 1.5, height: size }]} />
      <View style={[styles.sparkBar, { top: size / 2 - 0.75, left: 0, height: 1.5, width: size }]} />
    </Animated.View>
  );
}

const FLAKES: { left: DimensionValue; size: number; duration: number; delay: number; sway: number }[] = [
  // 먼 눈송이: 작고 느리게
  { left: '7%', size: 3, duration: 7800, delay: 0, sway: 3 },
  { left: '26%', size: 3, duration: 8600, delay: 2400, sway: 2 },
  { left: '45%', size: 2.5, duration: 8000, delay: 1100, sway: 3 },
  { left: '74%', size: 3, duration: 8800, delay: 3600, sway: 2 },
  { left: '93%', size: 2.5, duration: 7600, delay: 700, sway: 3 },
  // 가까운 눈송이: 크고 빠르게, 더 크게 흔들린다
  { left: '16%', size: 5, duration: 5600, delay: 1600, sway: 6 },
  { left: '38%', size: 6, duration: 6000, delay: 300, sway: 7 },
  { left: '61%', size: 5, duration: 5400, delay: 2600, sway: 6 },
  { left: '84%', size: 6, duration: 6200, delay: 1200, sway: 7 },
];

/** 위에서 바닥까지 천천히 내려오며 좌우로 흔들리는 눈송이 */
function Snowflake({ left, size, duration, delay, sway }: (typeof FLAKES)[number]) {
  const [fall] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([Animated.delay(delay), Animated.timing(fall, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true })]),
    );
    loop.start();
    return () => loop.stop();
  }, [fall, duration, delay]);
  // 그라디언트가 물드는 위쪽부터 내려오기 시작한다
  const translateY = fall.interpolate({ inputRange: [0, 1], outputRange: [24, HEIGHT - 12] });
  const translateX = fall.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, sway, 0, -sway, 0] });
  const opacity = fall.interpolate({ inputRange: [0, 0.12, 0.85, 1], outputRange: [0, 1, 1, 0] });
  return (
    <Animated.View
      style={[styles.flake, { left, width: size, height: size, borderRadius: size / 2, opacity, transform: [{ translateY }, { translateX }] }]}
    />
  );
}

/* ───────── 트리 ───────── */

/** 오너먼트 위치(트리 크기 대비 비율)와 색 */
const ORNAMENTS = [
  { x: -0.12, y: 0.38, color: XMAS.rose },
  { x: 0.13, y: 0.52, color: XMAS.bulbOff },
  { x: -0.18, y: 0.66, color: XMAS.roseDeep },
  { x: 0.08, y: 0.74, color: XMAS.rose },
];

/** 삼각형 세 겹으로 만든 트리. star면 꼭대기에 숨 쉬는 로즈색 별, ornaments면 동그란 장식 */
function Tree({ size, color, star, ornaments }: { size: number; color: string; star?: boolean; ornaments?: boolean }) {
  const half = size / 2;
  const layers = [
    { w: half * 0.5, h: size * 0.32, overlap: 0 },
    { w: half * 0.76, h: size * 0.38, overlap: size * 0.15 },
    { w: half, h: size * 0.42, overlap: size * 0.17 },
  ];
  const starSize = Math.max(6, size * 0.15);
  return (
    <View style={{ alignItems: 'center' }}>
      {star ? <Star size={starSize} /> : null}
      {layers.map((l, i) => (
        <View
          key={i}
          style={[styles.triangle, { marginTop: -l.overlap, borderLeftWidth: l.w, borderRightWidth: l.w, borderBottomWidth: l.h, borderBottomColor: color }]}
        />
      ))}
      {/* 줄기 */}
      <View style={{ width: size * 0.13, height: size * 0.11, backgroundColor: XMAS.trunk }} />
      {ornaments
        ? ORNAMENTS.map((o, i) => (
            <View
              key={i}
              style={[styles.ornament, { left: size / 2 + o.x * size - 2.5, top: (star ? starSize * 0.65 : 0) + o.y * size, backgroundColor: o.color }]}
            />
          ))
        : null}
    </View>
  );
}

/** 커졌다 작아지며 살짝 기우는 로즈색 별 (사각형 두 개를 겹쳐 8각 별처럼) */
function Star({ size }: { size: number }) {
  const breathe = usePulse(2400);
  const scale = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.2] });
  const rotate = breathe.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '22deg'] });
  return (
    <Animated.View style={{ width: size, height: size, marginBottom: -size * 0.35, zIndex: 1, transform: [{ scale }, { rotate }] }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: XMAS.rose, borderRadius: 1.5 }]} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: XMAS.rose, borderRadius: 1.5, transform: [{ rotate: '45deg' }] }]} />
    </Animated.View>
  );
}

/* ───────── 눈사람 커플 ───────── */

/**
 * 서로를 향해 기대 선 눈사람 둘. 커플 일기 앱이라 둘이 나란히 서 있게 했다.
 * 왼쪽은 모자, 오른쪽은 귀마개. 번갈아 몸을 기울이고, 사이로 작은 하트가 떠오른다
 */
function SnowCouple() {
  return (
    // 장면의 주인공이라 다른 소품보다 조금 크게 (아래를 기준으로 키운다)
    <View style={{ width: 80, height: 62, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 6, transform: [{ translateY: -4 }, { scale: 1.15 }] }}>
      <Heart />
      <Snowman hat lean={-1} delay={0} />
      <Snowman lean={1} delay={700} />
    </View>
  );
}

/** 눈사람 하나. lean -1은 왼쪽 눈사람(오른쪽 친구를 본다), 1은 오른쪽 눈사람 */
function Snowman({ hat, lean, delay }: { hat?: boolean; lean: -1 | 1; delay: number }) {
  const sway = usePulse(3200, delay);
  // 상대 쪽으로 기울었다가 바로 서기를 반복한다
  const rotate = sway.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${-lean * 7}deg`] });
  const translateY = sway.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -1.5, 0] });
  // 바깥쪽 팔로 손을 흔든다
  const wave = usePulse(1400, delay + 300);
  const armRotate = wave.interpolate({ inputRange: [0, 1], outputRange: [`${lean * 20}deg`, `${lean * 45}deg`] });
  return (
    <Animated.View style={{ alignItems: 'center', transform: [{ translateY }, { rotate }] }}>
      {/* 모자 또는 귀마개 */}
      {hat ? (
        <View style={{ alignItems: 'center', marginBottom: -2, zIndex: 2 }}>
          <View style={{ width: 11, height: 9, backgroundColor: XMAS.coal, borderTopLeftRadius: 2, borderTopRightRadius: 2 }}>
            <View style={{ position: 'absolute', bottom: 2, left: 0, right: 0, height: 2, backgroundColor: XMAS.roseDeep }} />
          </View>
          <View style={{ width: 17, height: 2.5, borderRadius: 1.5, backgroundColor: XMAS.coal }} />
        </View>
      ) : (
        <View style={{ position: 'absolute', top: 3, width: 23, height: 9, zIndex: 2 }}>
          <View style={[styles.earmuff, { left: 0 }]} />
          <View style={[styles.earmuff, { right: 0 }]} />
          <View style={styles.earmuffBand} />
        </View>
      )}
      {/* 머리 */}
      <View style={[styles.snowBall, { width: 20, height: 20, borderRadius: 10, marginTop: hat ? 0 : 8 }]}>
        <View style={[styles.eye, { left: 5.5 }]} />
        <View style={[styles.eye, { right: 5.5 }]} />
        <View style={[styles.cheek, { left: 2.5 }]} />
        <View style={[styles.cheek, { right: 2.5 }]} />
        {/* 당근 코: 상대 쪽을 본다 */}
        <View
          style={[
            styles.nose,
            lean === -1 ? { left: 9.5, borderLeftWidth: 5.5, borderLeftColor: XMAS.roseDeep } : { right: 9.5, borderRightWidth: 5.5, borderRightColor: XMAS.roseDeep },
          ]}
        />
      </View>
      {/* 목도리 */}
      <View style={styles.scarf} />
      <View style={[styles.scarfTail, lean === -1 ? { left: 5 } : { right: 5 }]} />
      {/* 몸통 */}
      <View style={[styles.snowBall, { width: 28, height: 26, borderRadius: 14, marginTop: -3 }]}>
        <View style={[styles.button, { top: 7 }]} />
        <View style={[styles.button, { top: 14 }]} />
      </View>
      {/* 나뭇가지 팔 (바깥쪽) */}
      <Animated.View style={[styles.arm, lean === -1 ? { left: -8 } : { right: -8 }, { transform: [{ rotate: armRotate }] }]} />
    </Animated.View>
  );
}

/** 두 눈사람 사이로 천천히 떠올랐다 사라지는 작은 하트 (동그라미 둘 + 마름모) */
function Heart() {
  const [float] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(1200),
        Animated.timing(float, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [float]);
  const translateY = float.interpolate({ inputRange: [0, 1], outputRange: [0, -18] });
  const opacity = float.interpolate({ inputRange: [0, 0.2, 0.7, 1], outputRange: [0, 1, 1, 0] });
  const scale = float.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 1, 0.9] });
  return (
    <Animated.View style={{ position: 'absolute', top: 2, left: 36, width: 9, height: 9, zIndex: 3, opacity, transform: [{ translateY }, { scale }] }}>
      <View style={[styles.heartPart, { left: 0, top: 0 }]} />
      <View style={[styles.heartPart, { left: 3.6, top: 0 }]} />
      <View style={{ position: 'absolute', left: 1.6, top: 1.8, width: 5.6, height: 5.6, backgroundColor: XMAS.roseDeep, transform: [{ rotate: '45deg' }] }} />
    </Animated.View>
  );
}

/* ───────── 선물 상자 ───────── */

/** 뚜껑·리본·나비 매듭이 있는 선물 상자. hop이면 몇 초마다 폴짝 뛴다 */
function Present({ size, box, lid, hop }: { size: number; box: string; lid: string; hop?: boolean }) {
  const [jump] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!hop) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(3000),
        Animated.timing(jump, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(jump, { toValue: 0, duration: 300, easing: Easing.bounce, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [jump, hop]);
  const translateY = jump.interpolate({ inputRange: [0, 1], outputRange: [0, -8] });
  const scaleY = jump.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const bow = size * 0.3;
  return (
    <Animated.View style={{ alignItems: 'center', transform: [{ translateY }, { scaleY }] }}>
      {/* 나비 매듭 */}
      <View style={{ flexDirection: 'row', marginBottom: -1 }}>
        <View style={[styles.bowLoop, { width: bow, height: bow * 0.75, marginRight: -1, transform: [{ rotate: '-18deg' }] }]} />
        <View style={[styles.bowLoop, { width: bow, height: bow * 0.75, marginLeft: -1, transform: [{ rotate: '18deg' }] }]} />
      </View>
      {/* 뚜껑 (몸통보다 살짝 넓다) */}
      <View style={{ width: size + 3, height: size * 0.24, backgroundColor: lid, borderRadius: 2, zIndex: 1 }}>
        <View style={[styles.ribbonV, { left: (size + 3) / 2 - 1.5 }]} />
      </View>
      {/* 몸통 */}
      <View style={{ width: size, height: size * 0.72, backgroundColor: box, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 }}>
        <View style={[styles.ribbonV, { left: size / 2 - 1.5 }]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  strip: { height: HEIGHT, overflow: 'hidden' },
  hill: { position: 'absolute', borderRadius: 999 },
  hillFront: { backgroundColor: XMAS.snow },
  garland: { position: 'absolute', left: 10, right: 10, top: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  bulbStem: { width: 1, height: 3, backgroundColor: XMAS.wire },
  bulbCap: { width: 3, height: 2.5, borderRadius: 1, backgroundColor: XMAS.trunk },
  bulb: { width: 7, height: 10, borderRadius: 4, overflow: 'hidden', backgroundColor: XMAS.bulbOff, borderWidth: 1, borderColor: XMAS.bulbLine },
  halo: { position: 'absolute', width: 15, height: 15, borderRadius: 7.5 },
  sparkBar: { position: 'absolute', borderRadius: 1, backgroundColor: XMAS.rose },
  flake: { position: 'absolute', top: 0, backgroundColor: XMAS.snow, borderWidth: 1, borderColor: XMAS.flake },
  triangle: { width: 0, height: 0, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderStyle: 'solid' },
  ornament: { position: 'absolute', width: 5, height: 5, borderRadius: 2.5 },
  snowBall: { backgroundColor: XMAS.snow, borderWidth: 1, borderColor: XMAS.snowShade },
  eye: { position: 'absolute', top: 7, width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: XMAS.coal },
  cheek: { position: 'absolute', top: 11, width: 4, height: 2.5, borderRadius: 1.25, backgroundColor: XMAS.cheek },
  nose: {
    position: 'absolute',
    top: 10,
    width: 0,
    height: 0,
    borderTopWidth: 1.5,
    borderBottomWidth: 1.5,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  scarf: { width: 22, height: 4.5, borderRadius: 2.5, backgroundColor: XMAS.roseDeep, marginTop: -2, zIndex: 1 },
  scarfTail: { position: 'absolute', bottom: 15, width: 4, height: 9, borderRadius: 2, backgroundColor: XMAS.rose, zIndex: 1 },
  button: { position: 'absolute', left: 12.5, width: 2.5, height: 2.5, borderRadius: 1.25, backgroundColor: XMAS.trunk },
  arm: { position: 'absolute', bottom: 15, width: 11, height: 1.8, borderRadius: 1, backgroundColor: XMAS.trunk },
  earmuff: { position: 'absolute', top: 2, width: 6, height: 7, borderRadius: 3.5, backgroundColor: XMAS.rose },
  earmuffBand: {
    position: 'absolute',
    left: 4,
    right: 4,
    top: -2,
    height: 6,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderColor: XMAS.roseDeep,
  },
  heartPart: { position: 'absolute', width: 5.4, height: 5.4, borderRadius: 2.7, backgroundColor: XMAS.roseDeep },
  bowLoop: { borderRadius: 99, backgroundColor: XMAS.bow, borderWidth: 1, borderColor: XMAS.bowLine },
  ribbonV: { position: 'absolute', top: 0, bottom: 0, width: 3, backgroundColor: XMAS.ribbon },
});
