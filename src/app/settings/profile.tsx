import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BottomPanel, PanelButton } from '@/components/BottomPanel';
import { DateWheel } from '@/components/DateWheel';
import { PaperCard, Screen, Tape } from '@/components/paper';
import { PaperField } from '@/components/PaperField';
import { NOT_READY, useToast } from '@/components/Toast';
import { Icon, ScreenHeader } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { DateKey, Member } from '@/data/types';
import { fmt, today } from '@/lib/date';
import { MAX_NAME } from '@/lib/name';
import { colors, text } from '@/theme/tokens';

/** 설정 2 · 내 프로필 */
export default function ProfileScreen() {
  const { data } = useQuery(async (r) => {
    const [couple, birthday] = await Promise.all([r.couple.getCouple(), r.couple.getMyBirthday()]);
    return { me: couple.members.find((m) => m.id === couple.meId), birthday };
  });
  if (!data?.me) return <Screen />;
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
    <Screen>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScreenHeader title="내 프로필" action={{ label: '저장', onPress: save, disabled: !changed || trimmed.length === 0 || saving }} />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
          {/* TODO: 프로필 사진. 서버에 저장할 곳이 아직 없다 */}
          <Pressable accessibilityRole="button" onPress={() => toast(NOT_READY)} style={styles.photo}>
            <PaperCard tilt={-3} style={styles.polaroid}>
              <View style={styles.face}>
                <Icon name="person" size={40} tint={colors.muted} />
              </View>
              <Tape />
            </PaperCard>
            <Text style={text('regular', 12, 18, colors.text2, { textDecorationLine: 'underline' })}>사진 바꾸기</Text>
          </Pressable>

          <PaperField label="내 이름" note="상대에게 이렇게 보여요." max={MAX_NAME} tilt={-0.8} value={name} onChangeText={setName} accessibilityLabel="내 이름" returnKeyType="done" />
          <Pressable accessibilityRole="button" accessibilityLabel="내 생일 바꾸기" onPress={() => setPicking(true)} style={styles.box}>
            <View style={{ flex: 1, gap: 4 }}>
            <Text style={text('regular', 11.5, 17, colors.gray)}>내 생일</Text>
            <Text style={text('bold', 18, 26, birthday ? colors.text : colors.gray)}>{birthday ? fmt.fullDay(birthday) : '생일을 넣어주세요'}</Text>
            <Text style={text('regular', 11, 19, colors.gray)}>둘의 달력에서 같이 챙겨요.</Text>
            </View>
            <Icon name="chevronRight16" size={16} />
          </Pressable>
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24 },
  photo: { alignSelf: 'center', alignItems: 'center', gap: 12, marginBottom: 26 },
  polaroid: { padding: 9, paddingBottom: 26 },
  face: { width: 104, height: 104, alignItems: 'center', justifyContent: 'center', backgroundColor: '#5a4d47' },
  box: { flexDirection: 'row', alignItems: 'center', marginTop: 26, paddingVertical: 17, paddingHorizontal: 20, borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
});
