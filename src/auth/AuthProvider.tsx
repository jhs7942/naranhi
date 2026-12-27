import type { Session } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { trackSignUpOnce } from '@/lib/analytics';
import { leavePushDevice } from '@/lib/push';
import { cancelReminders } from '@/lib/reminders';
import { supabase } from '@/lib/supabase';

/**
 * mock      : Supabase 설정이 없다. 로그인 없이 목업 데이터로 동작한다.
 * loading   : 저장된 세션을 읽는 중
 * signedOut : 로그인 화면을 보여 준다
 * signedIn  : 카카오·구글·네이버 계정 또는 로그인 없이 시작한 임시 계정
 */
export type AuthStatus = 'mock' | 'loading' | 'signedOut' | 'signedIn';

interface AuthValue {
  status: AuthStatus;
  userId: string | undefined;
  /** 로그인 없이 시작한 임시 계정인지. 나중에 카카오 계정을 연결할 수 있다 */
  isGuest: boolean;
  signInWithKakao(): Promise<void>;
  /** 구글 계정으로 로그인한다. Supabase 대시보드에서 Google 로그인을 켜 두어야 한다 */
  signInWithGoogle(): Promise<void>;
  /**
   * 네이버 계정으로 로그인한다. Supabase에 기본 네이버 로그인이 없어서
   * 대시보드의 사용자 지정 로그인(custom:naver)과 naver-userinfo 함수를 함께 쓴다
   */
  signInWithNaver(): Promise<void>;
  /**
   * 애플 계정으로 로그인한다 (아이폰 전용). 앱스토어 심사 규칙상 다른 소셜 로그인이 있으면 함께 있어야 한다.
   * 아이폰 기본 로그인 창을 쓰고, 받은 신원 토큰을 Supabase에 넘긴다. 사용자가 창을 닫으면 아무 일도 하지 않는다
   */
  signInWithApple(): Promise<void>;
  /** 카카오 로그인 없이 시작한다. 서버에 임시 계정이 만들어져 동기화는 그대로 된다 */
  signInAsGuest(): Promise<void>;
  /** 이 기기에서만 로그아웃한다 */
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** 카카오·구글·네이버 로그인 뒤 브라우저가 앱으로 돌아오는 주소. 로그인 화면으로 돌아온다 */
const REDIRECT_PATH = 'login';

/** Supabase 대시보드에 만든 네이버 사용자 지정 로그인의 이름. 대시보드와 똑같아야 한다 */
const NAVER_PROVIDER = 'custom:naver';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      // 막 가입한 계정이면 애널리틱스에 가입을 한 번 기록한다
      if (event === 'SIGNED_IN' && next) trackSignUpOnce(next.user).catch(() => undefined);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const signInWithKakao = useCallback(() => signInWithProvider('kakao'), []);
  const signInWithGoogle = useCallback(() => signInWithProvider('google'), []);
  const signInWithNaver = useCallback(() => signInWithProvider(NAVER_PROVIDER), []);
  const signInWithApple = useCallback(() => signInWithAppleNative(), []);

  const signInAsGuest = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signInAnonymously();
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    const client = supabase;
    if (client) {
      await leavePushDevice(async () => {
        const { error } = await client.auth.signOut({ scope: 'local' });
        if (error) throw error;
      });
    }
    // 로그아웃한 사람의 일정 알림이 울리지 않게 한다
    await cancelReminders().catch(() => undefined);
  }, []);

  const value = useMemo<AuthValue>(() => {
    const status: AuthStatus = !supabase ? 'mock' : session === undefined ? 'loading' : session ? 'signedIn' : 'signedOut';
    return {
      status,
      userId: session?.user.id,
      isGuest: session?.user.is_anonymous ?? false,
      signInWithKakao,
      signInWithGoogle,
      signInWithNaver,
      signInWithApple,
      signInAsGuest,
      signOut,
    };
  }, [session, signInWithKakao, signInWithGoogle, signInWithNaver, signInWithApple, signInAsGuest, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

/**
 * 카카오·구글·네이버 공통 로그인 흐름.
 * Supabase가 준 로그인 주소를 앱 안 브라우저로 열고, 로그인이 끝나 앱 주소로 돌아오면
 * 주소에 담긴 토큰으로 세션을 저장한다. 사용자가 창을 닫으면 아무 일도 하지 않는다.
 */
async function signInWithProvider(provider: 'kakao' | 'google' | typeof NAVER_PROVIDER) {
  if (!supabase) return;
  const redirectTo = Linking.createURL(REDIRECT_PATH);
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    // 구글은 계정을 고르는 화면을 늘 보여 준다. 여러 계정을 쓰는 사람이 다른 계정으로 바꿀 수 있게
    options: { redirectTo, skipBrowserRedirect: true, queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined },
  });
  if (error) throw error;
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return; // 사용자가 닫음
  const tokens = readTokens(result.url);
  // 로그인에 실패하면 Supabase가 돌아오는 주소에 error_description을 붙여 준다. 원인을 알 수 있게 그대로 넘긴다
  if (!tokens) throw new Error(readError(result.url) ?? '로그인 정보를 받지 못했어요');
  const { error: sessionError } = await supabase.auth.setSession(tokens);
  if (sessionError) throw sessionError;
}

/**
 * 아이폰 기본 '애플로 로그인' 창을 띄우고, 받은 신원 토큰으로 Supabase에 로그인한다.
 * 다른 앱이 토큰을 가로채 재사용하지 못하게 일회용 값(nonce)을 쓴다:
 * 애플에는 그 값의 SHA-256 해시를 보내고, Supabase에는 원래 값을 보내 서로 맞는지 확인하게 한다.
 * 이름은 애플이 처음 로그인할 때 한 번만 주므로, 받으면 계정 정보에 저장해 둔다.
 */
async function signInWithAppleNative() {
  if (!supabase) return;
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
  } catch (e) {
    // 사용자가 창을 닫은 경우
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return;
    throw e;
  }
  if (!credential.identityToken) throw new Error('애플 로그인 정보를 받지 못했어요');
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken, nonce: rawNonce });
  if (error) throw error;
  const name = credential.fullName;
  if (name?.givenName || name?.familyName) {
    // 한국식 이름 순서(성 이름)로 붙인다. 실패해도 로그인은 이미 됐으니 넘어간다
    const fullName = [name.familyName, name.givenName].filter(Boolean).join(' ');
    await supabase.auth.updateUser({ data: { full_name: fullName, given_name: name.givenName, family_name: name.familyName } }).catch(() => undefined);
  }
}

/** 돌아온 주소의 ? 또는 # 뒤에서 실패 이유를 꺼낸다. 없으면 undefined */
function readError(url: string): string | undefined {
  for (const part of [url.split('#')[1], url.split('?')[1]?.split('#')[0]]) {
    if (!part) continue;
    const params = new URLSearchParams(part);
    const reason = params.get('error_description') ?? params.get('error');
    if (reason) return reason;
  }
  return undefined;
}

/** 돌아온 주소의 # 뒤에서 토큰을 꺼낸다 */
function readTokens(url: string): { access_token: string; refresh_token: string } | undefined {
  const fragment = url.split('#')[1];
  if (!fragment) return undefined;
  const params = new URLSearchParams(fragment);
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  return access_token && refresh_token ? { access_token, refresh_token } : undefined;
}
