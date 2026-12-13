import { Image } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import type { FourCutLayout, Photo, PhotoSource } from '@/data/types';

/** 네컷 사진 한 장. 올린 이미지는 그대로, 목업의 예시(require 이미지)는 사진 4장을 합쳐 흉내 낸다 */
export function FourCutPhoto({ photo, all, width, height, style }: { photo: Photo; all: Photo[]; width: number; height: number; style?: StyleProp<ViewStyle> }) {
  const { source } = photo;
  // 웹에서는 require 이미지도 { uri } 모양이라, 앱에서 올린 사진인지는 예시 사진 id로 가른다
  if (!/^ph-\d+$/.test(photo.id)) {
    return (
      <View style={[{ width, height, borderRadius: 3, backgroundColor: '#1d1d1b' }, style]}>
        <Image source={source} style={{ width, height, borderRadius: 3 }} contentFit="cover" />
      </View>
    );
  }
  const start = all.indexOf(photo);
  return <FourCut sources={[0, 1, 2, 3].map((k) => all[(start + k) % all.length].source)} layout={photo.fourCutLayout ?? 'grid'} width={width} height={height} style={style} />;
}

function FourCut({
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
