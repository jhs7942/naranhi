import { createContext, useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/ui';
import type { Photo } from '@/data/types';
import { fmt } from '@/lib/date';
import { colors } from '@/theme/tokens';

/** 사진을 눌렀을 때 할 일. picked가 있으면 고르기 모드다 */
export const PickContext = createContext<{ picked?: ReadonlySet<string>; onPress: (photo: Photo) => void }>({ onPress: () => undefined });

/** 사진 한 칸. 누르면 크게 보고, 고르기 모드에서는 고른다 */
export function PhotoButton({ photo, style, children }: { photo: Photo; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { picked, onPress } = useContext(PickContext);
  const selected = picked?.has(photo.id) ?? false;
  return (
    <Pressable
      accessibilityRole={picked ? 'checkbox' : 'button'}
      accessibilityState={picked ? { checked: selected } : undefined}
      accessibilityLabel={`${fmt.monthDay(photo.takenOn)} 사진${photo.caption ? `, ${photo.caption}` : ''}`}
      onPress={() => onPress(photo)}
      style={style}>
      {children}
      {selected ? <View pointerEvents="none" style={styles.frame} /> : null}
      {picked ? <View style={[styles.mark, selected && styles.marked]}>{selected ? <Icon name="checkRadio" size={12} tint={colors.white} /> : null}</View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', top: -3, left: -3, right: -3, bottom: -3, borderWidth: 2, borderColor: colors.orange },
  mark: { position: 'absolute', right: 6, top: 6, width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.white, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  marked: { backgroundColor: colors.orange, borderColor: colors.orange },
});
