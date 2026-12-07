import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ConnectLayout, PrimaryButton } from '@/components/connect/ConnectLayout';
import { useRepositories } from '@/data/DataProvider';
import { inviteMessage } from '@/lib/connectFlow';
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

const PROBLEM = '확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.';

/** 커플 연결 · 2 코드 입력 (31:2) */
export default function CodeScreen() {
  const repos = useRepositories();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [chars, setChars] = useState('');
  const [inviter, setInviter] = useState<string | undefined>(undefined);
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  const code = `${chars.slice(0, 2)}-${chars.slice(2)}`;

  const change = (raw: string) => {
    const next = clean(raw);
    setChars(next);
    setInviter(undefined);
    setMessage(undefined);
    if (next.length < 6) return;
    // 여섯 자리가 차면 누가 보낸 코드인지 확인한다
    repos.couple
      .previewInvite(`${next.slice(0, 2)}-${next.slice(2)}`)
      .then((preview) => {
        setInviter(preview.status === 'ok' ? (preview.inviterName ?? '상대') : undefined);
        setMessage(inviteMessage(preview.status));
      })
      .catch(() => setMessage(PROBLEM));
  };

  const connect = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const status = await repos.couple.redeemInvite(code);
      if (status === 'connected') {
        router.replace('/connect/done');
        return;
      }
      setInviter(undefined);
      setMessage(inviteMessage(status));
    } catch {
      setMessage(PROBLEM);
    }
    setBusy(false);
  };

  return (
    <ConnectLayout
      step={3}
      title="받은 코드를 입력하기"
      subtitle="상대가 보낸 6자리 코드를 입력해주세요."
      onBack={() => router.back()}
      footer={<PrimaryButton label={inviter ? `${inviter} 님과 연결하기` : '연결하기'} disabled={!inviter || busy} onPress={connect} />}>
      <Pressable accessibilityRole="button" accessibilityLabel="코드 입력" onPress={() => input.current?.focus()} style={styles.boxes}>
        {[0, 1, -1, 2, 3, 4, 5].map((slot) =>
          slot < 0 ? (
            <View key="dash" style={styles.dash}>
              <Text style={text('code', 32, 44, colors.gray)}>-</Text>
            </View>
          ) : (
            <View key={slot} style={[styles.box, slot === chars.length && styles.boxActive]}>
              <Text style={text('code', 32, 44)}>{chars[slot] ?? ''}</Text>
            </View>
          ),
        )}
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
      {message ? <Text style={text('regular', 13, 18.2, colors.red, { paddingTop: 16, textAlign: 'center' })}>{message}</Text> : null}
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  boxes: { flexDirection: 'row', gap: 6, marginTop: 54, justifyContent: 'center' },
  box: { width: 49, height: 64, borderRadius: 12, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  boxActive: { borderWidth: 1.5, borderColor: colors.ink },
  dash: { width: 12, height: 64, alignItems: 'center', justifyContent: 'center' },
  // 글자는 위의 칸에 그리고, 실제 입력창은 보이지 않게 둔다
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
});
