import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type DimensionValue } from 'react-native';

import type { Photo } from '@/data/types';
import { colors, text } from '@/theme/tokens';

/** 둘의 사진 한 장. 못 불러오면 빈칸으로 두지 않고 다시 시도를 권한다 (피그마 '공용 상태 부품'의 사진 자리) */
export function PhotoImage({ photo, width = '100%', height = '100%', label, dark }: { photo: Photo; width?: DimensionValue; height?: DimensionValue; label?: string; /** 필름처럼 어두운 자리 */ dark?: boolean }) {
  // 사진이 아니라 주소로 기억한다. 만료된 주소로 실패했어도 동기화가 새 주소를 받아 오면 저절로 다시 불러온다
  const address = (typeof photo.source === 'number' ? undefined : photo.source.uri) ?? photo.id;
  const [failed, setFailed] = useState<string>();
  if (failed !== address) return <Image source={photo.source} accessibilityLabel={label} style={{ width, height }} contentFit="cover" recyclingKey={photo.id} onError={() => setFailed(address)} />;
  return (
    <View style={[styles.failed, { width, height, backgroundColor: dark ? colors.film.strip : colors.photoEmpty }]}>
      <Text style={text('regular', 11.5, 17, dark ? colors.text2 : colors.inkSoft)}>못 불러왔어요</Text>
      <Pressable accessibilityRole="button" hitSlop={12} onPress={() => setFailed(undefined)}>
        <Text style={text('bold', 12, 18, dark ? colors.text : colors.pen)}>다시 시도</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  failed: { alignItems: 'center', justifyContent: 'center', gap: 2 },
});
