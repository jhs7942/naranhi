import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { BigTitle } from '@/components/BigTitle';
import { FourCutPhoto } from '@/components/FourCut';
import { Tape, useTabBarSpace } from '@/components/paper';
import { NOT_READY, useToast } from '@/components/Toast';
import { Icon } from '@/components/ui';
import type { Photo } from '@/data/types';
import { fmt, monthKey, parse } from '@/lib/date';
import { groupBy } from '@/lib/group';
import { colors, shadows, text } from '@/theme/tokens';
import { PhotoButton } from './PhotoButton';

const SIDE = 16;
const GAP = 14;
/** 한 줄이 이 높이보다 커지지 않게 한다 (한 장만 남은 줄) */
const MAX_ROW = 340;
const TILTS = ['-1.2deg', '0.8deg', '-0.6deg', '1.1deg'];

/** 사진첩 · 네컷 (피그마 J1). 한 줄에 놓인 네컷은 높이를 맞춰 벽에 나란히 붙인다 */
export function FourCutWall({ items, all, favoritesOnly, candidates }: { items: Photo[]; all: Photo[]; favoritesOnly: boolean; candidates: number }) {
  const toast = useToast();
  const { width } = useWindowDimensions();
  const bottomSpace = useTabBarSpace();
  const inner = width - SIDE * 2;
  const starred = all.filter((p) => p.favorite).length;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: bottomSpace + 50 }}>
      <BigTitle value={items.length} unit="장" />
      <Text style={text('regular', 12, 17, colors.gray, { paddingHorizontal: 20 })}>아끼는 네컷 {starred}장</Text>
      {/* 보관함에서 네컷을 찾아 주는 기능. 찾은 사진이 있을 때만, 즐겨찾기만 볼 때는 숨긴다 */}
      {candidates === 0 || favoritesOnly ? null : (
        <Pressable accessibilityRole="button" onPress={() => toast(NOT_READY)} style={styles.banner}>
          <Text style={text('medium', 13, 18, colors.text, { flex: 1 })}>보관함에서 네컷으로 보이는 사진 {candidates}장을 찾았어요</Text>
          <Icon name="chevronRight16" size={16} />
        </Pressable>
      )}
      {groupBy(items, (p) => monthKey(p.takenOn)).map((month) => (
        <View key={month.key}>
          <View style={styles.monthRow}>
            <Text style={text('numeral', 28, 36, colors.text)}>{parse(`${month.key}-01`).getMonth() + 1}월</Text>
            <Text style={text('mono', 11, 16, colors.orange)}>
              {month.key.slice(0, 4)} · {month.items.length}장
            </Text>
            <View style={styles.line} />
          </View>
          {packRows(month.items).map((row) => {
            const ratio = row.reduce((sum, p) => sum + p.width / p.height, 0);
            const height = Math.min(MAX_ROW, (inner - GAP * (row.length - 1)) / ratio);
            return (
              <View key={row[0].id} style={styles.row}>
                {row.map((p) => {
                  const i = all.indexOf(p);
                  const w = height * (p.width / p.height);
                  return (
                    <PhotoButton key={p.id} photo={p} style={{ width: w, gap: 6, transform: [{ rotate: TILTS[i % TILTS.length] }] }}>
                      <FourCutPhoto photo={p} all={all} width={w} height={height} style={shadows.paper} />
                      {i % 3 === 0 ? <Tape style={{ top: -9 }} /> : null}
                      {p.favorite ? (
                        <View style={styles.star}>
                          <Icon name="starBadge" size={12} tint={colors.orange} />
                        </View>
                      ) : null}
                      <Text style={text('mono', 10, 14, colors.gray, { textAlign: 'center' })}>{fmt.dotMonthDay(p.takenOn)}</Text>
                    </PhotoButton>
                  );
                })}
              </View>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}

/** 가로세로 비율의 합이 1에 가까워지도록 한 줄을 채운다. 가로로 긴 네컷은 혼자 한 줄이 된다 */
function packRows(items: Photo[]): Photo[][] {
  const rows: Photo[][] = [];
  let row: Photo[] = [];
  let sum = 0;
  for (const p of items) {
    const ratio = p.width / p.height;
    if (row.length && sum + ratio > 1.45) {
      rows.push(row);
      row = [];
      sum = 0;
    }
    row.push(p);
    sum += ratio;
  }
  if (row.length) rows.push(row);
  return rows;
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, marginTop: 14, marginHorizontal: SIDE, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)' },
  monthRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 18, paddingBottom: 14, paddingHorizontal: 20 },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.3)' },
  row: { flexDirection: 'row', gap: GAP, paddingHorizontal: SIDE, paddingBottom: 18 },
  star: { position: 'absolute', right: -7, top: -7, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1a1817' },
});
