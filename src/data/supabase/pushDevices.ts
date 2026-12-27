import type { SupabaseClient } from '@supabase/supabase-js';

import type { NotifySettings } from '@/data/types';

/**
 * 푸시를 받을 폰을 서버에 등록하고 지운다. 서버 쪽 표와 함수: docs/sql/2026-12-27-push-devices.sql
 * 로그아웃할 때도 쓰는데 AuthProvider는 DataProvider보다 바깥이라 Repository로 받을 수 없다. 그래서 함수로 둔다.
 * 언제 어떤 순서로 부를지는 lib/push.ts가 정한다.
 */

export async function registerPushDevice(client: SupabaseClient, token: string, platform: string, { miss, entry, heart }: NotifySettings): Promise<void> {
  const { error } = await client.rpc('register_push_device', { p_token: token, p_platform: platform, p_miss: miss, p_entry: entry, p_heart: heart });
  if (error) throw error;
}

export async function unregisterPushDevice(client: SupabaseClient, token: string): Promise<void> {
  const { error } = await client.rpc('unregister_push_device', { p_token: token });
  if (error) throw error;
}
