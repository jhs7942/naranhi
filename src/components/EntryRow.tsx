import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { Couple, DateKey, DiaryEntry, Photo } from '@/data/types';
import { parse, weekday } from '@/lib/date';
import { colors, text } from '@/theme/tokens';
import { FourCutPhoto } from './FourCut';

const MAX_THUMBS = 4;
const THUMB_GAP = 4;
/** 줄의 좌우 여백, 날짜 칸 폭, 날짜와 내용 사이 */
const SIDE = 20;
const DATE_WIDTH = 34;
const DATE_GAP = 14;

/** 한 줄에 네 장. 크기를 화면 폭으로 바로 계산해 목록 높이가 나중에 바뀌지 않게 한다 (피그마 73) */
function PhotoThumbs({ photos }: { photos: Photo[] }) {
  const { width } = useWindowDimensions();
  const size = (width - SIDE * 2 - DATE_WIDTH - DATE_GAP - THUMB_GAP * (MAX_THUMBS - 1)) / MAX_THUMBS;
  const shown = photos.slice(0, MAX_THUMBS);
  const rest = photos.length - MAX_THUMBS;
  return (
    <View style={styles.thumbs}>
      {shown.map((p, i) => (
        // 네컷은 세로로 긴 썸네일
        <View key={p.id} style={[styles.thumb, { width: p.kind === 'fourcut' ? size * 0.45 : size, height: size }, p.kind === 'fourcut' && { borderRadius: 3 }]}>
          {p.kind === 'fourcut' ? <FourCutPhoto photo={p} all={[p]} width={size * 0.45} height={size} style={{ borderRadius: 3 }} /> : <Image source={p.source} style={StyleSheet.absoluteFill} contentFit="cover" />}
          {i === shown.length - 1 && rest > 0 ? (
            <View style={styles.more}>
              <Text style={text('bold', p.kind === 'fourcut' ? 12 : 16, 23, colors.white)}>+{rest}</Text>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/**
 * 하루치 기록 행 (기록 1 · 목록).
 * 둘 다 쓴 날은 두 칸으로 나란히(상대가 왼쪽, 내가 오른쪽), 한 사람만 쓴 날은 이름 아래 본문 두 줄을 보여 준다.
 */
export function DayRow({ date, entries, photos, couple, onPress }: { date: DateKey; entries: DiaryEntry[]; photos: Photo[]; couple: Couple; onPress?: () => void }) {
  const d = parse(date);
  // 한 사람이 사진만 남긴 날에도 작성자 이름을 보여 준다.
  const onlyAuthorId = entries.every((entry) => entry.authorId === entries[0]?.authorId) ? entries[0]?.authorId : undefined;
  const columns = [...couple.members]
    .sort((a, b) => Number(a.id === couple.meId) - Number(b.id === couple.meId))
    .map((member) => ({
      member,
      // 같은 날 여러 번 썼으면 이어서 보여 준다
      body: entries
        .filter((e) => e.authorId === member.id && e.body.trim())
        .map((e) => e.body)
        .join('\n'),
    }))
    .filter((c) => c.body || c.member.id === onlyAuthorId);
  const single = columns.length === 1;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${d.getMonth() + 1}월 ${d.getDate()}일 기록${single ? ', ' + columns[0].member.name : ''}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
      <View style={styles.dateCol}>
        <Text style={text('numeral', 24, 27, colors.text, { textAlign: 'center' })}>{d.getDate()}</Text>
        <Text style={text('regular', 12, 16.8, colors.gray, { textAlign: 'center' })}>{weekday(date)}</Text>
      </View>
      <View style={styles.body}>
        {photos.length > 0 ? <PhotoThumbs photos={photos} /> : null}
        {columns.length > 0 ? (
          <View style={[styles.columns, single && { paddingTop: 0 }]}>
            {columns.map(({ member, body }) => (
              <View key={member.id} style={styles.column}>
                <View style={styles.author}>
                  <View style={[styles.dot, { backgroundColor: colors[member.id].fg }]} />
                  <Text numberOfLines={1} style={text('medium', 12, 16, colors.gray, { flexShrink: 1 })}>
                    {member.name}
                  </Text>
                </View>
                {body ? (
                  <Text numberOfLines={single ? 2 : 4} style={[text('batang', 15.5, 24.8), single && { paddingRight: 26 }]}>
                    {body}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: DATE_GAP, paddingHorizontal: SIDE, paddingVertical: 14 },
  dateCol: { width: DATE_WIDTH, alignItems: 'center', gap: 2 },
  body: { flex: 1, gap: 8 },
  thumbs: { flexDirection: 'row', gap: THUMB_GAP },
  thumb: { borderRadius: 2, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  more: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.48)', alignItems: 'center', justifyContent: 'center' },
  columns: { flexDirection: 'row', gap: 14, paddingTop: 4 },
  author: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  column: { flex: 1, gap: 4 },
});
