import { Image } from 'expo-image';

import type { NewsItem } from '@/lib/news';

const heart = require('@/assets/figma/news-heart.png');

/** 소식 종류별 그림. 둥근 바탕까지 그림에 들어 있다 */
const SOURCES: Record<NewsItem['kind'], number> = {
  entry: require('@/assets/figma/news-entry.png'),
  miss: heart,
  heart,
  schedule: require('@/assets/figma/news-schedule.png'),
  photo_deleted: require('@/assets/figma/news-photo.png'),
  disconnected: heart,
};

export function NewsIcon({ kind }: { kind: NewsItem['kind'] }) {
  return <Image source={SOURCES[kind]} style={{ width: 35, height: 35 }} />;
}
