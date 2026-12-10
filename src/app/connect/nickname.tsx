import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { ConnectLayout, PrimaryButton } from '@/components/connect/ConnectLayout';
import { useToast } from '@/components/Toast';
import { useRepositories } from '@/data/DataProvider';
import { MAX_NAME } from '@/lib/name';
import { colors, text } from '@/theme/tokens';

/**
 * 커플 연결 0 · 닉네임. 생일보다 먼저 나온다.
 * 상대 화면과 알림에 보이는 이름이라 처음에 정하고, 나중에 설정 > 내 프로필에서 바꿀 수 있다.
 */
export default function NicknameScreen() {
  const repos = useRepositories();
  const toast = useToast();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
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
  }, [repos]);

  const next = async () => {
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      await repos.couple.setName(trimmed);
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
      title="뭐라고 불러 드릴까요?"
      subtitle={'상대에게 보일 이름이에요.\n나중에 설정에서 바꿀 수 있어요.'}
      footer={<PrimaryButton label="다음" disabled={!trimmed || saving} onPress={next} />}>
      <Text style={text('regular', 11, 18, colors.gray, { paddingTop: 36 })}>닉네임</Text>
      <View style={styles.field}>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={MAX_NAME}
          autoFocus
          returnKeyType="next"
          onSubmitEditing={next}
          placeholder="예: 은서"
          placeholderTextColor={colors.gray}
          accessibilityLabel="닉네임"
          style={[text('medium', 18), styles.input]}
        />
        <Text style={text('regular', 11, 16, colors.gray)}>
          {Array.from(name).length}/{MAX_NAME}
        </Text>
      </View>
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, borderBottomWidth: 1, borderBottomColor: colors.ink, paddingBottom: 8 },
  input: { flex: 1, paddingVertical: 4 },
});
