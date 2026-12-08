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
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { ToastProvider } from '@/components/Toast';
import { DataProvider, useRepositories } from '@/data/DataProvider';
import { isConnectSkipped } from '@/lib/connectFlow';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

const sheetOptions = {
  presentation: 'transparentModal',
  animation: 'slide_from_bottom',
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

  // 로그인했는데 아직 혼자면 커플 연결 화면부터 보여 준다 (내 생일 → 처음 만난 날 → 내 초대 코드)
  useEffect(() => {
    if (status !== 'signedIn') return;
    let alive = true;
    Promise.all([repos.couple.getCouple(), repos.couple.getMyBirthday()])
      .then(([couple, birthday]) => {
        if (!alive || couple.members.length >= 2 || isConnectSkipped()) return;
        // 전에 하다 만 단계부터 이어서 보여 준다
        if (!birthday) router.replace('/connect/birthday');
        else router.replace(couple.startDate ? '/connect/invite' : '/connect/start-date');
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [status, repos]);

  // 저장된 세션을 읽는 동안에는 아무 화면도 그리지 않는다 (로그인 화면이 깜빡이지 않게)
  if (status === 'loading') return null;
  const needsLogin = status === 'signedOut';

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.white } }}>
      <Stack.Protected guard={needsLogin}>
        <Stack.Screen name="login" />
      </Stack.Protected>
      <Stack.Protected guard={!needsLogin}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="compose" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="record/[date]" />
        <Stack.Screen name="diary-book" />
        {/* 바텀시트: 아래 화면이 어둡게 비쳐 보이도록 투명 모달로 띄운다 */}
        <Stack.Screen name="wish-goal" options={sheetOptions} />
        <Stack.Screen name="schedule-add" options={sheetOptions} />
        <Stack.Screen name="photo-caption" options={sheetOptions} />
        <Stack.Screen name="connect/birthday" />
        <Stack.Screen name="connect/start-date" />
        <Stack.Screen name="connect/invite" />
        <Stack.Screen name="connect/code" />
        <Stack.Screen name="connect/request" />
        <Stack.Screen name="connect/waiting" />
        <Stack.Screen name="connect/done" options={{ gestureEnabled: false }} />
      </Stack.Protected>
    </Stack>
  );
}
