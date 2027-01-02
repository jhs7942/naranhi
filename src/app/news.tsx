import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PaperCard, Screen } from '@/components/paper';
import { BottomPanel, PanelButton, PanelTextButton } from '@/components/BottomPanel';
import { LoadFailed } from '@/components/LoadFailed';
import { NewsIcon } from '@/components/NewsIcon';
import { useToast } from '@/components/Toast';
import { ScreenHeader } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { NewsRead } from '@/data/types';
import { dayLabel, newsTime, today } from '@/lib/date';
import { loadNews, type NewsItem } from '@/lib/news';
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
    // 경과 시간('3시간 전')은 불러온 시각을 기준으로 보여 준다
    const now = Date.now();
    const { read, news } = await loadNews(r, now, today());
    return { read, news, now };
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
    setData({ ...data, read, news: news.map((n) => (isRead(n) ? { ...n, unread: false } : n)) });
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

  const unread = news.filter((n) => n.unread).length;
  const todayKey = today();
  const now = data?.now ?? 0;

  return (
    <Screen>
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
        {unread > 0 ? (
          <View accessible style={styles.unread}>
            <Text style={text('numeral', 48, 56)}>{unread}</Text>
            <Text style={text('regular', 12, 18, colors.text2, { paddingBottom: 9 })}>안 읽음</Text>
          </View>
        ) : null}
        {news.map((item, i) => {
          const day = dayLabel(item.at, todayKey);
          return (
            <View key={item.id}>
              {i === 0 || day !== dayLabel(news[i - 1].at, todayKey) ? <View style={styles.day}><Text style={text('regular', 11.5, 18, colors.gray)}>{day}</Text><View style={styles.dayLine} /></View> : null}
              <Pressable accessibilityRole="button" accessibilityLabel={`${item.unread ? '안 읽음, ' : ''}${item.title}, ${item.body}`} onPress={() => open(item)}>
                {item.unread ? (
                  <PaperCard tilt={i % 2 ? 0.5 : -0.5} style={styles.row}>
                    <NewsBody item={item} time={newsTime(item.at, todayKey, now)} />
                    <View style={styles.dot} />
                  </PaperCard>
                ) : (
                  <View style={[styles.row, styles.read]}>
                    <NewsBody item={item} time={newsTime(item.at, todayKey, now)} />
                  </View>
                )}
              </Pressable>
            </View>
          );
        })}
        {data && news.length === 0 ? (
          <View>
            <View style={styles.blank}>
              <View style={styles.blankCircle} />
            </View>
            <Text style={[styles.empty, { paddingTop: 40 }]}>아직 새 소식이 없어요</Text>
          </View>
        ) : null}
        {!data && error ? (
          <View style={{ paddingTop: 32 }}>
            <LoadFailed title="소식을 불러오지 못했어요" onRetry={refresh} />
          </View>
        ) : null}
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
    </Screen>
  );
}

/** 안 읽은 소식은 종이 위의 글자색, 읽은 소식은 어두운 바탕의 글자색을 쓴다 */
function NewsBody({ item, time }: { item: NewsItem; time: string }) {
  const sub = item.unread ? colors.inkSoft : colors.gray;
  return (
    <>
      <NewsIcon kind={item.kind} unread={item.unread} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={text('medium', 14, 20, item.unread ? colors.ink : colors.text2)}>{item.title}</Text>
        <Text numberOfLines={2} style={item.unread && item.written ? text('pen', 22, 27, colors.pen) : text('regular', 12.5, 18, sub)}>
          {item.body}
        </Text>
        <Text style={text('regular', 11, 16, sub)}>{time}</Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 },
  unread: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, paddingHorizontal: 8 },
  day: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 18, paddingBottom: 2 },
  dayLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.track },
  row: { flexDirection: 'row', gap: 13, marginTop: 9, paddingVertical: 14, paddingHorizontal: 16 },
  read: { borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', backgroundColor: 'rgba(255,255,255,0.04)' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.orange },
  blank: { width: 230, height: 94, alignSelf: 'center', justifyContent: 'center', marginTop: 76, paddingLeft: 26, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.muted, transform: [{ rotate: '-2deg' }] },
  blankCircle: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.muted },
  empty: { ...text('regular', 14, 22, colors.gray, { textAlign: 'center' }), paddingTop: 80 },
});
