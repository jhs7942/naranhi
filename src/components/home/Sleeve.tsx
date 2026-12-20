import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, shadows, text } from '@/theme/tokens';

/** 바인더 구멍이 있는 왼쪽 띠의 폭 */
export const SPINE = 34;
/** 구멍의 세로 위치(속지 높이에 대한 비율)와 모양. 피그마 속지 높이 554 기준 */
const HOLES = [
  { top: 25, long: false },
  { top: 70, long: true },
  { top: 124, long: false },
  { top: 169, long: true },
  { top: 218, long: true },
  { top: 273, long: false },
  { top: 317, long: true },
  { top: 366, long: true },
  { top: 421, long: false },
  { top: 465, long: true },
  { top: 519, long: false },
].map((h) => ({ top: `${(h.top / 554) * 100}%` as const, height: h.long ? 21 : 11 }));

/** 바인더에 끼운 비닐 속지. children은 비닐 안쪽에 놓인다. mark는 오른쪽에 세로로 찍히는 글자 */
export function Sleeve({ mark, children }: { mark?: string; children: ReactNode }) {
  return (
    <>
      <View style={[StyleSheet.absoluteFill, styles.back, shadows.sleeve]} />
      {mark ? (
        <View style={styles.markBox}>
          <View style={styles.mark}>
            <Text numberOfLines={1} style={text('mono', 8, 10, 'rgba(255,255,255,0.5)', { letterSpacing: 1.6 })}>
              {mark}
            </Text>
          </View>
        </View>
      ) : null}
      {children}
      <Image source={require('@/assets/textures/vinyl.png')} style={styles.vinyl} contentFit="fill" />
      <View style={styles.spine}>
        {HOLES.map((h) => (
          <View key={h.top} style={[styles.hole, h]} />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  back: { backgroundColor: colors.binder.sleeve },
  markBox: { position: 'absolute', top: 44, right: 4, width: 10, height: 250, pointerEvents: 'none' },
  // 왼쪽 위를 축으로 돌려 위에서 아래로 읽히게 한다
  mark: { position: 'absolute', left: 10, top: 0, width: 250, transformOrigin: 'top left', transform: [{ rotate: '90deg' }] },
  vinyl: { position: 'absolute', left: SPINE, right: 0, top: 0, bottom: 0, pointerEvents: 'none' },
  spine: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: SPINE,
    backgroundColor: colors.binder.spine,
    borderRightWidth: 1,
    borderRightColor: 'rgba(0,0,0,0.16)',
    pointerEvents: 'none',
  },
  hole: { position: 'absolute', left: 11, width: 11, borderRadius: 6, backgroundColor: colors.binder.hole, boxShadow: '0px 1px 0px rgba(255,255,255,0.35)' },
});
