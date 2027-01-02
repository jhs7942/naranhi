import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Member, MemberId } from '@/data/types';
import { colors, text } from '@/theme/tokens';
import { defaultTint, icons, type IconName } from './icons';

export function Icon({ name, size, tint, style }: { name: IconName; size: number; tint?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Image
      source={icons[name]}
      style={[{ width: size, height: size }, style as object]}
      tintColor={tint ?? defaultTint(name)}
      contentFit="contain"
    />
  );
}

const AVATAR_TEXT: Record<number, number> = { 18: 8, 20: 11, 26: 11, 30: 13 };

export function Avatar({ memberId, initial, size, ring }: { memberId: MemberId; initial: string; size: 18 | 20 | 26 | 30; ring?: number }) {
  const palette = colors[memberId];
  const fontSize = AVATAR_TEXT[size];
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: palette.bg },
        ring ? { boxShadow: `0px 0px 0px ${ring}px #ffffff` } : null,
      ]}>
      <Text style={text('bold', fontSize, fontSize + (size >= 20 ? 4 : 0), palette.fg)}>{initial}</Text>
    </View>
  );
}

/** 서·도 겹친 아바타 */
export function AvatarPair({ members, size, overlap, ring }: { members: readonly Member[]; size: 18 | 30; overlap: number; ring: number }) {
  return (
    <View style={styles.row}>
      {members.map((m, i) => (
        <View key={m.id} style={i > 0 ? { marginLeft: -overlap } : null}>
          <Avatar memberId={m.id} initial={m.initial} size={size} ring={ring} />
        </View>
      ))}
    </View>
  );
}

/** 큰 제목 탭 (일기/위시리스트, 사진/네컷). 고른 탭에는 손으로 그은 밑줄이 있다 */
export function TitleTabs<T extends string>({ tabs, value, onChange }: { tabs: readonly { key: T; label: string }[]; value: T; onChange?: (key: T) => void }) {
  return (
    <View accessibilityRole="tablist" style={[styles.row, { gap: 18 }]}>
      {tabs.map((t) => {
        const active = t.key === value;
        return (
          <Pressable key={t.key} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => onChange?.(t.key)} style={styles.titleTab}>
            <Text style={text(active ? 'bold' : 'medium', 20, 28, active ? colors.text : 'rgba(255,255,255,0.58)', { letterSpacing: -0.4 })}>{t.label}</Text>
            {active ? <Image source={icons.wave} style={styles.wave} contentFit="fill" /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function HeaderBar({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.headerBar, style]}>{children}</View>;
}

/** 뒤로 버튼과 가운데 제목. action은 오른쪽의 작은 글자 버튼 ('수정', '저장') */
export function ScreenHeader({ title, action }: { title: string; action?: { label: string; onPress: () => void; disabled?: boolean } }) {
  return (
    <View style={styles.screenHeader}>
      <View style={styles.headerSide}>
        <IconButton icon="chevronLeft" label="뒤로" onPress={() => router.back()} />
      </View>
      <Text style={text('bold', 15.5, 21)}>{title}</Text>
      <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>
        {action ? (
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: action.disabled }} disabled={action.disabled} onPress={action.onPress} style={[styles.headerAction, action.disabled && { opacity: 0.4 }]}>
            <Text style={text('medium', 14, 20, colors.orange)}>{action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function IconButton({ icon, size = 24, tint, label, onPress, box = 44 }: { icon: IconName; size?: number; tint?: string; label: string; onPress?: () => void; box?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.iconButton, { width: box, height: box }, pressed && { backgroundColor: colors.surface }]}>
      <Icon name={icon} size={size} tint={tint} />
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  titleTab: { minHeight: 44, justifyContent: 'center' },
  wave: { position: 'absolute', left: 0, right: 0, bottom: 4, height: 5 },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    paddingBottom: 8,
    paddingLeft: 20,
    paddingRight: 8,
  },
  screenHeader: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  headerSide: { flex: 1, alignItems: 'flex-start' },
  headerAction: { minWidth: 44, height: 44, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  iconButton: { alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
});
