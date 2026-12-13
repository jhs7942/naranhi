import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { OutlineButton, PrimaryButton } from '@/components/connect/ConnectLayout';
import { useToast } from '@/components/Toast';
import { useQuery, useRepositories } from '@/data/DataProvider';
import { nextConnectStep } from '@/lib/connectFlow';
import { fmt } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

/** 계정 삭제를 요청한 사람이 한 달 안에 다시 로그인하면 보는 화면 (피그마에 없음) */
export default function RestoreScreen() {
  const repos = useRepositories();
  const toast = useToast();
  const { signOut } = useAuth();
  const { data: deletion } = useQuery((r) => r.couple.getAccountDeletion());
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch {
      toast('하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Text style={text('bold', 28, 39, colors.ink, { letterSpacing: -0.8 })}>{'삭제하기로 한\n계정이에요'}</Text>
        <Text style={text('regular', 14, 23, colors.gray, { paddingTop: 13 })}>
          {deletion ? `${fmt.fullDay(deletion.scheduledFor)}에 내 기록이 모두 지워져요.\n` : ''}지금 취소하면 내 기록이 돌아와요.
        </Text>
      </View>
      <View style={{ gap: 10 }}>
        <PrimaryButton
          label="삭제 취소하고 계속 쓰기"
          disabled={busy}
          onPress={() =>
            run(async () => {
              await repos.couple.cancelAccountDeletion();
              // 취소한 뒤 아직 혼자면 커플 연결로 이어진다
              router.replace((await nextConnectStep(repos).catch(() => undefined)) ?? '/');
            })
          }
        />
        <OutlineButton label="로그아웃" onPress={() => run(signOut)} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.white, paddingHorizontal: 24, paddingBottom: 24 } });
