import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useRepositories } from '@/data/DataProvider';
import type { Couple, DateKey, DiaryEntry, Photo } from '@/data/types';
import { dayCount, fmt, parse, today, weekday } from '@/lib/date';
import { withParticle } from '@/lib/korean';
import { colors, text } from '@/theme/tokens';
import { FourCutPhoto } from './FourCut';
import { PaperCard, Tape } from './paper';
import { PhotoImage } from './PhotoImage';
import { useToast } from './Toast';

const SIDE = 14;
const PAPER_PAD = 16;

/** 종이 맨 위의 큰 날짜. 기록 목록과 상세, 작성기가 함께 쓴다 */
export function PaperDate({ date, dayNo }: { date: DateKey; dayNo?: number }) {
  const d = parse(date);
  return (
    <View style={styles.dateRow}>
      <Text style={text('numeral', 54, 60, colors.ink, { letterSpacing: -2 })}>{d.getDate()}</Text>
      <View style={{ paddingBottom: 7 }}>
        <Text style={text('bold', 14, 20, colors.ink)}>
          {d.getMonth() + 1}월 · {weekday(date)}요일
        </Text>
        {dayNo === undefined ? null : <Text style={text('mono', 10, 15, colors.inkSoft)}>{dayNo}일째</Text>}
      </View>
    </View>
  );
}

/** 글쓴이 점과 이름, 시각 (종이 위) */
export function PaperAuthor({ entry, name, note }: { entry: Pick<DiaryEntry, 'authorId'>; name?: string; note: string }) {
  return (
    <View style={styles.author}>
      <View style={[styles.dot, { backgroundColor: colors[entry.authorId].ink }]} />
      <Text style={text('medium', 12, 17, colors.ink)}>{name}</Text>
      <Text style={text('regular', 11.5, 17, colors.inkSoft)}>{note}</Text>
    </View>
  );
}

/**
 * 하루치 기록 (피그마 B1). 내 글은 종이에, 상대의 글은 그 위에 걸친 메모지에 손글씨로 보여 준다.
 * 한 사람만 쓴 날은 그 글이 종이에 온다.
 */
export function DayPaper({ date, entries, photos, couple, onPress }: {
  date: DateKey;
  entries: DiaryEntry[];
  photos: Photo[];
  couple: Couple;
  onPress: () => void;
  /** 아직 서버에 올리지 못한 내 글을 다시 올린다 */
}) {
  const { width } = useWindowDimensions();
  const mine = entries.filter((e) => e.authorId === couple.meId);
  const theirs = entries.filter((e) => e.authorId !== couple.meId);
  const main = mine.length ? mine : theirs;
  const partnerBody = mine.length ? joinBody(theirs) : '';
  const nameOf = (e: DiaryEntry) => couple.members.find((m) => m.id === e.authorId)?.name;
  // 상대의 글이 걸치는 날만 오른쪽을 비워 둔다
  const paperWidth = partnerBody ? Math.min(Math.round(width * 0.78), 420) : width - SIDE * 2;
  const cover = photos[0];
  const body = joinBody(main);
  const partner = couple.members.find((m) => m.id !== couple.meId);

  return (
    <View style={styles.wrap}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${fmt.longDay(date)} 기록 읽기`} onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.9 }}>
        <PaperCard tilt={0.8} style={{ width: paperWidth, minHeight: 220, padding: PAPER_PAD, paddingBottom: partnerBody ? 52 : 22 }}>
          {cover ? (
            <View style={styles.cover}>
              {cover.kind === 'fourcut' ? (
                <FourCutPhoto photo={cover} all={[cover]} width={(150 * cover.width) / cover.height} height={150} />
              ) : (
                <PhotoImage photo={cover} />
              )}
              {photos.length > 1 ? (
                <View style={styles.count}>
                  <Text style={text('medium', 11, 15, colors.white)}>{photos.length}장</Text>
                </View>
              ) : null}
            </View>
          ) : null}
          <PaperDate date={date} dayNo={dayCount(couple.startDate, date)} />
          <PaperAuthor entry={main[0]} name={nameOf(main[0])} note={fmt.time(main[0].createdAt)} />
          {body ? (
            <Text numberOfLines={cover ? 5 : 9} lineBreakStrategyIOS="hangul-word" style={text('batang', 15, 27, colors.ink, { paddingTop: 8 })}>
              {body}
            </Text>
          ) : null}
        </PaperCard>
        {partnerBody ? (
          <PaperCard tilt={-1.8} style={[styles.partner, { width: Math.min(width * 0.76, 400) }]}>
            <Tape />
            <View style={styles.partnerHead}>
              <View style={[styles.dot, { backgroundColor: colors[theirs[0].authorId].ink }]} />
              <Text style={text('medium', 12, 17, colors.ink)}>{nameOf(theirs[0])}</Text>
              <Text style={text('regular', 11.5, 17, colors.inkSoft)}>{theirs[0].createdAt < mine[0].createdAt ? '먼저 남긴 글' : fmt.time(theirs[0].createdAt)}</Text>
            </View>
            <Text numberOfLines={4} lineBreakStrategyIOS="hangul-word" style={text('pen', 25, 31, colors.pen)}>
              {partnerBody}
            </Text>
          </PaperCard>
        ) : null}
      </Pressable>
      {date === today() && mine.length && partner ? <ShareState pending={mine.some((e) => e.syncState === 'pending')} partnerName={partner.name} /> : null}
    </View>
  );
}

/** 오늘 내 글이 상대에게도 보이는지 (피그마 B1-2, B1-3) */
function ShareState({ pending, partnerName }: { pending: boolean; partnerName: string }) {
  if (pending) return <Uploading />;
  return <Text style={text('regular', 12, 18, colors.gray, { textAlign: 'center', paddingTop: 20 })}>{withParticle(partnerName, '도')} 볼 수 있어요</Text>;
}

/** 보이는 동안 먼저 올려 보고, 실패했을 때만 다시 시도를 권한다. 다 올라가면 화면이 새로 그려져 사라진다 */
function Uploading() {
  const repos = useRepositories();
  const toast = useToast();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    repos.diary.uploadPending().catch(() => setFailed(true));
  }, [repos]);
  const retry = () => {
    setFailed(false);
    repos.diary.uploadPending().catch(() => {
      setFailed(true);
      toast('아직 올리지 못했어요. 연결을 확인해 주세요.');
    });
  };
  if (!failed) return <Text style={text('regular', 13, 19, colors.text2, { textAlign: 'center', paddingTop: 20 })}>올리는 중</Text>;
  return (
    <View style={styles.pending}>
      <View style={[styles.dot, { backgroundColor: colors.danger }]} />
      <Text style={text('regular', 13, 19, colors.text2)}>아직 나만 볼 수 있어요</Text>
      <Pressable accessibilityRole="button" hitSlop={12} onPress={retry}>
        <Text style={text('medium', 13, 19, colors.do.fg)}>다시 시도</Text>
      </Pressable>
    </View>
  );
}

/** 같은 날 여러 번 썼으면 이어서 보여 준다 */
function joinBody(entries: DiaryEntry[]): string {
  return entries
    .map((e) => e.body.trim())
    .filter(Boolean)
    .join('\n');
}

const styles = StyleSheet.create({
  wrap: { paddingTop: 12, paddingHorizontal: SIDE, paddingBottom: 30 },
  cover: { height: 150, marginBottom: 12, alignItems: 'center', overflow: 'hidden', backgroundColor: 'rgba(29,28,34,0.06)' },
  count: { position: 'absolute', right: 8, top: 8, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.45)' },
  dateRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  author: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 8 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  partner: { alignSelf: 'flex-end', marginTop: -34, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 18, minHeight: 120 },
  partnerHead: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 8 },
  pending: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingTop: 20 },
});
