import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { TimeWheel } from '@/components/DateWheel';
import { MonthCalendar } from '@/components/MonthCalendar';
import { EVENT_INKS } from '@/components/ScheduleRow';
import { SheetScreen } from '@/components/Sheet';
import { useToast } from '@/components/Toast';
import { Icon, IconButton } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { DateKey, ScheduleColor, ScheduleEvent, WishItem } from '@/data/types';
import { addDays, dDay, diffDays, fmt, parse, today, toKey, weekday } from '@/lib/date';
import { eventReminder, remindAt } from '@/lib/news';
import { kindOfColor, MEET_COLOR } from '@/lib/schedule';
import { requestNotifyPermission, syncReminders } from '@/lib/reminders';
import { colors, text } from '@/theme/tokens';

const MAX_TITLE = 100;
const MAX_MEMO = 500;
/** 종이 위의 흐린 안내 글 */
const HINT = 'rgba(29,28,34,0.38)';
const COLOR_NAMES: Record<ScheduleColor, string> = { black: '검정, 만나는 날', blue: '파랑', red: '빨강', green: '초록' };

/** 자주 쓰는 알림 시점. 며칠 전 아침인지 */
const PRESETS = [
  { days: 0, label: '당일 아침' },
  { days: 1, label: '하루 전' },
  { days: 7, label: '일주일 전' },
] as const;

/** 지금 펼친 고르기 목록. 한 번에 하나만 연다 */
type Open = 'wish' | 'start' | 'end' | 'reminderDate' | 'reminderTime' | undefined;

/** 일정 4~10 · 일정 추가. id를 주면 그 일정을 고치고, wishId를 주면 그 위시를 고른 채로 연다 */
export default function ScheduleAddScreen() {
  const params = useLocalSearchParams<{ date?: string; id?: string; wishId?: string }>();
  const { data } = useQuery(async (r) => {
    const [wishes, events] = await Promise.all([r.wishlist.listItems(), r.schedule.listEvents()]);
    return { wishes, event: events.find((e) => e.id === params.id) };
  });
  return (
    <SheetScreen paper>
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
  // undefined는 기존 알림 유지, null은 알림 해제다. 예전 상대 날짜 알림은 시작일을 따라간다.
  const [custom, setCustom] = useState<Date | null>();
  const reminder = custom === undefined && event ? eventReminder({ ...event, date: start }) : custom;
  const [memo, setMemo] = useState(event?.memo ?? '');
  const [open, setOpen] = useState<Open>(undefined);
  const [saving, setSaving] = useState(false);
  /** 이 시각보다 앞선 알림은 고를 수 없다 */
  const [openedAt] = useState(() => Date.now());

  const picked = wishes.find((w) => w.id === wishId);
  // 이룬 위시는 새로 고를 수 없지만, 이미 이어진 것은 보여 준다
  const choices = wishes.filter((w) => !w.done || w.id === wishId);
  const nights = diffDays(start, end);
  const canSave = title.trim().length > 0 && !saving;
  const toggle = (next: Open) => setOpen((current) => (current === next ? undefined : next));
  const presetAt = (date: DateKey, days: number) => remindAt(addDays(date, -days));
  const preset = PRESETS.find((p) => reminder?.getTime() === presetAt(start, p.days).getTime())?.days;
  const pickReminder = (at: Date | null) => {
    setCustom(at);
    setOpen(undefined);
  };
  /** '며칠 전 아침'으로 정한 알림은 시작일을 따라간다. 옮긴 시각이 이미 지났으면 알림을 끈다 */
  const moveStart = (date: DateKey) => {
    setStart(date);
    if (preset === undefined) return;
    const at = presetAt(date, preset);
    setCustom(at.getTime() > Date.now() ? at : null);
  };
  const customReminder = () => {
    const next = reminder ?? remindAt(start);
    if (next.getTime() <= Date.now()) {
      next.setTime(Math.ceil((Date.now() + 10 * 60_000) / 300_000) * 300_000);
    }
    setCustom(next);
    setOpen('reminderTime');
  };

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
      if (date < start) moveStart(date);
    } else {
      // 시작일을 옮기면 며칠짜리인지는 그대로 둔다
      moveStart(date);
      setEnd(addDays(date, nights));
    }
    setOpen(undefined);
  };
  const save = async () => {
    if (!canSave) return;
    if (custom && custom.getTime() <= Date.now()) {
      toast('알림을 지금보다 이후로 설정해 주세요.');
      return;
    }
    setSaving(true);
    const input = {
      title: title.trim(),
      date: start,
      endDate: end > start ? end : undefined,
      color,
      reminderAt: custom === undefined ? event?.reminderAt : custom?.toISOString(),
      remindDaysBefore: custom === undefined ? event?.remindDaysBefore : undefined,
      memo: memo.trim() || undefined,
      wishId,
    };
    try {
      if (event) await repos.schedule.updateEvent(event.id, input);
      else await repos.schedule.createEvent(input);
      // 휴대폰 알림을 새 내용으로 다시 예약한다. 실패해도 일정은 저장됐다
      const allowed = !reminder || (await requestNotifyPermission().catch(() => false));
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
        <Text style={text('bold', 16, 23, colors.ink, { flex: 1 })}>{event ? '약속 고치기' : '약속 넣기'}</Text>
        <IconButton icon="x" size={18} tint={colors.ink} label="닫기" onPress={() => router.back()} />
      </View>

      <TextInput value={title} onChangeText={setTitle} maxLength={MAX_TITLE} placeholder="무슨 약속인가요?" placeholderTextColor={HINT} selectionColor={colors.pen} accessibilityLabel="제목" style={[text('pen', 30, 38, colors.pen), styles.title]} />

      <SelectBox label="위시리스트에서 고르기" value={picked?.title ?? ''} open={open === 'wish'} onPress={() => toggle('wish')} />
      {open === 'wish' ? (
        <View style={styles.list}>
          {choices.length === 0 ? <Text style={text('regular', 13, 18, colors.gray, { padding: 14 })}>아직 적어둔 위시가 없어요</Text> : null}
          {choices.map((wish, i) => (
            <OptionRow key={wish.id} label={wish.title} divider={i > 0} selected={wish.id === wishId} onPress={() => pickWish(wish)} />
          ))}
        </View>
      ) : null}

      <View style={styles.dates}>
        <DateButton label="시작일" date={start} active={open === 'start'} onPress={() => toggle('start')} />
        <Icon name="arrowRightSm" size={16} tint={colors.ink} />
        <DateButton label="종료일" date={end} active={open === 'end'} onPress={() => toggle('end')} />
        <View style={styles.length}>
          <Text style={text('bold', 13, 19, colors.ink)}>{nights === 0 ? '하루' : `${nights}박 ${nights + 1}일`}</Text>
          <Text style={text('mono', 11.5, 17, colors.inkSoft)}>{dDay(today(), start)}</Text>
        </View>
      </View>
      {open === 'start' || open === 'end' ? (
        <View style={[styles.list, { padding: 14 }]}>
          <MonthCalendar key={open} value={open === 'end' ? end : start} max={addDays(today(), 365 * 3)} onChange={pickDate} />
        </View>
      ) : null}

      <View style={styles.colorRow}>
        <View accessibilityRole="radiogroup" style={styles.dots}>
          {(Object.keys(EVENT_INKS) as ScheduleColor[]).map((c) => (
            <Pressable key={c} accessibilityRole="radio" accessibilityLabel={COLOR_NAMES[c]} accessibilityState={{ selected: c === color }} hitSlop={7} onPress={() => setColor(c)} style={[styles.ring, c === color && { borderColor: EVENT_INKS[c] }]}>
              <View style={[styles.dot, { backgroundColor: EVENT_INKS[c] }]} />
            </Pressable>
          ))}
        </View>
        <Text style={text('regular', 12, 18, colors.inkSoft)}>{kindOfColor(color) === 'meet' ? '만나는 날' : '둘이 뜻을 정하는 색'}</Text>
      </View>

      <View accessibilityRole="radiogroup" accessibilityLabel="미리 알림" style={styles.chips}>
        <Chip label="미리 알림 없음" selected={!reminder} onPress={() => pickReminder(null)} />
        {PRESETS.map((p) => (
          <Chip key={p.days} label={p.label} selected={p.days === preset} disabled={presetAt(start, p.days).getTime() <= openedAt} onPress={() => pickReminder(presetAt(start, p.days))} />
        ))}
        <Chip label="직접 정하기" selected={!!reminder && preset === undefined} onPress={customReminder} />
      </View>
      {reminder && preset === undefined ? (
        <View style={styles.reminder}>
          <Pressable accessibilityRole="button" accessibilityLabel={`알림 날짜 ${fmt.fullDay(toKey(reminder))}`} accessibilityState={{ expanded: open === 'reminderDate' }} onPress={() => toggle('reminderDate')} style={styles.reminderPart}>
            <Text style={text('medium', 14, 20, open === 'reminderDate' ? colors.pen : colors.ink)}>
              {reminder.getFullYear() !== parse(start).getFullYear() ? `${reminder.getFullYear()}. ` : ''}
              {fmt.monthDay(toKey(reminder))}
            </Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`알림 시간 ${fmt.time(reminder.toISOString())}`} accessibilityState={{ expanded: open === 'reminderTime' }} onPress={() => toggle('reminderTime')} style={styles.reminderPart}>
            <Text style={text('medium', 14, 20, open === 'reminderTime' ? colors.pen : colors.ink)}>{fmt.time(reminder.toISOString())}</Text>
          </Pressable>
          <Text style={text('regular', 13, 20, colors.inkSoft)}>에 알려요</Text>
        </View>
      ) : null}
      {reminder && open === 'reminderDate' ? (
        <View style={[styles.list, { padding: 14 }]}>
          <MonthCalendar
            value={toKey(reminder)}
            max={addDays(today(), 365 * 3)}
            onChange={(date) => {
              const next = parse(date);
              next.setHours(reminder.getHours(), reminder.getMinutes());
              setCustom(next);
              setOpen(undefined);
            }}
          />
        </View>
      ) : null}
      {reminder && open === 'reminderTime' ? (
        <View style={[styles.list, { borderRadius: 24 }]}>
          <TimeWheel value={reminder} onChange={setCustom} />
        </View>
      ) : null}

      <TextInput value={memo} onChangeText={setMemo} maxLength={MAX_MEMO} multiline placeholder="시간, 장소처럼 남겨둘 말" placeholderTextColor={HINT} selectionColor={colors.pen} accessibilityLabel="메모" textAlignVertical="top" style={[text('regular', 14, 21, colors.ink), styles.memo]} />

      <Pressable accessibilityRole="button" accessibilityState={{ disabled: !canSave }} disabled={!canSave} onPress={save} style={({ pressed }) => [styles.save, !canSave && { opacity: 0.4 }, pressed && { opacity: 0.8 }]}>
        <Text style={text('bold', 15.5, 22, colors.note.cream)}>{saving ? '넣는 중' : event ? '저장' : '달력에 넣기'}</Text>
      </Pressable>
    </View>
  );
}

function Chip({ label, selected, disabled, onPress }: { label: string; selected: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected, disabled }} disabled={disabled} hitSlop={{ top: 6, bottom: 6 }} onPress={onPress} style={[styles.chip, selected && { backgroundColor: colors.ink, borderColor: colors.ink }, disabled && { opacity: 0.35 }]}>
      <Text style={text(selected ? 'bold' : 'regular', 12, 18, selected ? colors.white : colors.ink)}>{label}</Text>
    </Pressable>
  );
}

/** 누르면 아래로 목록이 펼쳐지는 칸 */
function SelectBox({ label, value, open, onPress }: { label: string; value: string; open: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} accessibilityState={{ expanded: open }} onPress={onPress} style={[styles.select]}>
      <Text style={text('regular', 12.5, 18, colors.inkSoft)}>{label}</Text>
      <Text numberOfLines={1} style={text('medium', 13, 18, colors.ink, { flex: 1, textAlign: 'right' })}>
        {value}
      </Text>
      <Icon name="chevronDownSm" size={14} tint={colors.inkSoft} style={open ? { transform: [{ rotate: '180deg' }] } : undefined} />
    </Pressable>
  );
}

function OptionRow({ label, divider, selected, onPress }: { label: string; divider: boolean; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={[styles.option, divider && styles.divider, selected && { backgroundColor: colors.surfaceAlt }]}>
      <View style={[styles.radio, selected ? { backgroundColor: colors.button } : { borderWidth: 1.5, borderColor: colors.checkbox }]}>{selected ? <Icon name="checkRadio" size={12} /> : null}</View>
      <Text style={text('regular', 14, 20, colors.text, { flex: 1 })}>{label}</Text>
    </Pressable>
  );
}

function DateButton({ label, date, active, onPress }: { label: string; date: DateKey; active: boolean; onPress: () => void }) {
  const color = active ? colors.pen : colors.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${fmt.monthDayW(date)}`} accessibilityState={{ expanded: active }} onPress={onPress} style={styles.dateButton}>
      <Text style={text('numeral', 31, 40, color, { letterSpacing: -1.2 })}>{fmt.dotMonthDay(date)}</Text>
      <Text style={text('regular', 12, 18, color, { paddingBottom: 7 })}>{weekday(date)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', marginRight: -12 },
  title: { height: 48, padding: 0, borderBottomWidth: 1, borderBottomColor: 'rgba(29,28,34,0.4)', outlineStyle: 'none' } as object,
  select: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dates: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  dateButton: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, minHeight: 44 },
  length: { flex: 1, alignItems: 'flex-end' },
  // 달력과 바퀴는 다른 화면과 같은 어두운 상자에 담는다
  list: { marginVertical: 8, backgroundColor: colors.panel, borderRadius: 18, overflow: 'hidden' },
  option: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  radio: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  colorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  dots: { flexDirection: 'row', gap: 14, marginLeft: -3 },
  ring: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  dot: { width: 23, height: 23, borderRadius: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, paddingVertical: 6 },
  chip: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(29,28,34,0.24)' },
  reminder: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  reminderPart: { minHeight: 44, justifyContent: 'center' },
  memo: { minHeight: 46, marginTop: 4, paddingVertical: 11, paddingHorizontal: 2, borderBottomWidth: 1, borderBottomColor: 'rgba(29,28,34,0.25)', outlineStyle: 'none' } as object,
  save: { minHeight: 50, marginTop: 14, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.note.buttonInk },
});
