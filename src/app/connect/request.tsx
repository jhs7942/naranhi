import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ConnectLayout, OutlineButton, PrimaryButton } from '@/components/connect/ConnectLayout';
import { PaperCard } from '@/components/paper';
import { useRepositories } from '@/data/DataProvider';
import type { InvitePreview } from '@/data/types';
import { backOr, CHECK_FAILED, inviteMessage, resetTo } from '@/lib/connectFlow';
import { track } from '@/lib/analytics';
import { parse } from '@/lib/date';
import { withParticle } from '@/lib/korean';
import { colors, text } from '@/theme/tokens';

/**
 * 커플 연결 7 · 연결 요청 받음. 누가 초대했는지 확인하고 수락한다.
 * 이름과 날짜는 주소로 넘겨받지 않고 코드로 서버에 다시 묻는다 (꾸며 낸 이름이 보이지 않게)
 */
export default function RequestScreen() {
  const { code = '' } = useLocalSearchParams<{ code?: string }>();
  const repos = useRepositories();
  const [preview, setPreview] = useState<InvitePreview | undefined>(undefined);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    repos.couple
      .previewInvite(code)
      .then((next) => {
        setPreview(next.status === 'ok' ? next : undefined);
        setProblem(inviteMessage(next.status));
      })
      .catch(() => setProblem(CHECK_FAILED));
  }, [repos, code]);
  useEffect(load, [load]);

  const accept = async () => {
    setBusy(true);
    setProblem(undefined);
    try {
      const status = await repos.couple.redeemInvite(code);
      if (status === 'connected') {
        // 애널리틱스: 초대 수락 (누구와 연결됐는지는 보내지 않는다)
        track({ name: 'invite_accept' });
        return resetTo('/connect/done');
      }
      setProblem(inviteMessage(status));
    } catch {
      setProblem('연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    }
    setBusy(false);
  };

  const name = preview?.inviterName ?? '상대';
  const start = preview?.startDate ? parse(preview.startDate) : undefined;
  return (
    <ConnectLayout
      header="둘의 일기장"
      step={4}
      title={preview ? `${withParticle(name, '가')}\n초대했어요` : '초대를\n확인하고 있어요'}
      subtitle={'아는 사람인지 확인해주세요.\n수락하면 둘만의 일기장이 열려요.'}
      onBack={() => backOr('/connect/code')}
      footer={
        <>
          {problem ? <Text style={text('regular', 12, 21, colors.warn, { textAlign: 'center' })}>{problem}</Text> : null}
          {preview ? (
            <PrimaryButton label={`${withParticle(name, '와')} 같이 쓰기`} busy={busy} onPress={accept} />
          ) : (
            <PrimaryButton label="다시 확인하기" disabled={!problem} onPress={load} />
          )}
          <OutlineButton label="연결하지 않기" onPress={() => backOr('/connect/code')} />
        </>
      }>
      {preview ? (
        <PaperCard tilt={1.4} style={styles.card}>
          <Text style={text('pen', 38, 48, colors.pen)}>{name}</Text>
          <Text style={text('regular', 12, 18, colors.inkSoft)}>나란히에 초대했어요</Text>
          {/* 초대한 사람이 정한 날. 서버 수정(docs/sql/2026-12-09-couple-connect.sql) 전에는 보이지 않는다 */}
          {start ? (
            <View style={styles.date}>
              <Text style={text('regular', 12, 20, colors.inkSoft)}>우리가 처음 만난 날</Text>
              <Text style={text('medium', 15, 22, colors.ink)}>
                {start.getFullYear()}년 {start.getMonth() + 1}월 {start.getDate()}일
              </Text>
            </View>
          ) : null}
        </PaperCard>
      ) : null}
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 62, marginHorizontal: 14, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24 },
  date: { marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: 'rgba(29,28,34,0.3)', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 },
});
