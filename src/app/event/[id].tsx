import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Waiting } from '@/components/Waiting';
import { PaperCard, Screen } from '@/components/paper';
import { ConfirmPanel } from '@/components/ConfirmPanel';
import { OutlineButton } from '@/components/connect/ConnectLayout';
import { EVENT_INKS } from '@/components/ScheduleRow';
import { useToast } from '@/components/Toast';
import { Icon, ScreenHeader } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import { eventDDay, fmt, today, weekday } from '@/lib/date';
import { remindLabel } from '@/lib/news';
import { syncReminders } from '@/lib/reminders';
import { colors, text } from '@/theme/tokens';

/** 일정 11 · 약속 상세 */
export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const repos = useRepositories();
  const toast = useToast();
  const { data, error, reload, refresh } = useQuery(async (r) => {
    const [events, wishes, entries] = await Promise.all([r.schedule.listEvents(), r.wishlist.listItems(), r.diary.listEntries()]);
    const event = events.find((e) => e.id === id);
    return { event, wish: wishes.find((w) => w.id === event?.wishId), hasRecord: entries.some((e) => e.date === event?.date) };
  }, [id]);
  // 일정을 고치고 돌아오면 반영
  useFocusEffect(useCallback(() => reload(), [reload]));
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!data) return <Screen>{error ? <><ScreenHeader title="우리 약속" /><Waiting failed="약속을 불러오지 못했어요" onRetry={refresh} /></> : null}</Screen>;
  const { event, wish, hasRecord } = data;
  if (!event) {
    return (
      <Screen>
        <ScreenHeader title="우리 약속" />
        <Text style={text('regular', 14, 23, colors.gray, { textAlign: 'center', paddingTop: 160 })}>지워진 약속이에요</Text>
      </Screen>
    );
  }

  const remove = async () => {
    setDeleting(true);
    try {
      await repos.schedule.deleteEvent(event.id);
      // 지운 일정의 휴대폰 알림도 지운다
      syncReminders(repos).catch(() => undefined);
      setConfirming(false);
      router.back();
    } catch {
      setConfirming(false);
      toast('지우지 못했어요. 다시 시도해 주세요.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title="우리 약속" action={{ label: '수정', onPress: () => router.push({ pathname: '/schedule-add', params: { id: event.id } }) }} />
      <ScrollView contentContainerStyle={styles.body}>
        <PaperCard tilt={-0.8} style={styles.paper}>
          <View style={styles.date}>
            <View style={[styles.dot, { backgroundColor: EVENT_INKS[event.color] }]} />
            <Text style={text('numeral', 33, 42, colors.ink, { letterSpacing: -1.2 })}>{fmt.dotRange(event.date, event.endDate)}</Text>
            <Text style={text('regular', 12.5, 19, colors.inkSoft, { flex: 1, paddingTop: 12 })}>
              {event.date.slice(0, 4)}년 {weekday(event.date)}
              {event.endDate ? `–${weekday(event.endDate)}` : ''}요일
            </Text>
            <Text style={text('mono', 13, 19, colors.inkSoft, { paddingTop: 12 })}>{eventDDay(event, today())}</Text>
          </View>
          <Text style={text('pen', 36, 44, colors.pen, { paddingTop: 10 })}>{event.title}</Text>
          {event.memo ? (
            <Text selectable style={[text('batang', 15, 26, colors.ink), styles.memo]}>
              {event.memo}
            </Text>
          ) : null}
        </PaperCard>

        <View style={styles.row}>
          <Text style={text('regular', 13, 19, colors.gray)}>알림</Text>
          <Text style={text('medium', 13, 19)}>{remindLabel(event)}</Text>
        </View>

        {wish ? (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/wish/[id]', params: { id: wish.id } })} style={styles.card}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={text('regular', 12, 17, colors.gray)}>같이 하고 싶던 일</Text>
              <Text style={text('medium', 15, 22)}>{wish.title}</Text>
            </View>
            <Icon name="chevronRight16" size={16} />
          </Pressable>
        ) : null}

        <View style={{ flex: 1, minHeight: 32 }} />
        {hasRecord ? <OutlineButton label="이날의 기록 보기" onPress={() => router.push({ pathname: '/record/[date]', params: { date: event.date } })} /> : null}
        {/* 피그마에 일정을 지우는 곳이 없어 맨 아래에 작은 글자로 둔다 */}
        <Pressable accessibilityRole="button" onPress={() => setConfirming(true)} style={styles.delete}>
          <Text style={text('regular', 12, 17, colors.gray)}>일정 삭제</Text>
        </Pressable>
      </ScrollView>

      <ConfirmPanel visible={confirming} title="이 일정을 삭제할까요?" message="둘의 달력에서 사라지고, 되돌릴 수 없어요." confirmLabel="삭제" busy={deleting} onConfirm={remove} onClose={() => setConfirming(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 24, paddingVertical: 16, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
  paper: { paddingHorizontal: 22, paddingTop: 24, paddingBottom: 24 },
  date: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  memo: { marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.inkLine },
  card: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  delete: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
});
