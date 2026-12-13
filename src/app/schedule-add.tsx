import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { MonthCalendar } from '@/components/MonthCalendar';
import { EVENT_COLORS } from '@/components/ScheduleRow';
import { FieldLabel, SheetButtons, SheetInput, SheetScreen, SheetTitle } from '@/components/Sheet';
import { useToast } from '@/components/Toast';
import { Icon } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { DateKey, ScheduleColor, ScheduleEvent, WishItem } from '@/data/types';
import { addDays, diffDays, fmt, today } from '@/lib/date';
import { REMIND_OPTIONS, remindLabel } from '@/lib/news';
import { kindOfColor, MEET_COLOR } from '@/lib/schedule';
import { requestNotifyPermission, syncReminders } from '@/lib/reminders';
import { colors, text } from '@/theme/tokens';

const MAX_TITLE = 100;
const MAX_MEMO = 500;
const COLOR_NAMES: Record<ScheduleColor, string> = { black: '검정, 만나는 날', blue: '파랑', red: '빨강', green: '초록' };

/** 지금 펼친 고르기 목록. 한 번에 하나만 연다 */
type Open = 'wish' | 'start' | 'end' | 'remind' | undefined;

/** 일정 4~10 · 일정 추가. id를 주면 그 일정을 고치고, wishId를 주면 그 위시를 고른 채로 연다 */
export default function ScheduleAddScreen() {
  const params = useLocalSearchParams<{ date?: string; id?: string; wishId?: string }>();
  const { data } = useQuery(async (r) => {
    const [wishes, events] = await Promise.all([r.wishlist.listItems(), r.schedule.listEvents()]);
    return { wishes, event: events.find((e) => e.id === params.id) };
  });
  return (
    <SheetScreen>
      {/* 고칠 일정과 위시로 초깃값을 정하므로, 데이터가 온 뒤에 폼을 그린다 */}
      {data ? <EventForm event={data.event} wishes={data.wishes} initialDate={params.date ?? today()} initialWish={data.wishes.find((w) => w.id === params.wishId)} /> : null}
    </SheetScreen>
  );
}

function EventForm({ event, wishes, initialDate, initialWish }: { event?: ScheduleEvent; wishes: WishItem[]; initialDate: DateKey; initialWish?: WishItem }) {
  const repos = useRepositories();
  const toast = useToast();
  const [title, setTitle] = useState(event?.title ?? initialWish?.title ?? '');
  const [color, setColor] = useState<ScheduleColor>(event?.color ?? MEET_COLOR);
  const [wishId, setWishId] = useState(event?.wishId ?? initialWish?.id);
  const [start, setStart] = useState(event?.date ?? initialDate);
  const [end, setEnd] = useState(event?.endDate ?? event?.date ?? initialDate);
  // 기본은 '미리 알림 없음'
  const [remind, setRemind] = useState(event?.remindDaysBefore);
  const [memo, setMemo] = useState(event?.memo ?? '');
  const [open, setOpen] = useState<Open>(undefined);
  const [saving, setSaving] = useState(false);

  const picked = wishes.find((w) => w.id === wishId);
  // 이룬 위시는 새로 고를 수 없지만, 이미 이어진 것은 보여 준다
  const choices = wishes.filter((w) => !w.done || w.id === wishId);
  const nights = diffDays(start, end);
  const canSave = title.trim().length > 0 && !saving;
  const toggle = (next: Open) => setOpen((current) => (current === next ? undefined : next));

  const pickWish = (wish: WishItem) => {
    setOpen(undefined);
    if (wish.id === wishId) {
      setWishId(undefined);
      return;
    }
    setWishId(wish.id);
    setTitle(wish.title);
  };
  const pickDate = (date: DateKey) => {
    if (open === 'end') {
      setEnd(date);
      // 종료일을 시작일보다 앞으로 고르면 그날 하루짜리로 본다
      if (date < start) setStart(date);
    } else {
      // 시작일을 옮기면 며칠짜리인지는 그대로 둔다
      setStart(date);
      setEnd(addDays(date, nights));
    }
    setOpen(undefined);
  };
  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    const input = {
      title: title.trim(),
      date: start,
      endDate: end > start ? end : undefined,
      color,
      remindDaysBefore: remind,
      memo: memo.trim() || undefined,
      wishId,
    };
    try {
      if (event) await repos.schedule.updateEvent(event.id, input);
      else await repos.schedule.createEvent(input);
      // 휴대폰 알림을 새 내용으로 다시 예약한다. 실패해도 일정은 저장됐다
      const allowed = remind === undefined || (await requestNotifyPermission().catch(() => true));
      syncReminders(repos).catch(() => undefined);
      if (!allowed) toast('휴대폰 설정에서 알림을 허용해 주세요');
      router.back();
    } catch {
      toast('저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View>
      <View style={styles.head}>
        <SheetTitle>{event ? '일정 수정' : '일정 추가'}</SheetTitle>
        <View style={{ flex: 1 }} />
        {kindOfColor(color) === 'meet' ? <Text style={text('medium', 11.5, 16, colors.gray)}>만나는 날</Text> : null}
        <View accessibilityRole="radiogroup" style={styles.dots}>
          {(Object.keys(EVENT_COLORS) as ScheduleColor[]).map((c) => (
            <Pressable key={c} accessibilityRole="radio" accessibilityLabel={COLOR_NAMES[c]} accessibilityState={{ selected: c === color }} hitSlop={{ top: 12, bottom: 12, left: 5, right: 5 }} onPress={() => setColor(c)} style={[styles.dot, { backgroundColor: EVENT_COLORS[c] }]}>
              {c === color ? <Icon name="checkRadio" size={12} /> : null}
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.field}>
        <FieldLabel label="제목" />
        <SheetInput value={title} onChangeText={setTitle} maxLength={MAX_TITLE} placeholder="무슨 일정인가요?" accessibilityLabel="제목" style={text('regular', 15, 21)} />
      </View>

      <View style={styles.field}>
        <SelectBox label="위시리스트에서 고르기" value={picked?.title ?? '선택'} open={open === 'wish'} onPress={() => toggle('wish')} />
        {open === 'wish' ? (
          <View style={styles.list}>
            {choices.length === 0 ? <Text style={text('regular', 13, 18, colors.gray, { padding: 14 })}>아직 적어둔 위시가 없어요</Text> : null}
            {choices.map((wish, i) => (
              <OptionRow key={wish.id} label={wish.title} serif divider={i > 0} selected={wish.id === wishId} onPress={() => pickWish(wish)} />
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.field}>
        <FieldLabel label="날짜" note={nights === 0 ? '당일' : `${nights}박 ${nights + 1}일`} />
        <View style={styles.dateRange}>
          <DateBox label="시작일" date={start} active={open === 'start'} onPress={() => toggle('start')} />
          <Icon name="arrowRightSm" size={14} />
          <DateBox label="종료일" date={end} active={open === 'end'} onPress={() => toggle('end')} />
        </View>
        {open === 'start' || open === 'end' ? (
          // 피그마에 날짜 고르는 모습이 없어 커플 연결의 달력을 함께 쓴다
          <View style={[styles.list, { padding: 14 }]}>
            <MonthCalendar key={open} value={open === 'end' ? end : start} max={addDays(today(), 365 * 3)} onChange={pickDate} />
          </View>
        ) : null}
      </View>

      <View style={styles.field}>
        <SelectBox label="알림" value={remindLabel(remind)} open={open === 'remind'} onPress={() => toggle('remind')} />
        {open === 'remind' ? (
          <View style={styles.list}>
            {REMIND_OPTIONS.map((days, i) => (
              <OptionRow
                key={String(days)}
                label={remindLabel(days)}
                divider={i > 0}
                selected={days === remind}
                onPress={() => {
                  setRemind(days);
                  setOpen(undefined);
                }}
              />
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.field}>
        <FieldLabel label="메모" />
        <TextInput
          value={memo}
          onChangeText={setMemo}
          maxLength={MAX_MEMO}
          multiline
          placeholder="남겨둘 말을 적어주세요"
          placeholderTextColor={colors.hint}
          accessibilityLabel="메모"
          textAlignVertical="top"
          style={[text('regular', 14, 21), styles.memo]}
        />
      </View>

      <View style={{ marginTop: 20 }}>
        <SheetButtons canSave={canSave} onSave={save} />
      </View>
    </View>
  );
}

/** 누르면 아래로 목록이 펼쳐지는 칸 */
function SelectBox({ label, value, open, onPress }: { label: string; value: string; open: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} accessibilityState={{ expanded: open }} onPress={onPress} style={[styles.select, open && styles.active]}>
      <Text style={text('bold', 13, 18)}>{label}</Text>
      <Text numberOfLines={1} style={text('regular', 13, 18, colors.gray, { flex: 1, textAlign: 'right' })}>
        {value}
      </Text>
      <Icon name="chevronDownSm" size={14} style={open ? { transform: [{ rotate: '180deg' }] } : undefined} />
    </Pressable>
  );
}

function OptionRow({ label, serif, divider, selected, onPress }: { label: string; serif?: boolean; divider: boolean; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={[styles.option, divider && styles.divider, selected && { backgroundColor: colors.albumBg }]}>
      <View style={[styles.radio, selected ? { backgroundColor: colors.ink } : { borderWidth: 1.5, borderColor: colors.checkbox }]}>{selected ? <Icon name="checkRadio" size={12} /> : null}</View>
      <Text style={text(serif ? 'batang' : 'regular', 14, 20, colors.ink, { flex: 1 })}>{label}</Text>
    </Pressable>
  );
}

function DateBox({ label, date, active, onPress }: { label: string; date: DateKey; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${fmt.monthDayW(date)}`} accessibilityState={{ expanded: active }} onPress={onPress} style={[styles.dateBox, active && styles.active]}>
      <Icon name="calendarSm" size={16} />
      <Text style={text('bold', 14.5, 20)}>{fmt.monthDayW(date)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dots: { flexDirection: 'row', gap: 10 },
  dot: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  field: { marginTop: 16, gap: 8 },
  select: { height: 49, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.2, borderColor: colors.track },
  active: { borderColor: colors.ink, borderWidth: 1.5 },
  list: { backgroundColor: colors.sheetCard, borderWidth: 1, borderColor: colors.border, borderRadius: 14, overflow: 'hidden' },
  option: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  radio: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dateRange: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateBox: { flex: 1, height: 46, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderWidth: 1.2, borderColor: colors.track, borderRadius: 12 },
  memo: { minHeight: 70, padding: 14, paddingTop: 12, borderWidth: 1.2, borderColor: colors.track, borderRadius: 12, outlineStyle: 'none' } as object,
});
