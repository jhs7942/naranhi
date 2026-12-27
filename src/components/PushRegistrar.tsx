import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { useRepositories } from '@/data/DataProvider';
import { onDeviceToken, syncPushDevice } from '@/lib/push';

/** 등록하지 못했거나 알림을 방금 허용했을 때 다시 해 보는 간격. 이미 등록했으면 서버에 묻지 않는다 */
const RETRY_MS = 30_000;

/** 로그인한 동안 이 폰을 서버 푸시를 받을 폰으로 등록해 둔다. 화면에는 아무것도 그리지 않는다. 웹에서는 쓰지 않는다 */
export function PushRegistrar() {
  const repos = useRepositories();
  const { userId } = useAuth();

  useEffect(() => {
    let alive = true;
    const register = async () => {
      if (AppState.currentState !== 'active') return;
      const notify = await repos.settings.getNotify();
      if (alive) await syncPushDevice(userId, notify);
    };
    const run = () => void register().catch(() => undefined);
    run();
    const timer = setInterval(run, RETRY_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    // 드물게 폰의 푸시 토큰이 바뀐다
    const tokenSubscription = Notifications.addPushTokenListener(onDeviceToken);
    return () => {
      alive = false;
      clearInterval(timer);
      subscription.remove();
      tokenSubscription.remove();
    };
  }, [repos, userId]);

  return null;
}
