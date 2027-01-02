import { Image, type ImageSource } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';

import { colors, layout, shadows, text } from '@/theme/tokens';

const GROUNDS = {
  brown: { color: colors.ground, image: require('@/assets/paper/ground-brown.jpg') },
  violet: { color: colors.groundViolet, image: require('@/assets/paper/ground-violet.jpg') },
  film: { color: colors.groundFilm, image: require('@/assets/paper/ground-film.jpg') },
} as const;

/** 모든 화면의 바탕. 어두운 종이 질감 위에 안전 영역을 비운다 */
export function Screen({ ground = 'brown', backdrop, edges, style, children }: { ground?: keyof typeof GROUNDS; /** 질감 대신 깔 사진 (일정의 달마다 다른 바탕) */ backdrop?: number | ImageSource; edges?: readonly Edge[]; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const { color, image } = GROUNDS[ground];
  return (
    <View style={[styles.fill, { backgroundColor: color }]}>
      <Image source={backdrop ?? image} style={StyleSheet.absoluteFill} contentFit="cover" transition={backdrop ? 250 : 0} />
      <SafeAreaView edges={edges} style={[styles.fill, style]}>
        {children}
      </SafeAreaView>
    </View>
  );
}

/**
 * 홈 노트와 같은 종이 질감. 종이로 보이는 것은 모두 이것을 깐다.
 * 작은 조각에서도 그림을 노트 크기 아래로 줄이지 않고 잘라 써서, 결의 굵기가 노트와 같다.
 */
export function PaperTexture() {
  return (
    <View style={[StyleSheet.absoluteFill, styles.texture]}>
      <Image source={require('@/assets/home/paper.jpg')} style={styles.textureImage} contentFit="cover" />
    </View>
  );
}

/** 바탕에 놓인 밝은 종이 한 장 (일기, 메모지, 쪽지, 이름표). 안의 글자는 colors.ink로 쓴다 */
export function PaperCard({ tilt, style, children }: { tilt?: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  return (
    <View style={[styles.paper, shadows.paper, tilt ? { transform: [{ rotate: `${tilt}deg` }] } : null, style]}>
      <PaperTexture />
      {children}
    </View>
  );
}

/** 반투명 종이테이프. 붙일 카드의 위쪽 가운데가 기본 자리다 */
export function Tape({ tilt = -3, style }: { tilt?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.tape, { transform: [{ rotate: `${tilt}deg` }] }, style]}>
      <Image source={require('@/assets/paper/tape.png')} style={StyleSheet.absoluteFill} contentFit="fill" />
    </View>
  );
}

/** 함께한 날 번호표. 양쪽에 절취선이 있다 */
export function DayTicket({ dayNo, label = `${dayNo}일째`, tilt, style }: { dayNo: number; label?: string; tilt?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View accessible accessibilityLabel={label} style={[styles.ticket, tilt ? { transform: [{ rotate: `${tilt}deg` }] } : null, style]}>
      <View style={[styles.stub, styles.stubLeft]} />
      <Text style={text('bold', 15, 21, colors.skyInk)}>{label}</Text>
      <View style={[styles.stub, styles.stubRight]} />
    </View>
  );
}

/** 위시리스트에서 나온 일정과 사진에 붙는 작은 표 */
export function WishTag({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.wishTag, style]}>
      <Text style={text('medium', 9.5, 13, colors.skyInk)}>위시</Text>
    </View>
  );
}

/** 이름표. 펜으로 쓴 이름이 들어간다 */
export function NameCard({ name, note, tilt, style }: { name?: string; note?: string; tilt?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <PaperCard tilt={tilt} style={[styles.nameCard, style]}>
      <Text numberOfLines={1} style={text('pen', 31, 38, colors.pen)}>
        {name ?? ' '}
      </Text>
      {note ? <Text style={text('regular', 11, 16, colors.inkSoft)}>{note}</Text> : null}
    </PaperCard>
  );
}

/** 떠 있는 탭 바에 내용이 가리지 않도록 목록 아래에 비울 높이 */
export function useTabBarSpace(): number {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom, layout.noteBarGap) + layout.noteBarHeight + 16;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  paper: { borderRadius: 2, backgroundColor: colors.paper },
  texture: { borderRadius: 2, overflow: 'hidden' },
  textureImage: { width: '100%', height: '100%', minWidth: 341, minHeight: 502 },
  tape: { position: 'absolute', top: -10, left: '50%', marginLeft: -31, width: 62, height: 20 },
  ticket: { width: 132, height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sky, borderRadius: 2, boxShadow: '3px 7px 16px rgba(0,0,0,0.3)' },
  stub: { position: 'absolute', top: 0, bottom: 0, width: 14, borderColor: colors.skyLine, borderStyle: 'dashed' },
  stubLeft: { left: 0, borderRightWidth: 1 },
  stubRight: { right: 0, borderLeftWidth: 1 },
  wishTag: { paddingHorizontal: 4, paddingVertical: 1, borderRadius: 2, backgroundColor: colors.sky },
  nameCard: { justifyContent: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 },
});
