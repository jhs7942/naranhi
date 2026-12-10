import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmPanel } from '@/components/ConfirmPanel';
import { OutlineButton } from '@/components/connect/ConnectLayout';
import { useToast } from '@/components/Toast';
import { Icon, ScreenHeader } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { ScheduleEvent } from '@/data/types';
import { diffDays, fmt, today } from '@/lib/date';
import { remindLabel } from '@/lib/news';
import { syncReminders } from '@/lib/reminders';
import { colors, text } from '@/theme/tokens';

/** 일정 11 · 약속 상세 */
export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const repos = useRepositories();
  const toast = useToast();
  const { data, reload } = useQuery(async (r) => {
    const [couple, events, wishes, entries] = await Promise.all([r.couple.getCouple(), r.schedule.listEvents(), r.wishlist.listItems(), r.diary.listEntries()]);
    const event = events.find((e) => e.id === id);
    return { couple, event, wish: wishes.find((w) => w.id === event?.wishId), hasRecord: entries.some((e) => e.date === event?.date) };
  }, [id]);
  // 일정을 고치고 돌아오면 반영
  useFocusEffect(useCallback(() => reload(), [reload]));
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!data) return <SafeAreaView style={styles.screen} />;
  const { couple, event, wish, hasRecord } = data;
  if (!event) {
    return (
      <SafeAreaView style={styles.screen}>
        <ScreenHeader title="우리 약속" />
        <Text style={text('regular', 14, 23, colors.gray, { textAlign: 'center', paddingTop: 160 })}>지워진 약속이에요</Text>
      </SafeAreaView>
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
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title="우리 약속" action={{ label: '수정', onPress: () => router.push({ pathname: '/schedule-add', params: { id: event.id } }) }} />
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={text('regular', 11, 16, colors.gray)}>
          {fmt.longDay(event.date)}
          {event.endDate ? ` – ${fmt.longDay(event.endDate)}` : ''}
        </Text>
        <Text style={text('bold', 28, 39, colors.ink, { letterSpacing: -0.8, paddingTop: 8 })}>{event.title}</Text>
        <Text style={text('regular', 14, 23, colors.gray, { paddingTop: 10 })}>{countdown(event)}</Text>

        <View style={styles.row}>
          <Text style={text('regular', 12, 17, colors.gray)}>알림</Text>
          <Text style={text('medium', 12, 17)}>{remindLabel(event.remindDaysBefore)}</Text>
        </View>
        {event.memo ? (
          <View style={styles.memo}>
            <Text style={text('regular', 11, 16, colors.gray)}>메모</Text>
            <Text selectable style={text('regular', 14, 25, colors.text2, { paddingTop: 6 })}>
              {event.memo}
            </Text>
          </View>
        ) : null}

        {wish ? (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/wish/[id]', params: { id: wish.id } })} style={styles.card}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={text('regular', 10, 14, colors.gray)}>같이 하고 싶던 일</Text>
              <Text style={text('medium', 12, 18)}>{wish.title}</Text>
              <Text style={text('regular', 10, 14, colors.gray)}>위시리스트에서 이어진 약속</Text>
            </View>
            <Icon name="chevronRight16" size={16} />
          </Pressable>
        ) : null}

        <View style={{ flex: 1, minHeight: 32 }} />
        {couple.members.length > 1 ? (
          <Text style={text('regular', 10, 14, colors.gray, { textAlign: 'center', paddingBottom: 14 })}>{[...couple.members].sort((a) => (a.id === couple.meId ? 1 : -1)).map((m) => m.name).join(' ❤️ ')}의 약속</Text>
        ) : null}
        {hasRecord ? <OutlineButton label="이날의 기록 보기" onPress={() => router.push({ pathname: '/record/[date]', params: { date: event.date } })} /> : null}
        {/* 피그마에 일정을 지우는 곳이 없어 맨 아래에 작은 글자로 둔다 */}
        <Pressable accessibilityRole="button" onPress={() => setConfirming(true)} style={styles.delete}>
          <Text style={text('regular', 12, 17, colors.gray)}>일정 삭제</Text>
        </Pressable>
      </ScrollView>

      <ConfirmPanel visible={confirming} title="이 일정을 삭제할까요?" message="둘의 달력에서 사라지고, 되돌릴 수 없어요." confirmLabel="삭제" busy={deleting} onConfirm={remove} onClose={() => setConfirming(false)} />
    </SafeAreaView>
  );
}

/** 제목 아래의 한마디 */
function countdown(event: ScheduleEvent): string {
  const now = today();
  const left = diffDays(now, event.date);
  if (left > 1) return `${left}일 남았어요.`;
  if (left === 1) return '내일, 드디어 그날이에요.';
  if ((event.endDate ?? event.date) >= now) return '바로 오늘이에요.';
  return '함께 보낸 날이에요.';
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  body: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 24, paddingVertical: 16, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
  memo: { paddingTop: 18 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 24, padding: 16, borderRadius: 12, backgroundColor: colors.surface },
  delete: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
});
