import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Member, MemberId } from '@/data/types';
import { colors, shadows, text } from '@/theme/tokens';
import { icons, type IconName } from './icons';

export function Icon({ name, size, tint, style }: { name: IconName; size: number; tint?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Image
      source={icons[name]}
      style={[{ width: size, height: size }, style as object]}
      tintColor={tint}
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

export function Fab({ icon, iconSize = 24, label, onPress, style }: { icon: IconName; iconSize?: number; label: string; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.fab, shadows.fab, style]}>
      <Icon name={icon} size={iconSize} />
    </Pressable>
  );
}

/** 큰 제목 탭 (일기/위시리스트, 사진/네컷) */
export function TitleTabs<T extends string>({
  tabs,
  value,
  onChange,
  inactiveOpacity = 1,
}: {
  tabs: readonly { key: T; label: string }[];
  value: T;
  onChange?: (key: T) => void;
  inactiveOpacity?: number;
}) {
  return (
    <View accessibilityRole="tablist" style={[styles.row, { gap: 13 }]}>
      {tabs.map((t) => {
        const active = t.key === value;
        return (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange?.(t.key)}
            style={{ minHeight: 44, justifyContent: 'center', opacity: active ? 1 : inactiveOpacity }}>
            <Text style={text('bold', 28, 39.2, active ? colors.ink : colors.gray, { letterSpacing: -0.56 })}>{t.label}</Text>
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
      <Text style={text('bold', 16, 20)}>{title}</Text>
      <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>
        {action ? (
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: action.disabled }} disabled={action.disabled} onPress={action.onPress} style={[styles.headerAction, action.disabled && { opacity: 0.4 }]}>
            <Text style={text('regular', 12, 17, colors.gray)}>{action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function IconButton({ icon, size = 24, label, onPress, box = 44 }: { icon: IconName; size?: number; label: string; onPress?: () => void; box?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.iconButton, { width: box, height: box }, pressed && { backgroundColor: colors.surface }]}>
      <Icon name={icon} size={size} />
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
