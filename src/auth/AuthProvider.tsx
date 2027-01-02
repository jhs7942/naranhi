import type { OAuthResponse, Session, SignInWithOAuthCredentials, User } from '@supabase/supabase-js';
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

/** 간편 로그인 서비스 */
export type LoginService = 'kakao' | 'naver' | 'google' | 'apple';

/**
 * linked : 연결됐다
 * closed : 사용자가 로그인 창을 닫았다
 * taken  : 그 서비스로 만든 나란히 계정이 따로 있어서 연결할 수 없다
 */
export type LinkResult = 'linked' | 'closed' | 'taken';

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
  /** 이 계정에 연결된 로그인 서비스. 어느 것으로 로그인해도 같은 계정이 열린다 */
  logins: LoginService[];
  /**
   * 지금 계정에 다른 로그인 서비스를 연결한다. 이메일이 같으면 Supabase가 로그인할 때 알아서 묶으므로, 이메일이 다를 때 쓴다.
   * Supabase 대시보드에서 'Allow manual linking'을 켜 두어야 한다
   */
  linkLogin(service: LoginService): Promise<LinkResult>;
  /** 이 기기에서만 로그아웃한다 */
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** 카카오·구글·네이버 로그인 뒤 브라우저가 앱으로 돌아오는 주소. 로그인 화면으로 돌아온다 */
const REDIRECT_PATH = 'login';

/** Supabase 대시보드에 만든 네이버 사용자 지정 로그인의 이름. 대시보드와 똑같아야 한다 */
const NAVER_PROVIDER = 'custom:naver';

/** 브라우저 창으로 로그인하는 서비스의 Supabase 이름. 애플은 아이폰 기본 창을 써서 여기에 없다 */
const WEB_PROVIDERS = { kakao: 'kakao', naver: NAVER_PROVIDER, google: 'google' } as const;
type WebProvider = (typeof WEB_PROVIDERS)[keyof typeof WEB_PROVIDERS];

/** 목업에는 계정이 없어 카카오로 로그인한 것처럼 보여 준다 */
const MOCK_LOGINS: LoginService[] = ['kakao'];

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
      logins: supabase ? loginsOf(session?.user) : MOCK_LOGINS,
      linkLogin,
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

/** 계정에 연결된 로그인 서비스. 네이버는 Supabase에 custom:naver로 기록된다 */
function loginsOf(user: User | undefined): LoginService[] {
  const providers = user?.identities?.map((identity) => identity.provider) ?? [];
  return (['kakao', 'naver', 'google', 'apple'] as const).filter((service) => providers.includes(service === 'naver' ? NAVER_PROVIDER : service));
}

/**
 * 카카오·구글·네이버 공통 로그인 흐름.
 * 로그인이 끝나 앱 주소로 돌아오면 주소에 담긴 토큰으로 세션을 저장한다. 사용자가 창을 닫으면 아무 일도 하지 않는다.
 */
async function signInWithProvider(provider: WebProvider) {
  if (!supabase) return;
  const url = await openProviderWindow(provider, (credentials) => supabase!.auth.signInWithOAuth(credentials));
  if (!url) return;
  const tokens = readTokens(url);
  if (!tokens) throw readError(url);
  const { error } = await supabase.auth.setSession(tokens);
  if (error) throw error;
}

/**
 * Supabase가 준 로그인 주소를 앱 안 브라우저로 열고, 앱으로 돌아온 주소를 돌려준다. 사용자가 창을 닫으면 undefined
 * @param start 로그인 주소를 받아 오는 요청 (새로 로그인하기, 지금 계정에 연결하기)
 */
async function openProviderWindow(provider: WebProvider, start: (credentials: SignInWithOAuthCredentials) => Promise<OAuthResponse>): Promise<string | undefined> {
  const redirectTo = Linking.createURL(REDIRECT_PATH);
  const { data, error } = await start({
    provider,
    // 구글은 계정을 고르는 화면을 늘 보여 준다. 여러 계정을 쓰는 사람이 다른 계정으로 바꿀 수 있게
    options: { redirectTo, skipBrowserRedirect: true, queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined },
  });
  if (error) throw error;
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  return result.type === 'success' ? result.url : undefined;
}

/** 지금 로그인한 계정에 다른 서비스를 연결한다. 로그인한 사람은 바뀌지 않는다 */
async function linkLogin(service: LoginService): Promise<LinkResult> {
  const client = supabase;
  if (!client) return 'closed';
  let taken = false;
  try {
    if (service === 'apple') {
      const apple = await askApple();
      if (!apple) return 'closed';
      const { error } = await client.auth.linkIdentity({ provider: 'apple', token: apple.token, nonce: apple.nonce });
      if (error) throw error;
    } else {
      const url = await openProviderWindow(WEB_PROVIDERS[service], (credentials) => client.auth.linkIdentity(credentials));
      if (!url) return 'closed';
      if (!readTokens(url)) throw readError(url);
    }
  } catch (e) {
    if ((e as { code?: string }).code !== 'identity_already_exists') throw e;
    taken = true;
  }
  // 돌아온 토큰 대신 지금 세션을 새로 받는다. 연결된 서비스 목록이 세션에 담겨 온다
  const { data, error } = await client.auth.refreshSession();
  if (error) throw error;
  // 이미 내 계정에 연결돼 있던 서비스도 같은 오류로 온다. 목록에 있으면 연결된 것이다
  return taken && !loginsOf(data.user ?? undefined).includes(service) ? 'taken' : 'linked';
}

/**
 * 아이폰 기본 '애플로 로그인' 창을 띄우고 신원 토큰을 받는다. 사용자가 창을 닫으면 undefined.
 * 다른 앱이 토큰을 가로채 재사용하지 못하게 일회용 값(nonce)을 쓴다:
 * 애플에는 그 값의 SHA-256 해시를 보내고, Supabase에는 원래 값을 보내 서로 맞는지 확인하게 한다.
 */
async function askApple() {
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
  return { token: credential.identityToken, nonce: rawNonce, name: credential.fullName };
}

/** 애플 계정으로 로그인한다. 이름은 애플이 처음 로그인할 때 한 번만 주므로, 받으면 계정 정보에 저장해 둔다 */
async function signInWithAppleNative() {
  if (!supabase) return;
  const apple = await askApple();
  if (!apple) return;
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: apple.token, nonce: apple.nonce });
  if (error) throw error;
  const { name } = apple;
  if (name?.givenName || name?.familyName) {
    // 한국식 이름 순서(성 이름)로 붙인다. 실패해도 로그인은 이미 됐으니 넘어간다
    const fullName = [name.familyName, name.givenName].filter(Boolean).join(' ');
    await supabase.auth.updateUser({ data: { full_name: fullName, given_name: name.givenName, family_name: name.familyName } }).catch(() => undefined);
  }
}

/** 로그인에 실패하면 Supabase가 돌아오는 주소의 ? 또는 # 뒤에 이유를 붙여 준다. 원인을 알 수 있게 오류로 만든다 */
function readError(url: string): Error & { code?: string } {
  for (const part of [url.split('#')[1], url.split('?')[1]?.split('#')[0]]) {
    if (!part) continue;
    const params = new URLSearchParams(part);
    const reason = params.get('error_description') ?? params.get('error');
    if (reason) return Object.assign(new Error(reason), { code: params.get('error_code') ?? undefined });
  }
  return new Error('로그인 정보를 받지 못했어요');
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
