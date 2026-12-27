import * as Notifications from 'expo-notifications';
import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { useRepositories } from '@/data/DataProvider';
import type { NotifySettings } from '@/data/types';
import { today } from '@/lib/date';
import { loadNews, type NewsItem } from '@/lib/news';
import { onDeviceToken, syncPushDevice } from '@/lib/push';
import { syncReminders } from '@/lib/reminders';
import { colors, shadows, text } from '@/theme/tokens';
import { NewsIcon } from './NewsIcon';

/** 앱을 보고 있는 동안 새 소식을 확인하는 간격 */
const POLL_MS = 30_000;
const VISIBLE_MS = 5_000;

/** 알림 설정으로 끌 수 있는 소식. 일정은 목록을 만들 때 이미 걸러진다 */
const isMuted = (kind: NewsItem['kind'], notify: NotifySettings) => (kind === 'miss' || kind === 'entry' || kind === 'heart') && !notify[kind];

/**
 * 알림 2·3 · 앱을 보고 있을 때 위에서 잠깐 보이는 새 소식.
 * 앱을 닫아 둔 동안의 소식은 서버 푸시로 온다. 그 푸시를 받을 폰도 여기서 등록한다.
 */
export function NewsBanner() {
  const repos = useRepositories();
  const { userId } = useAuth();
  const insets = useSafeAreaInsets();
  // 연결 화면과 삭제 취소 화면에서는 보여 주지 않는다
  const pathname = usePathname();
  const hidden = pathname.startsWith('/connect/') || pathname === '/restore' || pathname === '/login';
  const [item, setItem] = useState<NewsItem | undefined>(undefined);
  /** 이미 알고 있는 소식. 처음 확인할 때까지는 undefined */
  const known = useRef<Set<string> | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    known.current = undefined;
    const check = async () => {
      if (AppState.currentState !== 'active') return;
      syncReminders(repos).catch(() => undefined);
      const { news, notify } = await loadNews(repos, Date.now(), today());
      if (!alive) return;
      // 인터넷이 없어 실패하면 다음 확인 때 다시 한다
      syncPushDevice(userId, notify).catch(() => undefined);
      const before = known.current;
      known.current = new Set([...(before ?? []), ...news.map((n) => n.id)]);
      // 앱을 켤 때 이미 있던 소식은 알림함에서 본다
      const fresh = before && news.find((n) => n.unread && !before.has(n.id) && !isMuted(n.kind, notify));
      if (fresh) setItem(fresh);
    };
    const run = () => void check().catch(() => undefined);
    run();
    const timer = setInterval(run, POLL_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    // 드물게 폰의 푸시 토큰이 바뀐다. 웹에는 푸시가 없다
    const tokenSubscription = Platform.OS === 'web' ? undefined : Notifications.addPushTokenListener(onDeviceToken);
    return () => {
      alive = false;
      clearInterval(timer);
      subscription.remove();
      tokenSubscription?.remove();
    };
  }, [repos, userId]);

  useEffect(() => {
    if (!item) return;
    const timer = setTimeout(() => setItem(undefined), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [item]);

  if (!item || hidden) return null;
  return (
    <View style={[styles.wrap, { top: insets.top + 8 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
        onPress={() => {
          setItem(undefined);
          router.push((item.url ?? '/news') as Href);
        }}
        style={[styles.card, shadows.card]}>
        <NewsIcon kind={item.kind} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text numberOfLines={1} style={text('bold', 13, 19)}>
            {item.title}
          </Text>
          <Text numberOfLines={1} style={text('regular', 12, 17, colors.gray)}>
            {item.kind === 'entry' ? '기록 읽기' : item.body}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

/** 휴대폰 알림을 눌러 들어오면 그 화면을 연다. 웹에서는 쓰지 않는다 */
export function NotificationOpener() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = response?.notification.request.content.data?.url;
    if (typeof url !== 'string') return;
    // 같은 알림으로 다시 열리지 않게 지운다
    Notifications.clearLastNotificationResponse();
    router.push(url as Href);
  }, [response]);
  return null;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16 },
  card: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 16, backgroundColor: colors.white },
});
