import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DivisionPicker } from '@/components/league/DivisionPicker';
import { ConnectLayout, PrimaryButton } from '@/components/connect/ConnectLayout';
import { PaperField } from '@/components/PaperField';
import { useToast } from '@/components/Toast';
import { useRepositories } from '@/data/DataProvider';
import type { LeagueDivision } from '@/data/types';
import { fmt } from '@/lib/date';
import { MAX_NAME } from '@/lib/name';
import { colors, text } from '@/theme/tokens';

/**
 * 커플 연결 0 · 닉네임. 생일보다 먼저 나온다.
 * 상대 화면과 알림에 보이는 이름이라 처음에 정하고, 나중에 설정 > 내 프로필에서 바꿀 수 있다.
 * 여자친구인지 남자친구인지도 여기서 고른다. 고르면 그쪽 주간 리그에 바로 참가한다.
 */
export default function NicknameScreen() {
  const repos = useRepositories();
  const toast = useToast();
  const [name, setName] = useState('');
  const [division, setDivision] = useState<LeagueDivision>();
  const [saving, setSaving] = useState(false);
  const [openedAt] = useState(() => fmt.time(new Date().toISOString()));
  const trimmed = name.trim();

  // 이미 이름이 있으면(카카오 이름 등) 채워 둔다. 그사이 입력을 시작했으면 그대로 둔다
  useEffect(() => {
    repos.couple
      .getCouple()
      .then((couple) => {
        const mine = couple.members.find((m) => m.id === couple.meId)?.name ?? '';
        setName((current) => (current === '' ? mine.slice(0, MAX_NAME) : current));
      })
      .catch(() => undefined);
    repos.league
      .getLeague()
      .then((state) => state.status === 'joined' && setDivision((current) => current ?? state.league.division))
      .catch(() => undefined);
  }, [repos]);

  const next = async () => {
    if (!trimmed || !division || saving) return;
    setSaving(true);
    try {
      await repos.couple.setName(trimmed);
      await repos.league.join(division);
      router.push('/connect/birthday');
    } catch {
      toast('저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ConnectLayout
      header="함께 쓰기"
      step={1}
      title="뭐라고 불러 드릴까요?"
      subtitle={'상대에게 보일 이름이에요.\n나중에 설정에서 바꿀 수 있어요.'}
      footer={<PrimaryButton label="다음" disabled={!trimmed || !division} busy={saving} onPress={next} />}>
      <PaperField
        label="닉네임"
        max={MAX_NAME}
        tilt={-1.4}
        value={name}
        onChangeText={setName}
        returnKeyType="next"
        onSubmitEditing={next}
        placeholder="은서"
        accessibilityLabel="닉네임"
        cardStyle={{ marginTop: 38, paddingBottom: 30 }}
      />
      <Text style={text('medium', 14, 20, colors.text, { paddingTop: 34, paddingBottom: 10 })}>여자친구인가요, 남자친구인가요?</Text>
      <DivisionPicker value={division} onChange={setDivision} />
      {trimmed ? (
        <View style={{ paddingTop: 28, gap: 8 }}>
          <Text style={text('regular', 12, 17, colors.gray)}>상대 화면에는 이렇게 보여요</Text>
          <View style={styles.preview}>
            <View style={styles.dot} />
            <Text style={text('medium', 14, 20)}>{trimmed}</Text>
            <Text style={text('regular', 12.5, 20, colors.text2)}>{openedAt}</Text>
          </View>
        </View>
      ) : null}
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  preview: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.seo.fg },
});
