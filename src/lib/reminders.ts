import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Repositories } from '@/data/repositories';
import { today } from './date';
import { remindAt, remindersBetween } from './news';

/** 미리 예약해 두는 기간과 개수. 아이폰은 앱 하나에 64개까지만 예약된다 */
const AHEAD_DAYS = 180;
const MAX_SCHEDULED = 60;
const CHANNEL = 'reminders';
const isNative = Platform.OS !== 'web';

if (isNative) {
  // 앱을 보고 있을 때는 휴대폰 알림 대신 앱 안 알림(NewsBanner)을 보여 준다
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

/** 알림을 허용해 달라고 묻는다. 이미 답했으면 묻지 않고 결과만 돌려준다. 웹은 늘 true */
export async function requestNotifyPermission(): Promise<boolean> {
  if (!isNative) return true;
  // 안드로이드 13부터는 채널이 있어야 허용 창이 뜬다. (AndroidImportance는 실제로 있는데 검사기가 찾지 못한다)
  // eslint-disable-next-line import/namespace
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL, { name: '일정과 기념일', importance: Notifications.AndroidImportance.DEFAULT });
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** 예약이 겹쳐 섞이지 않게 한 번에 하나씩 한다 */
let queue: Promise<void> = Promise.resolve();
/** 마지막으로 예약한 내용. 같으면 다시 예약하지 않는다 */
let scheduled: string | undefined;

function enqueue(job: () => Promise<void>): Promise<void> {
  const run = queue.then(job);
  queue = run.catch(() => undefined);
  return run;
}

/** 일정과 기념일 알림을 지금 내용에 맞춰 다시 예약한다 */
export function syncReminders(repos: Repositories): Promise<void> {
  if (!isNative) return Promise.resolve();
  return enqueue(async () => {
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    const [couple, events, notify] = await Promise.all([repos.couple.getCouple(), repos.schedule.listEvents(), repos.settings.getNotify()]);
    const list = remindersBetween(couple, events, notify, today(), AHEAD_DAYS)
      .map((r) => ({ ...r, triggerAt: remindAt(r.on, r.at) }))
      .filter((r) => r.triggerAt.getTime() > Date.now())
      .sort((a, b) => a.triggerAt.getTime() - b.triggerAt.getTime())
      .slice(0, MAX_SCHEDULED);
    const next = JSON.stringify(list);
    if (next === scheduled) return;
    scheduled = undefined;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const r of list) {
      await Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body, data: { url: r.url } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.triggerAt, channelId: CHANNEL },
      });
    }
    scheduled = next;
  });
}

/** 로그아웃하면 예약한 알림을 모두 지운다 */
export function cancelReminders(): Promise<void> {
  if (!isNative) return Promise.resolve();
  return enqueue(async () => {
    scheduled = undefined;
    await Notifications.cancelAllScheduledNotificationsAsync();
  });
}
