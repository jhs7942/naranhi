import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ConnectLayout, OutlineButton, PrimaryButton } from '@/components/connect/ConnectLayout';
import { Icon } from '@/components/ui';
import { useRepositories } from '@/data/DataProvider';
import { backOr, CHECK_FAILED, inviteMessage } from '@/lib/connectFlow';
import { colors, text } from '@/theme/tokens';

/** 입력을 'AB1234' 꼴로 다듬는다: 앞 두 자리는 영문, 뒤 네 자리는 숫자 */
function clean(raw: string): string {
  let out = '';
  for (const ch of raw.toUpperCase()) {
    const wanted = out.length < 2 ? /[A-Z]/ : /[0-9]/;
    if (out.length < 6 && wanted.test(ch)) out += ch;
  }
  return out;
}

/** 커플 연결 5 · 받은 코드 입력, 6 · 잘못된 코드 */
export default function CodeScreen() {
  const repos = useRepositories();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [chars, setChars] = useState('');
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  const change = (raw: string) => {
    setChars(clean(raw));
    setProblem(undefined);
  };

  // 코드가 맞는지만 확인한다. 실제 연결은 다음 화면에서 상대를 확인하고 수락할 때 한다
  const check = async () => {
    setBusy(true);
    const code = `${chars.slice(0, 2)}-${chars.slice(2)}`;
    try {
      const { status } = await repos.couple.previewInvite(code);
      if (status === 'ok') router.push({ pathname: '/connect/request', params: { code } });
      else setProblem(inviteMessage(status));
    } catch {
      setProblem(CHECK_FAILED);
    }
    setBusy(false);
  };

  // 초대하려면 처음 만난 날이 있어야 한다. 아직 없으면 그 화면부터 간다
  const sendMine = async () => {
    const couple = await repos.couple.getCouple().catch(() => undefined);
    router.dismissTo(couple?.startDate ? '/connect/invite' : '/connect/start-date');
  };

  return (
    <ConnectLayout
      header="둘의 일기장"
      title="초대받고 오셨나요?"
      subtitle={'상대에게 받은 코드를 입력해주세요.\n같이 쓸 일기장을 찾아드릴게요.'}
      onBack={() => backOr('/connect/birthday')}
      footer={
        <>
          <PrimaryButton label={problem ? '다시 확인하기' : '같이 쓰기'} disabled={chars.length < 6 || busy} onPress={check} />
          <OutlineButton label="내 코드 보내기" onPress={sendMine} />
        </>
      }>
      <Text style={text('regular', 11, 18, colors.gray, { paddingTop: 36 })}>받은 초대 코드</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="코드 입력" onPress={() => input.current?.focus()} style={styles.boxes}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={[styles.box, i === chars.length && { borderColor: colors.ink }, problem ? { borderColor: colors.warnBorder } : null]}>
            <Text style={text('bold', 25, 30)}>{chars[i] ?? ''}</Text>
          </View>
        ))}
      </Pressable>
      <TextInput
        ref={input}
        value={chars}
        onChangeText={change}
        autoFocus
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={8}
        accessibilityLabel="초대 코드"
        style={styles.hidden}
      />
      {problem ? (
        <View accessibilityLiveRegion="polite" style={styles.problem}>
          <Icon name="x" size={15} tint={colors.warn} style={{ marginTop: 3 }} />
          <Text style={text('regular', 12, 21, colors.warn, { flex: 1 })}>{problem}</Text>
        </View>
      ) : (
        <Text style={text('regular', 11, 19, colors.gray, { paddingTop: 12 })}>영문과 숫자로 된 여섯 자리 코드예요.</Text>
      )}
      <View style={styles.hint}>
        {problem ? null : (
          <>
            <Icon name="heartOutline" size={18} tint={colors.gray} />
            <Text style={text('regular', 11, 19, colors.gray)}>코드가 없다면 내 초대 코드를 보내도 돼요.</Text>
          </>
        )}
      </View>
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  boxes: { flexDirection: 'row', gap: 8, marginTop: 12 },
  box: { flex: 1, height: 61, borderRadius: 9, borderWidth: 1, borderColor: colors.photoBg, alignItems: 'center', justifyContent: 'center' },
  // 글자는 위의 칸에 그리고, 실제 입력창은 보이지 않게 둔다
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  problem: { flexDirection: 'row', gap: 7, paddingTop: 12 },
  hint: { marginTop: 30, paddingTop: 20, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 8 },
});
