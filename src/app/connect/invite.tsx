import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { ConnectLayout, TextButton, useNow } from '@/components/connect/ConnectLayout';
import { Icon } from '@/components/ui';
import { useRepositories } from '@/data/DataProvider';
import type { Invite } from '@/data/types';
import { inviteShareText, remaining, skipConnect } from '@/lib/connectFlow';
import { colors, text } from '@/theme/tokens';

/** 커플 연결 · 1 내 초대 코드 (30:2) */
export default function InviteScreen() {
  const repos = useRepositories();
  const now = useNow();
  const [invite, setInvite] = useState<Invite | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(
    (renew = false) => {
      repos.couple
        .getInvite({ renew })
        .then((next) => {
          setInvite(next);
          setFailed(false);
        })
        .catch(() => setFailed(true));
    },
    [repos],
  );
  useEffect(() => load(), [load]);

  // 24시간이 지나면 새 코드를 받는다
  const expired = invite !== undefined && new Date(invite.expiresAt).getTime() <= now;
  useEffect(() => {
    if (expired) load(true);
  }, [expired, load]);

  const share = async () => {
    if (!invite) return;
    try {
      await Share.share({ message: inviteShareText(invite.code) });
    } catch {
      // 공유 창을 열 수 없는 환경(웹 등)에서는 코드를 복사해 둔다
      await Clipboard.setStringAsync(inviteShareText(invite.code)).catch(() => undefined);
    }
    router.push('/connect/waiting');
  };
  const copy = async () => {
    if (!invite) return;
    await Clipboard.setStringAsync(invite.code).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const later = () => {
    skipConnect();
    router.replace('/');
  };

  return (
    <ConnectLayout
      step={3}
      title="상대와 연결하기"
      subtitle={'코드를 보내면 상대가 앱에서 입력해 연결돼요.\n같은 날짜의 기록이 나란히 놓이기 시작해요.'}
      onBack={router.canGoBack() ? () => router.back() : undefined}
      footer={
        <>
          <TextButton label="나중에 연결하고 먼저 써 보기" onPress={later} />
          <Text style={text('regular', 12, 16.8, colors.gray, { textAlign: 'center', paddingTop: 2 })}>혼자 쓴 기록은 연결 후 함께 볼 수 있어요.</Text>
        </>
      }>
      <View style={styles.card}>
        <Text style={text('medium', 12, 16.8, colors.gray)}>내 초대 코드</Text>
        <Text style={text('code', 38, 53.2, colors.ink, { letterSpacing: 4.56, paddingTop: 6 })}>{invite?.code ?? '··-····'}</Text>
        <Text style={text('regular', 12, 16.8, failed ? colors.red : colors.gray, { paddingTop: 4 })}>
          {failed ? '코드를 받지 못했어요' : invite ? `${remaining(invite.expiresAt, now)} 남음` : ' '}
        </Text>
        <View style={styles.actions}>
          {failed ? (
            <Pressable accessibilityRole="button" onPress={() => load()} style={styles.send}>
              <Text style={text('bold', 16, 22.4, colors.white)}>다시 시도</Text>
            </Pressable>
          ) : (
            <>
              <Pressable accessibilityRole="button" disabled={!invite} onPress={share} style={styles.send}>
                <Icon name="shareWhite" size={17} />
                <Text style={text('bold', 16, 22.4, colors.white)}>초대 링크 보내기</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={!invite} onPress={copy} style={styles.copy}>
                {copied ? null : <Icon name="copy" size={16} />}
                <Text style={text('bold', 16, 22.4)}>{copied ? '복사됨' : '복사'}</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>

      <Pressable accessibilityRole="button" onPress={() => router.push('/connect/code')} style={styles.enter}>
        <View style={{ gap: 2 }}>
          <Text style={text('medium', 13, 18.2, colors.gray)}>상대에게 코드를 받았나요?</Text>
          <Text style={text('bold', 15, 21)}>받은 코드 입력하기</Text>
        </View>
        <Icon name="chevronRight18" size={18} />
      </Pressable>
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 26, backgroundColor: colors.surface, borderRadius: 20, paddingTop: 20, paddingBottom: 18, paddingHorizontal: 18, alignItems: 'center' },
  actions: { flexDirection: 'row', gap: 8, paddingTop: 18, alignSelf: 'stretch' },
  send: { flex: 1, height: 50, borderRadius: 14, backgroundColor: colors.ink, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  copy: { width: 96, height: 50, borderRadius: 14, backgroundColor: colors.white, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  enter: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingLeft: 18,
    paddingRight: 16,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
