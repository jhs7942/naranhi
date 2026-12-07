import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { Icon } from '@/components/ui';
import { colors, text } from '@/theme/tokens';

const KAKAO_YELLOW = '#fee500';
const NAVER_GREEN = '#03c75a';
const GOOGLE_BORDER = '#747775';

/** 가입 · 온보딩 (14:2) */
export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { signInWithKakao, signInAsGuest } = useAuth();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | undefined>(undefined);

  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setNotice(undefined);
    try {
      await action();
    } catch {
      setNotice('로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };
  const notReady = () => setNotice('아직 준비 중이에요. 카카오로 계속해 주세요.');

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.block} />

      <View style={[styles.block, styles.brand]}>
        <Text style={text('batangBold', 56, 56, colors.ink, { letterSpacing: -1.12, textAlign: 'center' })}>나란히</Text>
        <Text style={text('regular', 15.5, 21.7, colors.gray, { textAlign: 'center', marginTop: 14 })}>
          두 사람의 하루가 같은 날짜에 놓이는 곳
        </Text>
      </View>

      <View style={styles.actions}>
        <View style={styles.sns}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="카카오로 계속하기"
            disabled={busy}
            onPress={() => run(signInWithKakao)}
            style={[styles.round, { backgroundColor: KAKAO_YELLOW }]}>
            <View style={styles.kakao}>
              <Icon name="kakaoBubble" size={36.27} style={{ height: 31.73 }} />
              <Text style={styles.talk}>TALK</Text>
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="네이버로 계속하기"
            onPress={notReady}
            style={[styles.round, { backgroundColor: NAVER_GREEN }]}>
            <Icon name="naver" size={24.93} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="구글로 계속하기"
            onPress={notReady}
            style={[styles.round, { backgroundColor: colors.white, borderWidth: 1, borderColor: GOOGLE_BORDER }]}>
            <Icon name="google" size={30} />
          </Pressable>
        </View>

        {/* 피그마의 빈 문단 자리(14:34). 카카오 로그인 없이 넘어가는 길 */}
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => run(signInAsGuest)} hitSlop={12} style={styles.guest}>
          <Text style={text('medium', 13, 19, colors.gray, { textDecorationLine: 'underline' })}>로그인 없이 먼저 써 보기</Text>
        </Pressable>
        {notice ? <Text style={text('regular', 12.5, 18, colors.red, { textAlign: 'center' })}>{notice}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white, paddingHorizontal: 24, justifyContent: 'space-between' },
  block: { height: 281 },
  brand: { paddingTop: 102.6, alignItems: 'center' },
  actions: { height: 160, gap: 10 },
  sns: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 32 },
  round: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  kakao: { width: 36.27, height: 31.73 },
  talk: {
    position: 'absolute',
    left: 5.67,
    top: 8.5,
    fontFamily: 'NotoSansKR_700Bold',
    fontSize: 9.63,
    lineHeight: 11.33,
    letterSpacing: 0.23,
    color: KAKAO_YELLOW,
  },
  guest: { alignSelf: 'center', height: 19, justifyContent: 'center' },
});
