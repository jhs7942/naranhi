import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Fragment } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, layout, shadows, text } from '@/theme/tokens';
import type { IconName } from './icons';
import { Icon } from './ui';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: '홈', icon: 'navHome' },
  records: { label: '기록', icon: 'navRecord' },
  album: { label: '사진첩', icon: 'navAlbum' },
  schedule: { label: '일정', icon: 'navSchedule' },
};

/** 막대와 화면 아래(홈 인디케이터·내비게이션 바) 사이 간격 */
const MARGIN = 12;

/** 하단 메뉴가 차지하는 높이. 홈처럼 배경이 메뉴 뒤까지 이어지는 화면은 이만큼 아래를 비워 둔다 */
export function useTabBarSpace() {
  return layout.tabBarHeight + MARGIN + useSafeAreaInsets().bottom;
}

/** 피그마 'Navigation - 주요 화면' (346x64, 가운데는 일기 쓰기) */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  // 홈은 가죽 배경이 메뉴 뒤까지 이어지므로 막대만 띄운다
  const floating = state.routes[state.index]?.name === 'index';
  return (
    <View style={[styles.wrap, floating && styles.floating, { paddingBottom: insets.bottom + MARGIN }]}>
      <View accessibilityRole="tablist" style={[styles.bar, shadows.nav]}>
        {state.routes.map((route, index) => {
          const meta = TABS[route.name];
          if (!meta) return null;
          const focused = state.index === index;
          return (
            <Fragment key={route.key}>
              {route.name === 'album' ? <WriteButton /> : null}
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={meta.label}
                onPress={() => {
                  if (!focused) navigateToTab(route.key);
                }}
                style={[styles.item, focused && styles.itemActive]}>
                <Icon name={meta.icon} size={21} style={focused ? undefined : styles.iconOff} />
                <Text style={text(focused ? 'bold' : 'regular', 10.5, 13, focused ? colors.binder.onDark : colors.binder.onDarkSoft)}>{meta.label}</Text>
              </Pressable>
            </Fragment>
          );
        })}
      </View>
    </View>
  );
}

function WriteButton() {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="오늘 일기 쓰기" onPress={() => router.push('/compose')} style={styles.writeSlot}>
      <View style={styles.write}>
        <Icon name="navWrite" size={21} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingHorizontal: 22, backgroundColor: colors.white },
  floating: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'transparent', pointerEvents: 'box-none' },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 420,
    height: layout.tabBarHeight,
    paddingHorizontal: 6,
    borderRadius: layout.tabBarHeight / 2,
    borderWidth: 1,
    borderColor: colors.binder.navBorder,
    backgroundColor: colors.binder.nav,
  },
  item: { flex: 1, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', gap: 3 },
  itemActive: { backgroundColor: colors.binder.navActive },
  iconOff: { opacity: 0.72 },
  writeSlot: { flex: 1, height: 52, alignItems: 'center', justifyContent: 'center' },
  write: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.binder.label,
    boxShadow: '0px 4px 10px rgba(0,0,0,0.4)',
  },
});
