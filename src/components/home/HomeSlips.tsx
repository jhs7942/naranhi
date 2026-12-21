import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/ui';
import type { DateKey, HomeStyle, ScheduleEvent } from '@/data/types';
import { fmt, meetDDay } from '@/lib/date';
import { colors, shadows, text } from '@/theme/tokens';

const PAPER = require('@/assets/textures/paper.jpg');

/** 다음 만남 카드: 속지 바닥에서 띄운 거리와 높이 */
const CARD = { bottom: 18, height: 140 };
/** 속지 아래쪽에서 다음 만남 카드와 번호표가 차지하는 높이. 사진은 이 위에 놓는다 */
export const SLIPS_BOTTOM = CARD.bottom + CARD.height + 2;
/** 속지 아래 '다른 추억' 라벨 줄의 높이 */
export const FOOTER_HEIGHT = 64;
/** 화면 오른쪽 끝에서 '다른 추억' 라벨 가운데까지 (줄 안쪽 여백 4 + 라벨 너비 절반) */
export const SHUFFLE_CENTER_RIGHT = 62;

/** 다음 만남을 적어 둔 종이. 정해진 만남이 없으면 적어 두라고 권한다 */
export function MeetCard({ meet, today, onPress }: { meet?: ScheduleEvent; today: DateKey; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={meet ? `다음 만남 ${meet.title}, ${fmt.monthDayW(meet.date)}, ${meetDDay(meet, today)}` : '다음 만남 정하기'}
      onPress={onPress}
      style={[styles.card, shadows.slip]}>
      <Image source={PAPER} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={styles.cardHead}>
        <Text style={text('medium', 11, 14, colors.binder.paperCaption)}>다음 만남</Text>
        {meet ? <Text style={text('monoMedium', 10, 14, colors.binder.paperCaption)}>{fmt.ticketDay(meet.date)}</Text> : <Icon name="homeChevron" size={15} />}
      </View>
      {[68, 99, 130].map((top) => (
        <View key={top} style={[styles.rule, { top }]} />
      ))}
      {meet ? (
        <>
          <Text numberOfLines={2} style={[text('pen', 26, 31, colors.binder.pen), styles.title]}>
            {meet.title}
          </Text>
          <View style={styles.dday}>
            <Image source={require('@/assets/figma/pen-circle-dday.svg')} style={StyleSheet.absoluteFill} contentFit="fill" />
            <Text style={text('pen', 27, 30, colors.binder.pen)}>{meetDDay(meet, today)}</Text>
          </View>
        </>
      ) : (
        <Text style={[text('regular', 13.5, 18, colors.binder.paperText), styles.title, { top: 45 }]}>언제 만날지 적어 두기</Text>
      )}
    </Pressable>
  );
}

/** 사귄 날 수를 적은 번호표 */
export function DayTicket({ count, style }: { count: number; style?: StyleProp<ViewStyle> }) {
  const serial = String(count).padStart(6, '0');
  return (
    <View accessible accessibilityLabel={`${count}일째`} style={[styles.ticket, shadows.slip, style]}>
      <View style={[styles.stub, styles.stubLeft]}>
        <Text style={[text('monoMedium', 9, 12, colors.binder.ticketInk), styles.up]}>{serial}</Text>
      </View>
      <View style={styles.ticketBody}>
        <Text style={text('monoSemiBold', 25, 30, colors.binder.ticketInk, { letterSpacing: -0.5 })}>{count}</Text>
        <Text style={[text('medium', 12, 16, colors.binder.ticketInk), { marginBottom: 3 }]}>일째</Text>
      </View>
      <View style={[styles.stub, styles.stubRight]}>
        <Text style={[text('mono', 8, 11, colors.binder.ticketInk), styles.up, { opacity: 0.75 }]}>{serial}</Text>
      </View>
    </View>
  );
}

/** 종이 라벨 모양의 '다른 추억' 버튼 */
export function ShuffleLabel({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.labelHit}>
      {({ pressed }) => (
        <View style={[styles.label, pressed && { opacity: 0.85 }]}>
          <Icon name="homeShuffle" size={18} />
          <Text style={text('medium', 14, 20, colors.binder.labelInk)}>다른 추억</Text>
        </View>
      )}
    </Pressable>
  );
}

const HOME_STYLES: { key: HomeStyle; label: string }[] = [
  { key: 'binder', label: '바인더' },
  { key: 'film', label: '필름' },
];

/** 홈 추억을 바인더로 볼지 필름으로 볼지 고르는 글자 탭. 고른 쪽에 손으로 그은 밑줄이 생긴다 */
export function HomeStyleTabs({ value, onChange }: { value: HomeStyle; onChange: (next: HomeStyle) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="추억 보기 방식" style={styles.tabs}>
      {HOME_STYLES.map((s) => {
        const on = s.key === value;
        return (
          <Pressable key={s.key} accessibilityRole="radio" accessibilityState={{ checked: on }} hitSlop={8} onPress={() => onChange(s.key)} style={styles.tab}>
            <Text style={text(on ? 'bold' : 'regular', 15, 20, on ? colors.binder.onDark : colors.filmRoll.off)}>{s.label}</Text>
            {on ? <Image source={require('@/assets/icons/home-tab-squiggle.svg')} style={styles.squiggle} contentFit="fill" /> : <View style={styles.squiggle} />}
          </Pressable>
        );
      })}
    </View>
  );
}

/** 아직 사진이 없을 때 속지에 끼워 두는 빈 인화지 */
export function EmptyPrint({ onPress }: { onPress: () => void }) {
  return (
    <View style={[styles.emptyPrint, shadows.print]}>
      <Image source={PAPER} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={styles.emptyInside}>
        <Text style={text('regular', 14, 20, colors.binder.paperText)}>첫 사진을 넣어 두세요</Text>
        <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.pick, pressed && { opacity: 0.85 }]}>
          <Icon name="homePlus" size={17} />
          <Text style={text('medium', 14, 20, colors.white)}>사진 고르기</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', right: 14, bottom: CARD.bottom, width: 196, height: CARD.height, backgroundColor: colors.binder.paper, transform: [{ rotate: '1.6deg' }] },
  cardHead: { position: 'absolute', left: 16, right: 16, top: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rule: { position: 'absolute', left: 16, right: 16, height: StyleSheet.hairlineWidth, backgroundColor: colors.binder.paperRule },
  title: { position: 'absolute', left: 20, right: 16, top: 39 },
  dday: { position: 'absolute', right: 14, bottom: 9, minWidth: 62, height: 35, paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center' },
  ticket: {
    position: 'absolute',
    left: 42,
    bottom: 18,
    width: 132,
    height: 50,
    flexDirection: 'row',
    backgroundColor: colors.binder.ticket,
    transform: [{ rotate: '-4deg' }],
    pointerEvents: 'none',
  },
  ticketBody: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 2, paddingBottom: 9 },
  stub: { alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', borderColor: colors.binder.ticketCut },
  stubLeft: { width: 25, borderRightWidth: 1 },
  stubRight: { width: 21, borderLeftWidth: 1 },
  up: { width: 44, textAlign: 'center', transform: [{ rotate: '-90deg' }] },
  labelHit: { height: 48, justifyContent: 'center' },
  tabs: { flexDirection: 'row', gap: 20 },
  tab: { alignItems: 'center', paddingTop: 6 },
  squiggle: { width: 26, height: 6, marginTop: 1 },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 17,
    borderRadius: 1,
    backgroundColor: colors.binder.label,
    boxShadow: '0px 1px 2px rgba(0,0,0,0.4), 0px 5px 12px rgba(0,0,0,0.3)',
    transform: [{ rotate: '-2deg' }],
  },
  emptyPrint: { position: 'absolute', right: 24, top: 20, width: 248, height: 294, backgroundColor: colors.binder.paper, transform: [{ rotate: '3deg' }] },
  emptyInside: { position: 'absolute', left: 11, right: 11, top: 11, bottom: 11, alignItems: 'center', justifyContent: 'center', gap: 14, backgroundColor: colors.binder.paperSoft },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 20, borderRadius: 22, backgroundColor: colors.binder.pen },
});
