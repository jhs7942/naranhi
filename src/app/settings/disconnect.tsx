import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ConfirmPanel } from '@/components/ConfirmPanel';
import { LeaveLayout } from '@/components/LeaveLayout';
import { useToast } from '@/components/Toast';
import { useQuery, useRepositories } from '@/data/DataProvider';
import { resetTo } from '@/lib/connectFlow';
import { addMonth, fmt, today } from '@/lib/date';
import { withParticle } from '@/lib/korean';
import { syncReminders } from '@/lib/reminders';
import { colors } from '@/theme/tokens';

/** 설정 7 · 커플 연결 해제 */
export default function DisconnectScreen() {
  const repos = useRepositories();
  const toast = useToast();
  const { data: couple } = useQuery((r) => r.couple.getCouple());
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const partner = couple?.members.find((m) => m.id !== couple.meId);
  if (!partner) return <View style={styles.screen} />;

  const disconnect = async () => {
    setBusy(true);
    try {
      await repos.couple.disconnect();
      setConfirming(false);
      // 함께 쓰던 일정의 알림도 지운다
      await syncReminders(repos).catch(() => undefined);
      resetTo('/');
      toast('연결을 해제했어요');
    } catch {
      setConfirming(false);
      toast('해제하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <LeaveLayout
        header="커플 연결 해제"
        title={`${withParticle(partner.name, '와')}의 연결을 해제하면`}
        points={[
          { title: '함께 쓰던 공간이 닫혀요', body: '두 사람 모두 일기, 사진, 일정을 볼 수 없게 돼요.' },
          { title: '한 달 동안 보관돼요', body: `${fmt.fullDay(addMonth(today()))} 전에 같은 상대와 다시 연결하면 그대로 돌아와요. 그 뒤에는 완전히 삭제돼요.` },
          { title: '내 계정은 그대로예요', body: '이름과 로그인 정보는 남아 있어요.' },
          { title: `${withParticle(partner.name, '에게')} 알려져요`, body: '해제 사실이 알림으로 전달돼요.' },
        ]}
        action="연결 해제"
        disabled={busy}
        onAction={() => setConfirming(true)}
      />
      <ConfirmPanel visible={confirming} title="정말 연결을 해제할까요?" message="지금 바로 두 사람 모두 함께 쓴 기록을 볼 수 없게 돼요." confirmLabel="연결 해제" busy={busy} onConfirm={disconnect} onClose={() => setConfirming(false)} />
    </>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.white } });
