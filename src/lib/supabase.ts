import 'expo-sqlite/localStorage/install';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** 신호가 나쁠 때 요청이 끝없이 기다리지 않게 하는 한도. 넘으면 실패로 보고 다시 시도하게 한다 */
const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Supabase 클라이언트. 환경 변수(.env.local)가 없으면 null이고, 앱은 목업 데이터로 동작한다.
 * 설정은 Expo 가이드(Using Supabase)를 따른다. 세션은 expo-sqlite의 localStorage에 보관한다.
 */
export const supabase: SupabaseClient | null =
  url && publishableKey
    ? createClient(url, publishableKey, {
        db: { timeout: REQUEST_TIMEOUT_MS },
        auth: { storage: localStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
      })
    : null;

if (supabase) {
  const client = supabase;
  // 앱이 앞에 있을 때만 토큰을 자동 갱신한다
  AppState.addEventListener('change', (state) => {
    if (state === 'active') client.auth.startAutoRefresh();
    else client.auth.stopAutoRefresh();
  });
}
