import { StyleSheet, View } from 'react-native';

import type { NewsItem } from '@/lib/news';
import { colors } from '@/theme/tokens';
import type { IconName } from './icons';
import { Icon } from './ui';

const ICONS: Record<NewsItem['kind'], IconName> = {
  entry: 'pencil',
  miss: 'heartOutline',
  heart: 'heartOutline',
  schedule: 'noteSchedule',
  photo_deleted: 'noteAlbum',
  disconnected: 'unlink',
};

/** 소식 종류별 그림. 종이 위의 안 읽은 소식은 파란 펜 동그라미 안에 그린다 */
export function NewsIcon({ kind, unread = true }: { kind: NewsItem['kind']; unread?: boolean }) {
  return (
    <View style={[styles.circle, unread && { borderColor: colors.pen }]}>
      <Icon name={ICONS[kind]} size={17} tint={unread ? colors.pen : colors.gray} />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
});
