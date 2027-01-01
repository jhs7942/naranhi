import { Cousine_700Bold } from '@expo-google-fonts/cousine';
import { GowunBatang_400Regular, GowunBatang_700Bold } from '@expo-google-fonts/gowun-batang';
import { IBMPlexMono_400Regular, IBMPlexMono_500Medium, IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono';
import { NanumPenScript_400Regular } from '@expo-google-fonts/nanum-pen-script';
import { NotoSansKR_400Regular, NotoSansKR_500Medium, NotoSansKR_700Bold } from '@expo-google-fonts/noto-sans-kr';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { NewsBanner, NotificationOpener } from '@/components/NewsBanner';
import { PushRegistrar } from '@/components/PushRegistrar';
import { ToastProvider } from '@/components/Toast';
import { DataProvider, useRepositories } from '@/data/DataProvider';
import { nextConnectStep } from '@/lib/connectFlow';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

const sheetOptions = {
  presentation: 'transparentModal',
  // 어두운 배경은 페이드로만 나타난다. 흰 시트가 올라오는 움직임은 SheetScreen이 따로 준다
  animation: 'fade',
  contentStyle: { backgroundColor: 'transparent' },
} as const;

export default function RootLayout() {
  const [loaded, error] = useFonts({
    NotoSansKR_400Regular,
    NotoSansKR_500Medium,
    NotoSansKR_700Bold,
    GowunBatang_400Regular,
    GowunBatang_700Bold,
    NanumPenScript_400Regular,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
    IBMPlexMono_600SemiBold,
    Cousine_700Bold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <DataProvider>
          <StatusBar style="dark" />
          <ToastProvider>
            <RootStack />
          </ToastProvider>
        </DataProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function RootStack() {
  const { status } = useAuth();
  const repos = useRepositories();

  // 계정 삭제를 요청했으면 취소할지 먼저 묻고, 아직 혼자면 커플 연결 화면부터 보여 준다
  useEffect(() => {
    if (status !== 'signedIn') return;
    let alive = true;
    const start = async () => {
      // 확인하지 못하면(인터넷 없음 등) 삭제 요청이 없는 것으로 보고 넘어간다
      const deletion = await repos.couple.getAccountDeletion().catch(() => undefined);
      const first = deletion ? '/restore' : await nextConnectStep(repos);
      if (alive && first) router.replace(first);
    };
    start().catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [status, repos]);

  // 저장된 세션을 읽는 동안에는 아무 화면도 그리지 않는다 (로그인 화면이 깜빡이지 않게)
  if (status === 'loading') return null;
  const needsLogin = status === 'signedOut';

  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.white } }}>
        {/* 이용약관·개인정보 처리방침은 로그인 전에도 볼 수 있어야 한다 */}
        <Stack.Screen name="terms" />
        <Stack.Screen name="privacy" />
        <Stack.Protected guard={needsLogin || status === 'mock'}>
          <Stack.Screen name="login" />
        </Stack.Protected>
        <Stack.Protected guard={!needsLogin}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="compose" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="record/[date]" />
          <Stack.Screen name="diary-book" />
          <Stack.Screen name="story/[id]" />
          <Stack.Screen name="photo/[id]" />
          <Stack.Screen name="event/[id]" />
          <Stack.Screen name="wish/[id]" />
          <Stack.Screen name="news" />
          <Stack.Screen name="league/index" />
          <Stack.Screen name="league/rules" />
          <Stack.Screen name="league/result" />
          <Stack.Screen name="restore" options={{ gestureEnabled: false }} />
          <Stack.Screen name="settings/index" />
          <Stack.Screen name="settings/profile" />
          <Stack.Screen name="settings/partner" />
          <Stack.Screen name="settings/notify" />
          <Stack.Screen name="settings/export" />
          <Stack.Screen name="settings/disconnect" />
          <Stack.Screen name="settings/delete" />
          {/* 바텀시트: 아래 화면이 어둡게 비쳐 보이도록 투명 모달로 띄운다 */}
          <Stack.Screen name="wish-goal" options={sheetOptions} />
          <Stack.Screen name="schedule-add" options={sheetOptions} />
          <Stack.Screen name="photo-caption" options={sheetOptions} />
          <Stack.Screen name="connect/nickname" />
          <Stack.Screen name="connect/birthday" />
          <Stack.Screen name="connect/start-date" />
          <Stack.Screen name="connect/invite" />
          <Stack.Screen name="connect/code" />
          <Stack.Screen name="connect/request" />
          <Stack.Screen name="connect/waiting" />
          <Stack.Screen name="connect/done" options={{ gestureEnabled: false }} />
        </Stack.Protected>
      </Stack>
      {needsLogin ? null : <NewsBanner />}
      {needsLogin || Platform.OS === 'web' ? null : <NotificationOpener />}
      {needsLogin || Platform.OS === 'web' ? null : <PushRegistrar />}
    </>
  );
}
