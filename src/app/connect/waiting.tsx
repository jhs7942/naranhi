import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ConnectLayout, OutlineButton, PrimaryButton, useNow } from '@/components/connect/ConnectLayout';
import { NameCard } from '@/components/paper';
import { useToast } from '@/components/Toast';
import { useRepositories } from '@/data/DataProvider';
import type { Invite } from '@/data/types';
import { backOr, remaining, resetTo, SHARE_NOTICE, shareInvite, skipConnect } from '@/lib/connectFlow';
import { colors, text } from '@/theme/tokens';

/** 상대가 코드를 넣었는지 확인하는 간격 */
const POLL_MS = 5_000;

/**
 * 커플 연결 4 · 연결 대기. 화면을 열어 두면 연결되는 즉시 완료 화면으로 넘어간다.
 * TODO(push): '알림으로 알려드릴게요'는 푸시 서버를 붙여야 앱을 닫아 둔 동안에도 온다
 */
export default function WaitingScreen() {
  const repos = useRepositories();
  const toast = useToast();
  const now = useNow();
  const [invite, setInvite] = useState<Invite | undefined>(undefined);
  const [myName, setMyName] = useState<string | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    const check = () =>
      repos.couple
        .getCouple()
        .then((couple) => {
          if (!alive) return;
          setMyName(couple.members.find((m) => m.id === couple.meId)?.name);
          if (couple.members.length >= 2) resetTo('/connect/done');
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

  const resend = async () => {
    try {
      // 그사이 만료됐으면 새 코드가 온다
      const current = await repos.couple.getInvite();
      setInvite(current);
      const notice = SHARE_NOTICE[await shareInvite(current.code)];
      if (notice) toast(notice);
    } catch {
      toast('코드를 받지 못했어요. 다시 시도해 주세요.');
    }
  };
  const leave = () => {
    skipConnect(repos);
    resetTo('/');
  };
  const cancel = async () => {
    try {
      await repos.couple.cancelInvite();
      leave();
    } catch {
      // 취소되지 않았는데 취소된 것처럼 보이면 안 되므로 화면에 남는다
      toast('취소하지 못했어요. 다시 시도해 주세요.');
    }
  };

  return (
    <ConnectLayout
      header="둘의 일기장"
      title="초대를 보내두었어요"
      subtitle={'상대가 확인하면 알려드릴게요.\n화면을 닫아도 괜찮아요.'}
      onBack={() => backOr('/connect/invite')}
      footer={
        <>
          <PrimaryButton label="초대 다시 보내기" onPress={resend} />
          <OutlineButton label="기다리는 동안 먼저 쓰기" onPress={leave} />
        </>
      }>
      <View style={styles.people}>
        <NameCard name={myName} note="나 · 초대했어요" tilt={-3} style={styles.person} />
        <View style={[styles.person, styles.waiting]}>
          <View style={styles.dots}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={styles.dot} />
            ))}
          </View>
          <Text style={text('regular', 11, 16, colors.text2)}>기다리는 중</Text>
        </View>
      </View>
      <View style={styles.code}>
        <Text style={text('regular', 12, 18, colors.gray)}>내 초대 코드</Text>
        <Text style={text('monoSemiBold', 19, 26, colors.text, { letterSpacing: 1.5 })}>{invite?.code.replace('-', '') ?? ' '}</Text>
        <Text style={text('regular', 12, 18, colors.gray)}>{invite ? `${remaining(invite.expiresAt, now)} 남음` : ' '}</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={cancel} hitSlop={12} style={styles.cancel}>
        <Text style={text('regular', 13, 19, colors.dangerText)}>초대 취소</Text>
      </Pressable>
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  people: { flexDirection: 'row', justifyContent: 'center', gap: 16, paddingTop: 52 },
  person: { flex: 1, maxWidth: 152, minHeight: 124 },
  waiting: { paddingHorizontal: 16, paddingVertical: 12, justifyContent: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.muted, transform: [{ rotate: '3deg' }] },
  dots: { height: 38, flexDirection: 'row', alignItems: 'center', gap: 20 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.muted },
  code: { minHeight: 60, marginTop: 50, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 20, borderWidth: 1, borderColor: colors.buttonPlainBorder, backgroundColor: colors.buttonPlain },
  cancel: { alignSelf: 'center', paddingTop: 44 },
});
