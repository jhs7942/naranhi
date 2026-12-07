import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { BigAvatar, ConnectLayout, SoftButton, TextButton, useNow } from '@/components/connect/ConnectLayout';
import { useRepositories } from '@/data/DataProvider';
import type { Couple, Invite } from '@/data/types';
import { inviteShareText, remaining, skipConnect } from '@/lib/connectFlow';
import { colors, text } from '@/theme/tokens';

/** 상대가 코드를 넣었는지 확인하는 간격 */
const POLL_MS = 5_000;

/** 커플 연결 · 4 연결 대기 (33:2) */
export default function WaitingScreen() {
  const repos = useRepositories();
  const now = useNow();
  const [couple, setCouple] = useState<Couple | undefined>(undefined);
  const [invite, setInvite] = useState<Invite | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    const check = () =>
      repos.couple
        .getCouple()
        .then((next) => {
          if (!alive) return;
          if (next.members.length >= 2) router.replace('/connect/done');
          else setCouple(next);
        })
        .catch(() => undefined);
    check();
    repos.couple
      .getInvite()
      .then((next) => {
        if (alive) setInvite(next);
      })
      .catch(() => undefined);
    const id = setInterval(check, POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [repos]);

  const me = couple?.members.find((m) => m.id === couple.meId);
  const resend = async () => {
    if (!invite) return;
    try {
      await Share.share({ message: inviteShareText(invite.code) });
    } catch {
      await Clipboard.setStringAsync(inviteShareText(invite.code)).catch(() => undefined);
    }
  };
  const leave = () => {
    skipConnect();
    router.replace('/');
  };
  const cancel = async () => {
    await repos.couple.cancelInvite().catch(() => undefined);
    leave();
  };

  return (
    <ConnectLayout
      onBack={() => router.back()}
      footer={
        <>
          <SoftButton label="링크 다시 보내기" icon="share" onPress={resend} />
          <TextButton label="기다리는 동안 먼저 써 보기" onPress={leave} />
          <Pressable accessibilityRole="button" onPress={cancel} hitSlop={8} style={styles.cancel}>
            <Text style={text('regular', 13, 18.2, colors.danger)}>초대 취소</Text>
          </Pressable>
        </>
      }>
      <View style={styles.hero}>
        <View style={styles.pair}>
          {me ? <BigAvatar memberId={me.id} initial={me.initial} /> : <View style={styles.circle} />}
          <View style={styles.dots}>
            {[1, 0.6, 0.3].map((opacity) => (
              <View key={opacity} style={[styles.dot, { opacity }]} />
            ))}
          </View>
          <View style={[styles.circle, styles.unknown]}>
            <Text style={text('bold', 24, 33.6, colors.gray)}>?</Text>
          </View>
        </View>
        <Text style={text('bold', 25, 33.75, colors.ink, { letterSpacing: -0.5, textAlign: 'center', paddingTop: 28 })}>
          {'상대가 아직\n코드를 입력하지 않았어요'}
        </Text>
      </View>

      <View style={styles.info}>
        <View style={styles.cell}>
          <Text style={text('regular', 11.5, 16.1, colors.gray)}>보낸 코드</Text>
          <Text style={text('code', 15, 21, colors.ink, { letterSpacing: 0.9 })}>{invite?.code ?? ' '}</Text>
        </View>
        <View style={[styles.cell, styles.cellDivider]}>
          <Text style={text('regular', 11.5, 16.1, colors.gray)}>남은 시간</Text>
          <Text style={text('bold', 15, 21)}>{invite ? remaining(invite.expiresAt, now) : ' '}</Text>
        </View>
      </View>
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  hero: { paddingTop: 60, alignItems: 'center' },
  pair: { flexDirection: 'row', alignItems: 'center' },
  circle: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  unknown: { borderWidth: 3, borderStyle: 'dashed', borderColor: colors.gray },
  dots: { flexDirection: 'row', gap: 6, paddingHorizontal: 14 },
  dot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: colors.gray },
  info: { marginTop: 64, backgroundColor: colors.surface, borderRadius: 16, paddingHorizontal: 4, paddingVertical: 14, flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', gap: 4 },
  cellDivider: { borderLeftWidth: 1, borderLeftColor: colors.border },
  cancel: { alignSelf: 'center', paddingHorizontal: 6, paddingTop: 10, paddingBottom: 6 },
});
