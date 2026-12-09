import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomPanel, PanelButton, PanelTextButton } from '@/components/BottomPanel';
import { NewsIcon } from '@/components/NewsIcon';
import { useToast } from '@/components/Toast';
import { ScreenHeader } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { NewsRead } from '@/data/types';
import { addDays, ago, fmt, toKey, today } from '@/lib/date';
import { buildNews, type NewsItem } from '@/lib/news';
import { requestNotifyPermission, syncReminders } from '@/lib/reminders';
import { useSendMiss } from '@/lib/useSendMiss';
import { colors, text } from '@/theme/tokens';

/** 알림 1 · 알림함 */
export default function NewsScreen() {
  const repos = useRepositories();
  const toast = useToast();
  const [sendMiss, sending] = useSendMiss();
  const [replying, setReplying] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { data, error, reload, refresh, setData } = useQuery(async (r) => {
    const [couple, events, entries, notices, notify, read] = await Promise.all([
      r.couple.getCouple(),
      r.schedule.listEvents(),
      r.diary.listEntries(),
      r.notices.listNotices(),
      r.settings.getNotify(),
      r.settings.getNewsRead(),
    ]);
    return { read, news: buildNews({ couple, events, entries, notices, notify, read, now: Date.now() }) };
  });
  useFocusEffect(useCallback(() => reload(), [reload]));

  // 알림함을 처음 열 때 휴대폰 알림을 허용할지 묻는다. 이미 답했으면 묻지 않는다
  useEffect(() => {
    requestNotifyPermission()
      .then(() => syncReminders(repos))
      .catch(() => undefined);
  }, [repos]);

  const news = data?.news ?? [];
  const saveRead = async (read: NewsRead, isRead: (item: NewsItem) => boolean) => {
    if (!data) return;
    setData({ read, news: news.map((n) => (isRead(n) ? { ...n, unread: false } : n)) });
    try {
      await repos.settings.setNewsRead(read);
    } catch {
      toast('저장하지 못했어요. 다시 시도해 주세요.');
    }
  };
  const open = (item: NewsItem) => {
    // 목록에서 사라진 소식의 id는 함께 정리한다
    if (item.unread && data) saveRead({ ...data.read, ids: [...data.read.ids.filter((id) => news.some((n) => n.id === id)), item.id] }, (n) => n.id === item.id);
    if (item.url) router.push(item.url as Href);
    else setReplying(true);
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title="새 소식" action={{ label: '모두 읽음', disabled: !news.some((n) => n.unread), onPress: () => saveRead({ readAllAt: new Date().toISOString(), ids: [] }, () => true) }} />
      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.gray}
            onRefresh={async () => {
              setRefreshing(true);
              await refresh();
              setRefreshing(false);
            }}
          />
        }>
        <Text style={text('bold', 28, 39, colors.ink, { letterSpacing: -0.8 })}>둘의 소식</Text>
        <Text style={text('regular', 14, 23, colors.gray, { paddingTop: 8 })}>못 본 이야기를 모아뒀어요.</Text>
        {news.map((item, i) => {
          const day = dayLabel(item.at);
          return (
            <View key={item.id}>
              {i === 0 || day !== dayLabel(news[i - 1].at) ? <Text style={text('regular', 11, 18, colors.gray, { paddingTop: 28 })}>{day}</Text> : null}
              <Pressable accessibilityRole="button" accessibilityLabel={`${item.unread ? '안 읽음, ' : ''}${item.title}, ${item.body}`} onPress={() => open(item)} style={[styles.row, !item.unread && { opacity: 0.55 }]}>
                <NewsIcon kind={item.kind} />
                <View style={{ flex: 1, gap: 5 }}>
                  <Text style={text('medium', 13, 19)}>{item.title}</Text>
                  <Text numberOfLines={2} style={text('regular', 12, 18, colors.gray)}>
                    {item.body}
                  </Text>
                  <Text style={text('regular', 10, 15, colors.muted)}>{newsTime(item.at)}</Text>
                </View>
              </Pressable>
            </View>
          );
        })}
        {data && news.length === 0 ? <Text style={styles.empty}>아직 새 소식이 없어요</Text> : null}
        {!data && error ? <Text style={styles.empty}>{'소식을 불러오지 못했어요.\n아래로 당겨 다시 시도해 주세요.'}</Text> : null}
      </ScrollView>

      <BottomPanel visible={replying} title="나도 보고 싶다고 전할까요?" onClose={() => setReplying(false)}>
        <PanelButton
          label="보고 싶어 전하기"
          disabled={sending}
          onPress={async () => {
            setReplying(false);
            await sendMiss();
          }}
        />
        <PanelTextButton label="다음에 할게요" onPress={() => setReplying(false)} />
      </BottomPanel>
    </SafeAreaView>
  );
}

/** 오늘 / 어제 / 12월 1일 */
function dayLabel(iso: string): string {
  const day = toKey(new Date(iso));
  if (day === today()) return '오늘';
  return day === addDays(today(), -1) ? '어제' : fmt.monthDay(day);
}

/** 방금 / 12분 전 / 3시간 전 / 오후 9:40 (어제부터) */
function newsTime(iso: string): string {
  const hours = Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000);
  return hours >= 1 && hours < 24 && toKey(new Date(iso)) === today() ? `${hours}시간 전` : ago(iso);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  body: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 32 },
  row: { flexDirection: 'row', gap: 14, paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: colors.border },
  empty: { ...text('regular', 14, 22, colors.gray, { textAlign: 'center' }), paddingTop: 80 },
});
