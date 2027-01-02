import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Fragment } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, layout, text } from '@/theme/tokens';
import type { IconName } from './icons';
import { Icon } from './ui';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: '홈', icon: 'noteHome' },
  records: { label: '기록', icon: 'noteRecord' },
  album: { label: '사진첩', icon: 'noteAlbum' },
  schedule: { label: '일정', icon: 'noteSchedule' },
};

/** 하단 탭. 어두운 바탕 위에 떠 있고 가운데에 쓰기 버튼이 있다 (피그마 'GPT 1 홈') */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { bottom: Math.max(insets.bottom, layout.noteBarGap) }]}>
      {state.routes.map((route, index) => {
        const meta = TABS[route.name];
        if (!meta) return null;
        const focused = state.index === index;
        const color = focused ? colors.note.cream : colors.note.creamDim;
        return (
          <Fragment key={route.key}>
            {route.name === 'album' ? (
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
              style={styles.item}>
              <Icon name={meta.icon} size={21} tint={color} />
              <Text style={text(focused ? 'bold' : 'regular', 12, 16, color)}>{meta.label}</Text>
            </Pressable>
          </Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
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
  item: { flex: 1, height: layout.noteBarHeight - 2, alignItems: 'center', justifyContent: 'center', gap: 4 },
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
