import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { NotifySettings } from '@/data/types';
import { supabase } from './supabase';

/**
 * 서버 푸시를 받을 폰을 등록하고 해제한다.
 * 상대가 남긴 소식(새 기록·하트·보고 싶어·연결 해제)은 앱이 꺼져 있어도 서버가 이 폰으로 보낸다.
 * 일정·기념일은 폰이 스스로 울리므로 reminders.ts가 맡는다.
 * 서버 쪽 표와 함수: docs/sql/2026-12-27-push-devices.sql
 */

/** 안드로이드 알림 채널. 서버가 푸시를 보낼 때 같은 이름을 쓴다 */
export const NEWS_CHANNEL = 'news';
/** 서버에 등록한 토큰. 로그아웃할 때 토큰을 다시 받지 않고 지우려고 기억한다 */
const KEY_TOKEN = 'naranhi/push/token';
/** 로그아웃이 인터넷 때문에 멈춰 있지 않게 기다리는 한도 */
const LEAVE_WAIT_MS = 4_000;

/** 마지막으로 등록한 내용. 같으면 다시 등록하지 않는다 */
let registered: string | undefined;
/** 등록과 해제가 섞이지 않게 한 번에 하나씩 한다 */
let queue: Promise<void> = Promise.resolve();
/** 로그아웃한 횟수. 등록 도중 로그아웃하면 그 등록을 그만두는 데 쓴다 */
let leaves = 0;
/** 마지막으로 안 폰의 원래 토큰(FCM·APNs) */
let deviceToken: unknown;

function enqueue(job: () => Promise<void>): Promise<void> {
  const run = queue.then(job);
  queue = run.catch(() => undefined);
  return run;
}

/** 이 폰을 로그인한 사람의 폰으로 등록한다. 알림을 허용하지 않았거나 이미 같은 내용이면 아무 일도 하지 않는다 */
export function syncPushDevice(userId: string | undefined, notify: NotifySettings): Promise<void> {
  const client = supabase;
  if (Platform.OS === 'web' || !client || !userId) return Promise.resolve();
  const { miss, entry, heart } = notify;
  const next = JSON.stringify([userId, miss, entry, heart]);
  const turn = leaves;
  return enqueue(async () => {
    if (next === registered || turn !== leaves) return;
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    // eslint-disable-next-line import/namespace
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(NEWS_CHANNEL, { name: '상대가 남긴 소식', importance: Notifications.AndroidImportance.HIGH });
    const { data: token } = await Notifications.getExpoPushTokenAsync();
    if (turn !== leaves) return;
    // 등록 도중 앱이 꺼져도 로그아웃할 때 지울 수 있게 먼저 적어 둔다
    await AsyncStorage.setItem(KEY_TOKEN, token);
    const { error } = await client.rpc('register_push_device', { p_token: token, p_platform: Platform.OS, p_miss: miss, p_entry: entry, p_heart: heart });
    if (error) throw error;
    if (turn === leaves) registered = next;
  });
}

/**
 * 폰의 토큰이 바뀌면 다음 syncPushDevice 때 새 토큰으로 다시 등록하게 한다.
 * 토큰을 처음 받을 때도 불리므로, 정말 바뀌었을 때만 다시 등록한다.
 */
export function onDeviceToken({ data }: Notifications.DevicePushToken) {
  if (deviceToken !== undefined && deviceToken !== data) registered = undefined;
  deviceToken = data;
}

/**
 * 이 폰의 등록을 지운 뒤 signOut을 한다. 로그아웃한 폰에 전 사용자의 소식이 가지 않게 한다.
 * 지우는 데는 로그인이 필요해서 순서가 중요하고, 그사이 다시 등록되지 않게 한 묶음으로 처리한다.
 */
export function leavePushDevice(signOut: () => Promise<void>): Promise<void> {
  leaves += 1;
  registered = undefined;
  const before = queue;
  const run = (async () => {
    // 하던 등록이 느린 인터넷 때문에 멈춰 있어도 정한 시간까지만 기다린다
    await within(before.then(() => true));
    const token = await AsyncStorage.getItem(KEY_TOKEN).catch(() => null);
    if (token) {
      // 서버에서 지우지 못하면(인터넷 없음 등) 폰이 푸시를 받지 않게라도 한다. 그래도 로그아웃은 막지 않는다
      const removed = await within(removeDevice(token));
      if (!removed) await within(Notifications.unregisterForNotificationsAsync().then(() => true));
    }
    await signOut();
  })();
  queue = run.catch(() => undefined);
  return run;
}

async function removeDevice(token: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.rpc('unregister_push_device', { p_token: token });
  if (error) return false;
  await AsyncStorage.removeItem(KEY_TOKEN);
  return true;
}

/** 정한 시간 안에 끝나지 않거나 실패하면 false */
function within(job: Promise<boolean>): Promise<boolean> {
  return Promise.race([job.catch(() => false), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), LEAVE_WAIT_MS))]);
}
