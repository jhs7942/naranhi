import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomPanel, PanelButton } from '@/components/BottomPanel';
import { DateWheel } from '@/components/connect/DateWheel';
import { NOT_READY, useToast } from '@/components/Toast';
import { ScreenHeader } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { DateKey, Member } from '@/data/types';
import { fmt, today } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

/** 서버가 받는 이름 길이는 40자지만, 화면에 한 줄로 보이도록 줄였다 */
const MAX_NAME = 12;

/** 설정 2 · 내 프로필 */
export default function ProfileScreen() {
  const { data } = useQuery(async (r) => {
    const [couple, birthday] = await Promise.all([r.couple.getCouple(), r.couple.getMyBirthday()]);
    return { me: couple.members.find((m) => m.id === couple.meId), birthday };
  });
  if (!data?.me) return <SafeAreaView style={styles.screen} />;
  return <ProfileForm me={data.me} savedBirthday={data.birthday} />;
}

function ProfileForm({ me, savedBirthday }: { me: Member; savedBirthday?: DateKey }) {
  const repos = useRepositories();
  const toast = useToast();
  const [name, setName] = useState(me.name);
  const [birthday, setBirthday] = useState(savedBirthday);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const trimmed = name.trim();
  const changed = trimmed !== me.name || birthday !== savedBirthday;

  const save = async () => {
    setSaving(true);
    try {
      if (trimmed !== me.name) await repos.couple.setName(trimmed);
      if (birthday && birthday !== savedBirthday) await repos.couple.setBirthday(birthday);
      router.back();
    } catch {
      toast('저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScreenHeader title="내 프로필" action={{ label: '저장', onPress: save, disabled: !changed || trimmed.length === 0 || saving }} />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
          {/* TODO: 프로필 사진. 서버에 저장할 곳이 아직 없다 */}
          <Pressable accessibilityRole="button" onPress={() => toast(NOT_READY)} style={styles.photo}>
            <Text style={text('regular', 11, 16, colors.gray)}>사진 바꾸기</Text>
          </Pressable>

          <View style={styles.field}>
            <Text style={text('regular', 11, 18, colors.gray)}>내 이름</Text>
            <TextInput value={name} onChangeText={setName} maxLength={MAX_NAME} accessibilityLabel="내 이름" returnKeyType="done" style={[text('medium', 17), styles.input]} />
            <Text style={text('regular', 11, 19, colors.gray)}>상대에게 이렇게 보여요.</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="내 생일 바꾸기" onPress={() => setPicking(true)} style={styles.field}>
            <Text style={text('regular', 11, 18, colors.gray)}>내 생일</Text>
            <Text style={text('medium', 17, 28, birthday ? colors.ink : colors.gray, { paddingVertical: 8 })}>{birthday ? fmt.fullDay(birthday) : '생일을 넣어주세요'}</Text>
            <Text style={text('regular', 11, 19, colors.gray)}>둘의 달력에서 같이 챙겨요.</Text>
          </Pressable>
          <View style={styles.note}>
            <Text style={text('regular', 12, 22, colors.gray)}>{'이름을 바꿔도\n함께 쓴 이야기는 그대로예요.'}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomPanel visible={picking} title="내 생일" onClose={() => setPicking(false)}>
        <DateWheel value={birthday ?? '2000-01-01'} minYear={1950} max={today()} onChange={setBirthday} />
        <View style={{ paddingTop: 16 }}>
          <PanelButton
            label="확인"
            onPress={() => {
              // 휠을 움직이지 않고 확인하면 보이던 날짜로 정한다
              setBirthday((current) => current ?? '2000-01-01');
              setPicking(false);
            }}
          />
        </View>
      </BottomPanel>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  body: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24 },
  photo: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  field: { paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  input: { height: 44, padding: 0, outlineStyle: 'none' } as object,
  note: { marginTop: 24, padding: 18, borderRadius: 11, backgroundColor: colors.surface },
});
