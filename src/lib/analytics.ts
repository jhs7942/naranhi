import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

/**
 * 구글 애널리틱스(GA4) 최소 이벤트 기록.
 * 네이티브 모듈 없이 GA4 Measurement Protocol(HTTP)로 보낸다. 그래서 앱을 새로 빌드하지 않아도 되고 웹에서도 같다.
 *
 * 보내는 이벤트는 셋뿐이다:
 * - sign_up        : 처음 가입했을 때 (method: kakao / google / naver / apple)
 * - invite_accept  : 초대를 수락해 둘이 연결됐을 때
 * - diary_create   : 새 일기를 남겼을 때 (photo_count, has_text)
 *
 * 개인정보: 이름·이메일·글 내용·계정 id는 보내지 않는다.
 * 기기마다 무작위로 만든 식별값(client_id) 하나만 쓴다.
 *
 * 설정: EAS 환경 변수(또는 .env.local)에 아래 둘이 있어야 보낸다. 없으면 아무것도 하지 않는다.
 * - EXPO_PUBLIC_GA_MEASUREMENT_ID : GA4 웹 데이터 스트림의 측정 ID (G-XXXXXXX)
 * - EXPO_PUBLIC_GA_API_SECRET     : 그 스트림의 Measurement Protocol API 비밀번호
 */
const MEASUREMENT_ID = process.env.EXPO_PUBLIC_GA_MEASUREMENT_ID;
const API_SECRET = process.env.EXPO_PUBLIC_GA_API_SECRET;

/** 기기 식별값을 저장하는 키 */
const KEY_CLIENT_ID = 'naranhi.ga.clientId';

export type AnalyticsEvent =
  | { name: 'sign_up'; params: { method: string } }
  | { name: 'invite_accept'; params?: undefined }
  | { name: 'diary_create'; params: { photo_count: number; has_text: boolean } };

let clientId: Promise<string> | undefined;

/** 이 기기의 무작위 식별값. 처음 한 번 만들어 저장한다 */
function getClientId(): Promise<string> {
  clientId ??= (async () => {
    const saved = await AsyncStorage.getItem(KEY_CLIENT_ID).catch(() => null);
    if (saved) return saved;
    const created = Crypto.randomUUID();
    await AsyncStorage.setItem(KEY_CLIENT_ID, created).catch(() => undefined);
    return created;
  })();
  return clientId;
}

/**
 * 이벤트 하나를 보낸다. 기다리지 않아도 되고, 실패해도 앱 동작에는 영향이 없다.
 * 개발 중에는 GA의 DebugView에서만 보이도록 debug_mode를 붙인다
 */
export function track(event: AnalyticsEvent) {
  if (!MEASUREMENT_ID || !API_SECRET) return;
  (async () => {
    const params: Record<string, unknown> = {
      ...(event.params ?? {}),
      platform: Platform.OS,
      // GA가 '참여'로 세려면 필요한 값
      engagement_time_msec: 1,
      ...(__DEV__ ? { debug_mode: 1 } : null),
    };
    // 불리언은 GA 보고서에서 다루기 쉽게 숫자로 바꾼다
    for (const [key, value] of Object.entries(params)) if (typeof value === 'boolean') params[key] = value ? 1 : 0;
    await fetch(
      `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(MEASUREMENT_ID)}&api_secret=${encodeURIComponent(API_SECRET)}`,
      { method: 'POST', body: JSON.stringify({ client_id: await getClientId(), events: [{ name: event.name, params }] }) },
    );
  })().catch(() => undefined);
}

/** 가입 이벤트를 계정마다 한 번만 보내기 위한 기록 키 */
const signUpKey = (userId: string) => `naranhi.ga.signUp.${userId}`;

/**
 * 막 만들어진 계정이면 sign_up을 한 번 보낸다.
 * Supabase에는 '가입' 신호가 따로 없어서, 계정이 만들어진 지 10분 안에 처음 로그인한 경우를 첫 가입으로 본다.
 * 같은 계정은 이 기기에서 다시 보내지 않는다
 */
export async function trackSignUpOnce(user: { id: string; created_at?: string; is_anonymous?: boolean; app_metadata?: { provider?: string } }) {
  if (user.is_anonymous || !user.created_at) return;
  if (Date.now() - new Date(user.created_at).getTime() > 10 * 60_000) return;
  const key = signUpKey(user.id);
  if (await AsyncStorage.getItem(key).catch(() => '1')) return;
  await AsyncStorage.setItem(key, '1').catch(() => undefined);
  // 네이버는 Supabase에서 custom:naver로 기록된다
  const provider = user.app_metadata?.provider ?? 'unknown';
  track({ name: 'sign_up', params: { method: provider.replace(/^custom:/, '') } });
}
