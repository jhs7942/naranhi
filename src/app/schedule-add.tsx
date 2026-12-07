import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { IconName } from '@/components/icons';
import { FieldLabel, SheetButtons, SheetInput, SheetScreen, SheetTitle } from '@/components/Sheet';
import { Icon, IconButton } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { DateKey, ScheduleEvent, ScheduleKind, WishItem } from '@/data/types';
import { addDays, diffDays, fmt, today } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

const INITIAL_VISIBLE = 3;

const KINDS: { key: ScheduleKind; label: string; dot: IconName; bg: string; fg: string }[] = [
  { key: 'meet', label: '만나는 날', dot: 'dotMeet', bg: colors.do.bg, fg: colors.do.fg },
  // 피그마에는 '만나는 날'의 선택 상태만 있다. 나머지 둘은 같은 규칙(연한 배경 + 진한 테두리)으로 맞춘 것
  { key: 'normal', label: '일반', dot: 'dotNormal', bg: colors.surface, fg: colors.text2 },
  { key: 'anniversary', label: '기념일', dot: 'dotAnniversary', bg: colors.redSoft, fg: colors.red },
];

/** 일정 · 일정 추가 · 위시리스트에서 고르기 (140:2 바텀시트 140:338) */
export default function ScheduleAddScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const repos = useRepositories();
  const { data } = useQuery(async (r) => {
    const [wishes, events] = await Promise.all([r.wishlist.listItems(), r.schedule.listEvents()]);
    return { wishes: wishes.filter((w) => !w.done), events };
  });

  const [title, setTitle] = useState('');
  const [wishId, setWishId] = useState<string | undefined>(undefined);
  const [start, setStart] = useState<DateKey>(params.date ?? today());
  const [end, setEnd] = useState<DateKey>(params.date ?? today());
  const [adjusting, setAdjusting] = useState<'start' | 'end' | null>(null);
  const [kind, setKind] = useState<ScheduleKind>('meet');
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState(false);

  const eventByWish = useMemo(() => {
    const m = new Map<string, ScheduleEvent>();
    data?.events.forEach((e) => {
      if (e.wishId && !m.has(e.wishId)) m.set(e.wishId, e);
    });
    return m;
  }, [data]);

  const wishes = data?.wishes ?? [];
  const picked = wishes.find((w) => w.id === wishId);
  const visible = showAll ? wishes : wishes.slice(0, INITIAL_VISIBLE);
  const hiddenCount = wishes.length - visible.length;
  const nights = diffDays(start, end);
  const canSave = title.trim().length > 0 && !saving;

  const pickWish = (wish: WishItem) => {
    if (wish.id === wishId) {
      setWishId(undefined);
      return;
    }
    setWishId(wish.id);
    setTitle(wish.title);
  };
  const shift = (days: number) => {
    if (adjusting === 'start') {
      const next = addDays(start, days);
      setStart(next);
      if (next > end) setEnd(next);
    } else if (adjusting === 'end') {
      const next = addDays(end, days);
      if (next >= start) setEnd(next);
    }
  };
  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await repos.schedule.createEvent({ title: title.trim(), date: start, endDate: end > start ? end : undefined, kind, wishId });
      router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetScreen top={101}>
      <SheetTitle>일정 추가</SheetTitle>

      <View style={[styles.field, { marginTop: 16 }]}>
        <FieldLabel label="제목" />
        <SheetInput
          value={title}
          onChangeText={setTitle}
          placeholder="무슨 일정인가요?"
          accessibilityLabel="제목"
          style={text('regular', 15, 21)}
        />
        {picked ? (
          <View style={styles.linked}>
            <View style={styles.linkedChip}>
              <Icon name="linkChip" size={13} />
              <Text style={text('bold', 11.5, 16, colors.do.fg)}>위시리스트와 연결됨</Text>
            </View>
            {picked.subGoals.length > 0 ? <Text style={text('medium', 11.5, 16, colors.gray)}>· {subProgress(picked)}</Text> : null}
          </View>
        ) : null}
      </View>

      <View style={styles.field}>
        <View style={styles.pickHead}>
          <FieldLabel label="위시리스트에서 고르기" note={`하고 싶은 것 ${wishes.length}`} />
          {/* TODO: 위시 검색 (피그마에 검색 화면 없음) */}
          <Pressable accessibilityRole="button" accessibilityLabel="위시 검색" hitSlop={12}>
            <Icon name="searchSm" size={16} />
          </Pressable>
        </View>
        <View style={styles.wishList}>
          {visible.map((wish, i) => {
            const selected = wish.id === wishId;
            const event = eventByWish.get(wish.id);
            return (
              <Pressable
                key={wish.id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => pickWish(wish)}
                style={[styles.wishRow, i > 0 && styles.rowDivider, selected && { backgroundColor: colors.albumBg }]}>
                <View style={[styles.radio, selected ? { backgroundColor: colors.ink } : { borderWidth: 1.5, borderColor: colors.checkbox }]}>
                  {selected ? <Icon name="checkRadio" size={11.9} /> : null}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={text('batang', 14.5, 20)}>{wish.title}</Text>
                  {event ? (
                    <Text style={text('medium', 11.5, 16, colors.do.fg)}>{fmt.dotRange(event.date, event.endDate)} 일정 있음</Text>
                  ) : wish.subGoals.length > 0 ? (
                    <Text style={text('medium', 11.5, 16, colors.gray)}>{subProgress(wish)}</Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
          {hiddenCount > 0 ? (
            <Pressable accessibilityRole="button" onPress={() => setShowAll(true)} style={[styles.more, styles.rowDivider]}>
              <Text style={text('medium', 12.5, 17.5, colors.gray)}>{hiddenCount}개 더 보기</Text>
              <Icon name="chevronMore" size={13} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.field}>
        <FieldLabel label="날짜" note={nights === 0 ? '당일' : `${nights}박 ${nights + 1}일`} />
        <View style={styles.dateRange}>
          <DateBox label="시작일" date={start} active={adjusting === 'start'} onPress={() => setAdjusting((a) => (a === 'start' ? null : 'start'))} />
          <Icon name="arrowRightSm" size={14} />
          <DateBox label="종료일" date={end} active={adjusting === 'end'} onPress={() => setAdjusting((a) => (a === 'end' ? null : 'end'))} />
        </View>
        {/* 피그마에 날짜 선택기 디자인이 없어, 하루씩 옮기는 임시 조절 줄을 둔다. TODO: 달력 선택기로 교체 */}
        {adjusting ? (
          <View style={styles.stepper}>
            <IconButton icon="chevronLeft20" size={20} label="하루 앞으로" onPress={() => shift(-1)} />
            <Text style={text('medium', 13, 18, colors.text2)}>{adjusting === 'start' ? '시작일' : '종료일'} 하루씩 옮기기</Text>
            <IconButton icon="chevronRight20" size={20} label="하루 뒤로" onPress={() => shift(1)} />
          </View>
        ) : null}
      </View>

      <View style={styles.field}>
        <FieldLabel label="종류" />
        <View accessibilityRole="radiogroup" style={styles.kinds}>
          {KINDS.map((k) => {
            const selected = k.key === kind;
            return (
              <Pressable
                key={k.key}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setKind(k.key)}
                style={[styles.kind, selected && { backgroundColor: k.bg, borderColor: k.fg, borderWidth: 1.5 }]}>
                <Icon name={k.dot} size={6} />
                <Text style={text('bold', 13, 18, selected ? k.fg : colors.text2)}>{k.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ marginTop: 20 }}>
        <SheetButtons canSave={canSave} onSave={save} />
      </View>
    </SheetScreen>
  );
}

function subProgress(wish: WishItem) {
  return `하위 목표 ${wish.subGoals.filter((s) => s.done).length}/${wish.subGoals.length}`;
}

function DateBox({ label, date, active, onPress }: { label: string; date: DateKey; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${fmt.monthDayW(date)}`}
      accessibilityState={{ expanded: active }}
      onPress={onPress}
      style={[styles.dateBox, active && { borderColor: colors.ink, borderWidth: 1.5 }]}>
      <Icon name="calendarSm" size={16} />
      <Text style={text('bold', 14.5, 20)}>{fmt.monthDayW(date)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: { marginTop: 18, gap: 8 },
  linked: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  linkedChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.do.bg, borderRadius: 7, paddingLeft: 6, paddingRight: 8, paddingVertical: 3 },
  pickHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wishList: { backgroundColor: colors.sheetCard, borderWidth: 1, borderColor: colors.border, borderRadius: 14, overflow: 'hidden' },
  wishRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11 },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  radio: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 14, paddingVertical: 9 },
  dateRange: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateBox: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, backgroundColor: colors.white, borderWidth: 1.2, borderColor: colors.track, borderRadius: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kinds: { flexDirection: 'row', gap: 8 },
  kind: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 9, backgroundColor: colors.white, borderWidth: 1.2, borderColor: colors.track, borderRadius: 10 },
});
