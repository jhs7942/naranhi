import { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { LeaveLayout } from '@/components/LeaveLayout';
import { Screen } from '@/components/paper';
import { NOT_READY, useToast } from '@/components/Toast';
import { useQuery, useRepositories } from '@/data/DataProvider';
import { addMonth, fmt, today } from '@/lib/date';
import { withParticle } from '@/lib/korean';
import { colors, text } from '@/theme/tokens';

/** 실수로 누르지 않게 직접 적어야 하는 말 */
const CONFIRM_WORD = '삭제';

/** 설정 8 · 계정 삭제. 한 달 안에 다시 로그인하면 취소할 수 있다 */
export default function DeleteAccountScreen() {
  const repos = useRepositories();
  const toast = useToast();
  const { signOut, status, isGuest } = useAuth();
  const { data } = useQuery(async (r) => {
    const [couple, entries, photos] = await Promise.all([r.couple.getCouple(), r.diary.listEntries(), r.photos.listPhotos()]);
    return {
      partner: couple.members.find((m) => m.id !== couple.meId),
      entryCount: entries.filter((e) => e.authorId === couple.meId).length,
      photoCount: photos.filter((p) => p.uploadedBy === couple.meId).length,
    };
  });
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  if (!data) return <Screen />;
  const { partner, entryCount, photoCount } = data;
  const mine = `내가 쓴 일기 ${entryCount}개와 내가 올린 사진 ${photoCount}장`;

  const remove = async () => {
    if (status === 'mock') {
      toast(NOT_READY);
      return;
    }
    setBusy(true);
    try {
      await repos.couple.requestAccountDeletion();
      await signOut();
    } catch {
      toast('삭제하지 못했어요. 다시 시도해 주세요.');
      setBusy(false);
    }
  };

  return (
    <LeaveLayout
      header="계정 삭제"
      title="계정을 삭제하면"
      points={[
        // 로그인 없이 시작한 임시 계정은 로그아웃하면 다시 들어올 방법이 없다
        isGuest
          ? { title: '되돌릴 수 없어요', body: '로그인 없이 시작한 계정이라 다시 들어와 취소할 수 없어요.' }
          : { title: '한 달 안에는 되돌릴 수 있어요', body: `${fmt.fullDay(addMonth(today()))} 전에 다시 로그인하면 취소할 수 있어요.` },
        { title: '내 기록이 모두 지워져요', body: partner ? `${mine}은 ${partner.name}님 화면에서는 바로 사라지고, 한 달 뒤 완전히 지워져요.` : `${mine}은 한 달 뒤 완전히 지워져요.` },
        ...(partner ? [{ title: '커플 연결이 해제돼요', body: `${withParticle(partner.name, '가')} 쓴 일기와 올린 사진은 ${partner.name}님 계정에 남아요.` }] : []),
      ]}
      action="계정 삭제"
      disabled={word.trim() !== CONFIRM_WORD || busy}
      onAction={remove}>
      <Text style={text('regular', 14.5, 21, colors.text2, { paddingTop: 16, paddingBottom: 8, paddingHorizontal: 4 })}>계속하려면 {CONFIRM_WORD}라고 입력해 주세요</Text>
      <TextInput value={word} onChangeText={setWord} placeholder={CONFIRM_WORD} placeholderTextColor={colors.gray} accessibilityLabel="확인 문구" autoCorrect={false} style={[text('regular', 16, 22), styles.input]} />
    </LeaveLayout>
  );
}

const styles = StyleSheet.create({
  input: { height: 54, paddingHorizontal: 18, paddingVertical: 0, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, outlineStyle: 'none' } as object,
});
