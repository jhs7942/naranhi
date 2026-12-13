import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ConnectLayout, PrimaryButton, useNow } from '@/components/connect/ConnectLayout';
import { useToast } from '@/components/Toast';
import { Icon } from '@/components/ui';
import { useRepositories } from '@/data/DataProvider';
import type { Invite } from '@/data/types';
import { backOr, remaining, resetTo, SHARE_NOTICE, shareInvite, skipConnect } from '@/lib/connectFlow';
import { colors, text } from '@/theme/tokens';

/** 커플 연결 3 · 내 초대 코드 */
export default function InviteScreen() {
  const repos = useRepositories();
  const toast = useToast();
  const now = useNow();
  const [invite, setInvite] = useState<Invite | undefined>(undefined);
  const [failed, setFailed] = useState(false);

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

  const send = async () => {
    if (!invite) return;
    const result = await shareInvite(invite.code);
    const notice = SHARE_NOTICE[result];
    if (notice) toast(notice);
    // 보내지 않고 공유 창을 닫았으면 이 화면에 남는다
    if (result === 'sent' || result === 'copied') router.push('/connect/waiting');
  };
  const copy = async () => {
    if (!invite) return;
    const ok = await Clipboard.setStringAsync(invite.code).catch(() => false);
    toast(ok ? '코드를 복사했어요' : '복사하지 못했어요');
  };
  const later = () => {
    skipConnect(repos);
    resetTo('/');
  };

  const chars = (invite?.code ?? '').replace('-', '');
  return (
    <ConnectLayout
      header="둘의 일기장"
      title={'이 일기장을\n같이 쓸 사람에게'}
      onBack={() => backOr('/connect/start-date')}
      footer={
        <>
          <PrimaryButton label="초대 보내기" disabled={!invite} onPress={send} />
          <Pressable accessibilityRole="button" onPress={later} style={styles.later}>
            <Text style={text('regular', 12, 22, colors.gray)}>나중에 연결하기</Text>
          </Pressable>
        </>
      }>
      <View style={styles.card}>
        <Text style={text('regular', 11, 18, colors.gray)}>내 초대 코드</Text>
        <View accessible accessibilityLabel={`내 초대 코드 ${chars}`} style={styles.boxes}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={styles.box}>
              <Text style={text('bold', 23, 30)}>{chars[i] ?? ''}</Text>
            </View>
          ))}
        </View>
        <Text style={text('regular', 10, 18, failed ? colors.warn : colors.gray)}>
          {failed ? '코드를 받지 못했어요' : invite ? `${remaining(invite.expiresAt, now)} 후 만료` : ' '}
        </Text>
        <Pressable accessibilityRole="button" onPress={failed ? () => load() : copy} hitSlop={10} style={styles.copy}>
          <Icon name={failed ? 'refresh' : 'copy'} size={16} tint={colors.gray} />
          <Text style={text('regular', 12, 18, colors.gray)}>{failed ? '다시 시도' : '코드 복사'}</Text>
        </Pressable>
      </View>

      <Pressable accessibilityRole="button" onPress={() => router.push('/connect/code')} style={styles.enter}>
        <Text style={text('regular', 12, 18, colors.gray)}>초대받고 오셨나요?</Text>
        <View style={styles.enterRow}>
          <Text style={text('medium', 12, 24)}>받은 코드 입력하기</Text>
          <Icon name="chevronRight16" size={16} tint={colors.ink} />
        </View>
      </Pressable>
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 48, height: 210, borderRadius: 16, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', gap: 11 },
  boxes: { flexDirection: 'row', gap: 7 },
  box: { width: 42, height: 53, borderRadius: 9, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  copy: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 6 },
  enter: { alignSelf: 'center', alignItems: 'center', paddingTop: 24, paddingHorizontal: 20, gap: 4 },
  enterRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  later: { height: 44, alignItems: 'center', justifyContent: 'center' },
});
