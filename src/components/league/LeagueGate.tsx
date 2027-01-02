import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/paper';
import { useRepositories } from '@/data/DataProvider';
import type { LeagueDivision } from '@/data/types';
import { colors, text } from '@/theme/tokens';
import { DivisionPicker } from './DivisionPicker';

/**
 * 리그는 모두 참가한다. 온보딩에서 고르는 단계가 생기기 전에 가입한 사람에게 홈에서 한 번 묻는다.
 * 건너뛸 수 없으므로 탭 바까지 덮고, 뒤로 가기로도 닫히지 않는다. 저장하지 못했을 때만 다음으로 미룰 수 있다.
 */
export function LeagueGate({ visible, onJoined, onLater }: { visible: boolean; onJoined: () => void; onLater: () => void }) {
  const repos = useRepositories();
  const [division, setDivision] = useState<LeagueDivision>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const join = async () => {
    if (!division) return;
    setBusy(true);
    setFailed(false);
    try {
      await repos.league.join(division);
      onJoined();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={() => undefined}>
      <Screen>
        <ScrollView contentContainerStyle={styles.body}>
          <Text style={text('bold', 28, 39, colors.text, { letterSpacing: -0.8 })}>{'여자친구인가요,\n남자친구인가요?'}</Text>
          <Text style={text('regular', 14, 22, colors.text2, { paddingTop: 12, paddingBottom: 34 })}>{'이제 모두 주간 리그에 참가해요.\n일기를 쓰고 퀴즈를 맞히면 점수를 받아요.'}</Text>
          <DivisionPicker value={division} onChange={setDivision} />
        </ScrollView>
        <View style={styles.footer}>
          {/* 토스트는 이 창에 가려진다 */}
          {failed ? (
            <Text accessibilityLiveRegion="polite" style={text('regular', 13, 19, colors.dangerText, { textAlign: 'center' })}>
              저장하지 못했어요. 다시 시도해 주세요.
            </Text>
          ) : null}
          <Button label="시작하기" disabled={!division} busy={busy} onPress={join} />
          {failed ? <Button label="나중에 고르기" tone="plain" onPress={onLater} /> : null}
        </View>
      </Screen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 28, paddingTop: 78, paddingBottom: 24 },
  footer: { gap: 12, paddingHorizontal: 28, paddingTop: 8, paddingBottom: 24 },
});
