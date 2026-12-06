import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Couple, DateKey, DiaryEntry, Photo } from '@/data/types';
import { parse, weekday } from '@/lib/date';
import { colors, text } from '@/theme/tokens';
import { FourCut } from './FourCut';
import { Avatar } from './ui';

const THUMB = 66;
const MAX_THUMBS = 4;

export function PhotoThumbs({ photos }: { photos: Photo[] }) {
  if (photos.length === 0) return null;
  const shown = photos.slice(0, MAX_THUMBS);
  const rest = photos.length - MAX_THUMBS;
  return (
    <View style={styles.thumbs}>
      {shown.map((p, i) => {
        const isLast = i === shown.length - 1 && rest > 0;
        if (p.kind === 'fourcut') {
          // 네컷은 30x66 세로 스트립 썸네일
          return <FourCut key={p.id} sources={[p.source]} layout="grid" width={30} height={THUMB} style={{ borderRadius: 3 }} />;
        }
        return (
          <View key={p.id} style={styles.thumb}>
            <Image source={p.source} style={StyleSheet.absoluteFill} contentFit="cover" />
            {isLast ? (
              <View style={styles.more}>
                <Text style={text('bold', 15, 21, colors.white)}>+{rest}</Text>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** 작성자 아바타 + 본문 2줄 */
export function EntryLine({ entry, couple, numberOfLines = 2 }: { entry: DiaryEntry; couple: Couple; numberOfLines?: number }) {
  const author = couple.members.find((m) => m.id === entry.authorId)!;
  return (
    <View style={styles.line}>
      <View style={{ paddingTop: 3.5 }}>
        <Avatar memberId={author.id} initial={author.initial} size={18} />
      </View>
      <Text numberOfLines={numberOfLines} style={[text('batang', 15.5, 24.8), { flex: 1 }]}>
        {entry.body}
      </Text>
      {entry.syncState === 'pending' ? <View accessibilityLabel="동기화 대기" style={styles.pendingDot} /> : null}
    </View>
  );
}

/**
 * 하루치 기록 행. 날짜 열 + 사진 썸네일 + 작성자별 본문.
 * showMonth: 홈 '지난 기록'처럼 "12월 수"로 표시 (기록 탭은 요일만)
 */
export function DayRow({
  date,
  entries,
  photos,
  couple,
  showMonth,
  divider,
  onPress,
}: {
  date: DateKey;
  entries: DiaryEntry[];
  photos: Photo[];
  couple: Couple;
  showMonth?: boolean;
  divider?: boolean;
  onPress?: () => void;
}) {
  const d = parse(date);
  const withText = entries.filter((e) => e.body.trim().length > 0);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${d.getMonth() + 1}월 ${d.getDate()}일 기록`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, divider && styles.divider, pressed && { backgroundColor: colors.surface }]}>
      <View style={[styles.dateCol, showMonth && { width: 38 }]}>
        <Text style={text('bold', 22, 25.3, colors.ink, { textAlign: 'center' })}>{d.getDate()}</Text>
        <Text style={text('regular', showMonth ? 11 : 12, showMonth ? 15.4 : 16.8, colors.gray, { textAlign: 'center' })}>
          {showMonth ? `${d.getMonth() + 1}월 ${weekday(date)}` : weekday(date)}
        </Text>
      </View>
      <View style={styles.body}>
        <PhotoThumbs photos={photos} />
        {withText.map((e) => (
          <EntryLine key={e.id} entry={e} couple={couple} />
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingHorizontal: 20, paddingVertical: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  dateCol: { width: 34, alignItems: 'center', gap: 2 },
  body: { flex: 1, gap: 8 },
  thumbs: { flexDirection: 'row', gap: 4 },
  thumb: { width: THUMB, height: THUMB, borderRadius: 8, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  more: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.48)', alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  pendingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.muted, marginTop: 10 },
});
