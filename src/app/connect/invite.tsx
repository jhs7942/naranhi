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
      step={4}
      title={'이 일기장을\n같이 쓸 사람에게'}
      subtitle="코드를 받은 사람이 입력하면 둘의 일기장이 열려요."
      onBack={() => backOr('/connect/start-date')}
      footer={
        <>
          <PrimaryButton label="초대 보내기" disabled={!invite} onPress={send} />
          <Pressable accessibilityRole="button" onPress={later} style={styles.later}>
            <Text style={text('regular', 13, 22, colors.text2)}>나중에 연결하기</Text>
          </Pressable>
        </>
      }>
      <View accessible accessibilityLabel={`내 초대 코드 ${chars}`} style={styles.ticket}>
        <View style={styles.ticketBody}>
          <Text style={text('medium', 12, 17, colors.skyInk)}>내 초대 코드</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={text('monoSemiBold', 42, 56, colors.skyInk)}>
            {chars ? `${chars.slice(0, 2)} ${chars.slice(2)}` : ' '}
          </Text>
          <Text style={text('regular', 12, 17, failed ? '#a32c18' : colors.skyInk)}>{failed ? '코드를 받지 못했어요' : invite ? `${remaining(invite.expiresAt, now)} 남음` : ' '}</Text>
        </View>
        <View style={styles.stub} />
        <View style={[styles.notch, { top: -9 }]} />
        <View style={[styles.notch, { bottom: -9 }]} />
      </View>
      <Pressable accessibilityRole="button" onPress={failed ? () => load() : copy} hitSlop={10} style={styles.copy}>
        <Icon name={failed ? 'refresh' : 'copy'} size={16} tint={colors.text2} />
        <Text style={text('regular', 13, 19, colors.text2)}>{failed ? '다시 시도' : '코드 복사'}</Text>
      </Pressable>

      <Pressable accessibilityRole="button" onPress={() => router.push('/connect/code')} style={styles.enter}>
        <Text style={text('regular', 12.5, 18, colors.gray)}>
          초대받고 오셨나요? <Text style={{ color: colors.text, textDecorationLine: 'underline' }}>받은 코드 입력하기</Text>
        </Text>
      </Pressable>
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  ticket: { flexDirection: 'row', height: 164, marginTop: 52, backgroundColor: colors.sky, borderRadius: 2, transform: [{ rotate: '-1.5deg' }], boxShadow: '4px 12px 26px rgba(0,0,0,0.34)' },
  ticketBody: { flex: 1, justifyContent: 'center', gap: 8, paddingLeft: 22, paddingRight: 12 },
  stub: { width: 36, borderLeftWidth: 1, borderStyle: 'dashed', borderColor: colors.skyLine },
  notch: { position: 'absolute', right: 27, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.ground },
  copy: { alignSelf: 'center', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 18 },
  enter: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: 40 },
  later: { height: 44, alignItems: 'center', justifyContent: 'center' },
});
