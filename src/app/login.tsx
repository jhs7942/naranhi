import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { useToast } from '@/components/Toast';
import { Icon } from '@/components/ui';
import { colors, text } from '@/theme/tokens';

// 웹에서 로그인 창(팝업)이 이 화면으로 돌아오면, 결과를 원래 창에 넘기고 팝업을 닫는다
WebBrowser.maybeCompleteAuthSession();

const KAKAO_YELLOW = '#fee500';
const NAVER_GREEN = '#03c75a';
const GOOGLE_BORDER = '#747775';

const SLIDES = [
  { title: '그날의 추억을 떠올려봐요', body: '매 순간 함께한 추억을\n느껴보세요', image: require('@/assets/figma/onboarding-1.png') },
  { title: '서로의 일기를 공유해요', body: '말 못한 한마디를\n전해보는건 어떨까요?', image: require('@/assets/figma/onboarding-2.png') },
  { title: '즐거웠던 추억을 모아봐요', body: '필름, 폴라로이드, 인생 네컷으로\n모아봐요', image: require('@/assets/figma/onboarding-3.png') },
  { title: '다음을 기다려봐요', body: '우리의 약속을\n사진과 함께 담아봐요', image: require('@/assets/figma/onboarding-4.png') },
  { title: '언제나 서로를 느껴요', body: '소중한 추억을\n홈 화면에 꺼내둘 수 있어요.', image: require('@/assets/figma/onboarding-5.png') },
];

/** 온보딩 1~5. 소개를 옆으로 넘겨 보고, 로그인 버튼은 아래에 늘 있다 */
export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const { status, signInAsGuest, signInWithKakao, signInWithGoogle, signInWithNaver, signInWithApple } = useAuth();
  // 애플 로그인은 아이폰에서만 보인다 (안드로이드·웹은 애플 기본 로그인 창이 없다)
  const [appleReady, setAppleReady] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    AppleAuthentication.isAvailableAsync().then(setAppleReady).catch(() => undefined);
  }, []);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);

  /**
   * 카카오·구글·네이버 로그인. 로그인되면 앱 첫 화면 결정(루트 레이아웃)이 알아서 다음 화면으로 보낸다
   * @param name 실패 안내에 쓰는 이름 ('카카오', '구글', '네이버')
   */
  const startWith = async (signIn: () => Promise<void>, name: string) => {
    if (status === 'mock') return toast('예시 데이터 모드에서는 로그인하지 않아요');
    setBusy(true);
    try {
      await signIn();
    } catch (e) {
      // 개발 중에는 실패 이유를 함께 보여 준다 (출시한 앱에서는 안내 문구만)
      const reason = __DEV__ && e instanceof Error ? `\n(${e.message})` : '';
      if (__DEV__) console.warn(`${name} 로그인 실패`, e);
      toast(`${name}로 로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.${reason}`);
    } finally {
      setBusy(false);
    }
  };

  /** 개발 중에만 쓰는 임시 계정 로그인 */
  const startAsGuest = async () => {
    setBusy(true);
    try {
      await signInAsGuest();
      if (status === 'mock') router.replace('/');
    } catch {
      toast('로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
      <ScrollView contentContainerStyle={styles.intro} showsVerticalScrollIndicator={false}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(e) => setPage(Math.min(SLIDES.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width))))}
          style={{ flexGrow: 0 }}>
          {SLIDES.map((slide) => (
            <View key={slide.title} style={[styles.slide, { width }]}>
              <View style={styles.slideBody}>
                <Text style={text('bold', 28, 39, colors.ink, { letterSpacing: -0.8 })}>{slide.title}</Text>
                <Text style={text('regular', 14, 22, colors.gray, { paddingTop: 20 })}>{slide.body}</Text>
                <Image source={slide.image} style={styles.preview} contentFit="contain" />
              </View>
            </View>
          ))}
        </ScrollView>
        <View accessibilityLabel={`${SLIDES.length}쪽 중 ${page + 1}쪽`} style={styles.dots}>
          {SLIDES.map((slide, i) => (
            <View key={slide.title} style={[styles.dot, i === page && styles.dotActive]} />
          ))}
        </View>
      </ScrollView>

      <Text style={text('regular', 12, 18, colors.gray, { textAlign: 'center' })}>간편하게 시작하기</Text>
      <View style={styles.sns}>
        <SnsButton label="카카오" background={KAKAO_YELLOW} disabled={busy} onPress={() => startWith(signInWithKakao, '카카오')}>
          <View style={styles.kakao}>
            <Icon name="kakaoBubble" size={30} style={{ height: 26 }} />
            <Text style={styles.talk}>TALK</Text>
          </View>
        </SnsButton>
        <SnsButton label="네이버" background={NAVER_GREEN} disabled={busy} onPress={() => startWith(signInWithNaver, '네이버')}>
          <Icon name="naver" size={20} />
        </SnsButton>
        <SnsButton label="Google" background={colors.white} border disabled={busy} onPress={() => startWith(signInWithGoogle, '구글')}>
          <Icon name="google" size={25} />
        </SnsButton>
        {appleReady ? (
          <SnsButton label="Apple" background={colors.ink} disabled={busy} onPress={() => startWith(signInWithApple, '애플')}>
            {/* 애플 로고 글자(U+F8FF)는 애플 기기에서만 그려진다. 이 버튼도 아이폰에서만 보인다 */}
            <Text style={styles.appleLogo}>{'\uF8FF'}</Text>
          </SnsButton>
        ) : null}
      </View>
      {__DEV__ ? (
        // 출시한 앱에는 보이지 않는다
        <Pressable accessibilityRole="button" disabled={busy} onPress={startAsGuest} hitSlop={8} style={styles.guest}>
          <Text style={text('regular', 11, 16, colors.gray, { textDecorationLine: 'underline' })}>개발용: 로그인 없이 시작</Text>
        </Pressable>
      ) : null}
      <Text style={text('regular', 11, 18, colors.gray, { textAlign: 'center', paddingTop: 12 })}>
        계속하면{' '}
        {/* 누르면 이용약관, 개인정보 처리방침을 연다 */}
        <Text accessibilityRole="link" onPress={() => router.push('/terms')} style={{ textDecorationLine: 'underline' }}>
          이용약관
        </Text>{' '}
        및{' '}
        <Text accessibilityRole="link" onPress={() => router.push('/privacy')} style={{ textDecorationLine: 'underline' }}>
          개인정보 처리방침
        </Text>
        에 동의해요.
      </Text>
    </View>
  );
}

function SnsButton({ label, background, border, disabled, onPress, children }: { label: string; background: string; border?: boolean; disabled?: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    // disabled: 로그인 창이 열려 있는 동안 두 번 누르지 않게 한다
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}로 시작하기`} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={{ alignItems: 'center', gap: 7 }}>
      <View style={[styles.round, { backgroundColor: background }, border && { borderWidth: 1, borderColor: GOOGLE_BORDER }]}>{children}</View>
      <Text style={text('regular', 10, 15, colors.gray)}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  // 화면이 작으면 소개 부분만 위아래로 움직인다
  intro: { flexGrow: 1, justifyContent: 'center', paddingVertical: 16 },
  slide: { paddingHorizontal: 24 },
  // 태블릿이나 웹처럼 넓은 화면에서도 글과 그림이 함께 가운데에 오게 한다
  slideBody: { width: '100%', maxWidth: 420, alignSelf: 'center' },
  preview: { width: '100%', aspectRatio: 342 / 280, marginTop: 33 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 30 },
  dot: { width: 5, height: 5, borderRadius: 4, backgroundColor: colors.grabber },
  dotActive: { width: 18, backgroundColor: colors.ink },
  sns: { flexDirection: 'row', justifyContent: 'center', gap: 28, paddingTop: 14 },
  round: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  kakao: { width: 30, height: 26 },
  talk: { position: 'absolute', left: 4.7, top: 7, fontFamily: 'NotoSansKR_700Bold', fontSize: 8, lineHeight: 9.4, letterSpacing: 0.2, color: KAKAO_YELLOW },
  guest: { alignSelf: 'center', paddingTop: 12 },
  appleLogo: { fontSize: 26, lineHeight: 30, color: colors.white, marginTop: -3 },
});
