import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, layout, text } from '@/theme/tokens';
import type { IconName } from './icons';
import { Icon } from './ui';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: '홈', icon: 'tabHome' },
  records: { label: '기록', icon: 'tabRecord' },
  album: { label: '사진첩', icon: 'tabAlbum' },
  schedule: { label: '일정', icon: 'tabSchedule' },
};

/** 피그마 'Navigation - 주요 메뉴' (h58, 아이콘 25, 라벨 10.5) */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]}>
      {state.routes.map((route, index) => {
        const meta = TABS[route.name];
        if (!meta) return null;
        const focused = state.index === index;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={meta.label}
            onPress={() => {
              if (!focused) navigateToTab(route.key);
            }}
            style={styles.item}>
            <Icon name={meta.icon} size={25} tint={focused ? colors.ink : colors.gray} />
            <Text style={text(focused ? 'bold' : 'medium', 10.5, 14.7, focused ? colors.ink : colors.gray)}>{meta.label}</Text>
          </Pressable>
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
});
