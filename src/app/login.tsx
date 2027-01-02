import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { PaperCard, PaperTexture, Screen, Tape } from '@/components/paper';
import { useToast } from '@/components/Toast';
import { Icon } from '@/components/ui';
import { colors, text } from '@/theme/tokens';

// 웹에서 로그인 창(팝업)이 이 화면으로 돌아오면, 결과를 원래 창에 넘기고 팝업을 닫는다
WebBrowser.maybeCompleteAuthSession();

const KAKAO_YELLOW = '#fee500';
const NAVER_GREEN = '#03c75a';

/** 앞장 사진 위의 제목과 그 아래 한 줄 소개. 뒤에 다음 사진이 비친다 */
const SLIDES = [
  { title: '그날을 다시\n꺼내 보는 곳', body: '함께한 하루가 속지 한 장으로 남아요.', image: require('@/assets/onboarding/1.jpg') },
  { title: '서로의 일기를\n읽는 곳', body: '말 못한 한마디를 일기로 전해 보세요.', image: require('@/assets/onboarding/2.jpg') },
  { title: '추억을 모아\n걸어 두는 곳', body: '필름, 폴라로이드, 네컷으로 모아봐요.', image: require('@/assets/onboarding/3.jpg') },
  { title: '다음 약속을\n기다리는 곳', body: '우리의 약속을 사진과 함께 담아봐요.', image: require('@/assets/onboarding/4.jpg') },
  { title: '언제나 서로를\n느끼는 곳', body: '소중한 추억을 언제든 꺼내볼 수 있어요.', image: require('@/assets/onboarding/5.jpg') },
];

/** 온보딩 1~5. 소개를 옆으로 넘겨 보고, 로그인 버튼은 아래에 늘 있다 */
export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // 낮은 화면에서는 폴라로이드를 줄여 로그인 버튼과 함께 보이게 한다
  const printWidth = Math.min(width * 0.7, (height - 250) * 0.46, 340);
  const toast = useToast();
  const { status, signInAsGuest, signInWithKakao, signInWithGoogle, signInWithNaver, signInWithApple } = useAuth();
  // 애플 로그인은 아이폰에서만 보인다 (안드로이드·웹은 애플 기본 로그인 창이 없다)
  const [appleReady, setAppleReady] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    AppleAuthentication.isAvailableAsync().then(setAppleReady).catch(() => undefined);
  }, []);
  const [page, setPage] = useState(0);
  /** 로그인 창이 열려 있는 서비스 이름 */
  const [busy, setBusy] = useState<string | undefined>(undefined);

  /**
   * 카카오·구글·네이버 로그인. 로그인되면 앱 첫 화면 결정(루트 레이아웃)이 알아서 다음 화면으로 보낸다
   * @param name 실패 안내에 쓰는 이름 ('카카오', '구글', '네이버')
   */
  const startWith = async (signIn: () => Promise<void>, name: string) => {
    if (status === 'mock') return toast('예시 데이터 모드에서는 로그인하지 않아요');
    setBusy(name);
    try {
      await signIn();
    } catch (e) {
      // 개발 중에는 실패 이유를 함께 보여 준다 (출시한 앱에서는 안내 문구만)
      const reason = __DEV__ && e instanceof Error ? `\n(${e.message})` : '';
      if (__DEV__) console.warn(`${name} 로그인 실패`, e);
      toast(`${name}로 로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.${reason}`);
    } finally {
      setBusy(undefined);
    }
  };

  /** 개발 중에만 쓰는 임시 계정 로그인 */
  const startAsGuest = async () => {
    setBusy('임시 계정');
    try {
      await signInAsGuest();
      if (status === 'mock') router.replace('/');
    } catch {
      toast('로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    } finally {
      setBusy(undefined);
    }
  };

  return (
    <Screen edges={['top']} style={{ paddingBottom: insets.bottom + 16 }}>
      <View style={styles.top}>
        <Text style={text('bold', 16, 23)}>나란히</Text>
        <Text style={text('numeral', 21, 28)}>
          0{page + 1}
          <Text style={text('numeral', 13, 28, colors.gray)}> / 0{SLIDES.length}</Text>
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.intro} showsVerticalScrollIndicator={false}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(e) => setPage(Math.min(SLIDES.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width))))}
          style={{ flexGrow: 0 }}>
          {SLIDES.map((slide, i) => (
            <View key={slide.title} style={[styles.slide, { width }]}>
              <View style={{ width: printWidth }}>
                <View style={[styles.print, styles.printBack, { width: printWidth * 0.86 }]}>
                  <Image source={SLIDES[(i + 1) % SLIDES.length].image} style={{ width: '100%', aspectRatio: 0.86 }} contentFit="cover" />
                </View>
                <View style={[styles.print, { transform: [{ rotate: '-3deg' }] }]}>
                  <PaperTexture />
                  <Image source={slide.image} style={{ width: '100%', aspectRatio: 0.86 }} contentFit="cover" />
                  <Tape />
                </View>
                <PaperCard tilt={2} style={styles.title}>
                  <Tape tilt={3} style={{ left: '78%', top: -8 }} />
                  <Text style={text('batangBold', 21, 32, colors.ink, { letterSpacing: -0.4 })}>{slide.title}</Text>
                </PaperCard>
              </View>
              <Text style={text('regular', 14, 22, colors.text2, { alignSelf: 'stretch', paddingTop: 28 })}>{slide.body}</Text>
            </View>
          ))}
        </ScrollView>
        <View accessibilityLabel={`${SLIDES.length}쪽 중 ${page + 1}쪽`} style={styles.dots}>
          {SLIDES.map((slide, i) => (
            <View key={slide.title} style={[styles.dot, i === page && styles.dotActive]} />
          ))}
        </View>
      </ScrollView>

      <View style={styles.start}>
        <View style={styles.line} />
        <Text accessibilityLiveRegion="polite" style={text('regular', 12, 18, colors.text2)}>{busy && busy !== '임시 계정' ? `${busy} 창에서 계속해 주세요` : '간편하게 시작하기'}</Text>
        <View style={styles.line} />
      </View>
      <View style={styles.sns}>
        <SnsButton label="카카오" background={KAKAO_YELLOW} active={busy === '카카오'} disabled={!!busy} onPress={() => startWith(signInWithKakao, '카카오')}>
          <View style={styles.kakao}>
            <Icon name="kakaoBubble" size={30} style={{ height: 26 }} />
            <Text style={styles.talk}>TALK</Text>
          </View>
        </SnsButton>
        <SnsButton label="네이버" background={NAVER_GREEN} active={busy === '네이버'} disabled={!!busy} onPress={() => startWith(signInWithNaver, '네이버')}>
          <Icon name="naver" size={20} />
        </SnsButton>
        <SnsButton label="Google" background={colors.white} active={busy === '구글'} disabled={!!busy} onPress={() => startWith(signInWithGoogle, '구글')}>
          <Icon name="google" size={25} />
        </SnsButton>
        {appleReady ? (
          <SnsButton label="Apple" background="#000000" active={busy === '애플'} disabled={!!busy} onPress={() => startWith(signInWithApple, '애플')}>
            {/* 애플 로고 글자(U+F8FF)는 애플 기기에서만 그려진다. 이 버튼도 아이폰에서만 보인다 */}
            <Text style={styles.appleLogo}>{'\uF8FF'}</Text>
          </SnsButton>
        ) : null}
      </View>
      {__DEV__ ? (
        // 출시한 앱에는 보이지 않는다
        <Pressable accessibilityRole="button" disabled={!!busy} onPress={startAsGuest} hitSlop={8} style={styles.guest}>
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
    </Screen>
  );
}

function SnsButton({ label, background, active, disabled, onPress, children }: { label: string; background: string; active?: boolean; disabled?: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    // disabled: 로그인 창이 열려 있는 동안 두 번 누르지 않게 한다
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}로 시작하기`} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.ring, active && { borderColor: colors.text }, disabled && !active && { opacity: 0.35 }]}>
      <View style={[styles.round, { backgroundColor: background }]}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24 },
  // 화면이 작으면 소개 부분만 위아래로 움직인다
  intro: { flexGrow: 1, justifyContent: 'center', paddingVertical: 16 },
  slide: { alignItems: 'center', paddingHorizontal: 28, paddingTop: 18 },
  print: { padding: 12, paddingBottom: 59, backgroundColor: colors.paper, boxShadow: '7px 14px 33px rgba(0,0,0,0.36)' },
  printBack: { position: 'absolute', right: -26, top: 26, transform: [{ rotate: '5deg' }], opacity: 0.75 },
  title: { alignSelf: 'flex-end', marginTop: -76, marginRight: -34, paddingVertical: 14, paddingHorizontal: 24 },
  dots: { flexDirection: 'row', gap: 4, paddingTop: 16, paddingHorizontal: 28 },
  dot: { width: 14, height: 3, borderRadius: 1.5, backgroundColor: colors.track },
  dotActive: { width: 26, backgroundColor: colors.orange },
  start: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  line: { width: 36, height: 1, backgroundColor: colors.track },
  sns: { alignSelf: 'center', flexDirection: 'row', gap: 8, marginTop: 14, padding: 10, borderRadius: 44, borderWidth: 1, borderColor: colors.note.barBorder, backgroundColor: colors.note.bar },
  ring: { padding: 3, borderRadius: 34, borderWidth: 2, borderColor: 'transparent' },
  round: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  kakao: { width: 30, height: 26 },
  talk: { position: 'absolute', left: 4.7, top: 7, fontFamily: 'NotoSansKR_700Bold', fontSize: 8, lineHeight: 9.4, letterSpacing: 0.2, color: KAKAO_YELLOW },
  guest: { alignSelf: 'center', paddingTop: 12 },
  appleLogo: { fontSize: 26, lineHeight: 30, color: colors.white, marginTop: -3 },
});
