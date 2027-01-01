import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Fragment } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, layout, text } from '@/theme/tokens';
import type { IconName } from './icons';
import { Icon } from './ui';

const TABS: Record<string, { label: string; icon: IconName; noteIcon: IconName }> = {
  index: { label: '홈', icon: 'tabHome', noteIcon: 'noteHome' },
  records: { label: '기록', icon: 'tabRecord', noteIcon: 'noteRecord' },
  album: { label: '사진첩', icon: 'tabAlbum', noteIcon: 'noteAlbum' },
  schedule: { label: '일정', icon: 'tabSchedule', noteIcon: 'noteSchedule' },
};

/**
 * 하단 탭. 홈에서는 어두운 바탕 위에 떠 있고 가운데에 쓰기 버튼이 있다 (피그마 'GPT 1 홈').
 * 다른 탭에서는 흰 막대다 (피그마 'Navigation - 주요 메뉴', h58, 아이콘 25, 라벨 10.5)
 */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const note = state.routes[state.index].name === 'index';
  const activeColor = note ? colors.note.cream : colors.ink;
  const idleColor = note ? colors.note.creamDim : colors.gray;
  return (
    <View style={note ? [styles.noteBar, { bottom: Math.max(insets.bottom, layout.noteBarGap) }] : [styles.bar, { paddingBottom: insets.bottom }]}>
      {state.routes.map((route, index) => {
        const meta = TABS[route.name];
        if (!meta) return null;
        const focused = state.index === index;
        const color = focused ? activeColor : idleColor;
        return (
          <Fragment key={route.key}>
            {note && route.name === 'album' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="기록 쓰기"
                hitSlop={6}
                onPress={() => router.push('/compose')}
                style={({ pressed }) => [styles.write, pressed && { opacity: 0.8 }]}>
                <Icon name="notePencil" size={23} tint={colors.note.buttonInk} />
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={meta.label}
              onPress={() => {
                if (!focused) navigateToTab(route.key);
              }}
              style={[styles.item, note && styles.noteItem]}>
              <Icon name={note ? meta.noteIcon : meta.icon} size={note ? 21 : 25} tint={color} />
              <Text style={note ? text(focused ? 'bold' : 'regular', 12, 16, color) : text(focused ? 'bold' : 'medium', 10.5, 14.7, color)}>{meta.label}</Text>
            </Pressable>
          </Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  item: { flex: 1, height: layout.tabBarHeight - 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  noteBar: {
    position: 'absolute',
    left: 18,
    right: 18,
    height: layout.noteBarHeight,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    borderRadius: 40,
    borderWidth: 1,
    borderColor: colors.note.barBorder,
    backgroundColor: colors.note.bar,
    boxShadow: '0px 5px 16px rgba(9,5,4,0.5)',
  },
  noteItem: { height: layout.noteBarHeight - 2, gap: 4 },
  write: {
    width: 49,
    height: 49,
    marginHorizontal: 9,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.note.button,
    boxShadow: '0px 2px 6px rgba(0,0,0,0.33)',
  },
});
