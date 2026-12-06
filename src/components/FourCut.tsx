import { Image } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import type { FourCutLayout, PhotoSource } from '@/data/types';

/**
 * 네컷 사진. 목업에선 같은 날 사진 4장을 레이아웃에 맞춰 합성해 보여준다.
 * TODO: 실제 앱에선 업로드된 네컷 이미지 한 장을 그대로 보여준다.
 */
export function FourCut({
  sources,
  layout,
  width,
  height,
  style,
}: {
  sources: PhotoSource[];
  layout: FourCutLayout;
  width: number;
  height: number;
  style?: StyleProp<ViewStyle>;
}) {
  const pad = Math.max(2, Math.round(width * 0.045));
  const gap = Math.max(1.5, Math.round(width * 0.03));
  const cells = [0, 1, 2, 3].map((i) => sources[i % Math.max(1, sources.length)]);
  const cols = layout === 'grid' ? 2 : layout === 'wide' ? 4 : 1;
  const rows = 4 / cols;
  const footer = layout === 'wide' ? 0 : Math.round(height * 0.06);
  const cellW = (width - pad * 2 - gap * (cols - 1)) / cols;
  const cellH = (height - pad * 2 - footer - gap * (rows - 1)) / rows;

  return (
    <View style={[{ width, height, backgroundColor: '#1d1d1b', borderRadius: 3, padding: pad, paddingBottom: pad + footer }, style]}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
        {cells.map((src, i) => (
          <Image key={i} source={src} style={{ width: cellW, height: cellH, borderRadius: 1 }} contentFit="cover" />
        ))}
      </View>
    </View>
  );
}
