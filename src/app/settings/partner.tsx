import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/connect/ConnectLayout';
import { ScreenHeader } from '@/components/ui';
import { useQuery } from '@/data/DataProvider';
import { fmt } from '@/lib/date';
import { withParticle } from '@/lib/korean';
import { useSendMiss } from '@/lib/useSendMiss';
import { colors, text } from '@/theme/tokens';

/** 설정 3 · 상대 프로필 */
export default function PartnerScreen() {
  const { data: couple } = useQuery((r) => r.couple.getCouple());
  const [sendMiss, sending] = useSendMiss();
  const partner = couple?.members.find((m) => m.id !== couple.meId);
  if (!couple || !partner) {
    return (
      <SafeAreaView style={styles.screen}>
        <ScreenHeader title="상대 프로필" />
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title={`${partner.name}의 프로필`} />
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={text('bold', 23, 28, colors.ink, { textAlign: 'center', paddingBottom: 24 })}>{partner.name}</Text>
        <View style={styles.field}>
          <Text style={text('regular', 11, 18, colors.gray)}>생일</Text>
          <Text style={text('medium', 17, 28, partner.birthday ? colors.ink : colors.gray)}>{partner.birthday ? fmt.monthDay(partner.birthday) : '아직 넣지 않았어요'}</Text>
        </View>
        <View style={styles.field}>
          <Text style={text('regular', 11, 18, colors.gray)}>함께하기 시작한 날</Text>
          <Text style={text('medium', 17, 28, couple.startDate ? colors.ink : colors.gray)}>{couple.startDate ? fmt.fullDay(couple.startDate) : '아직 정하지 않았어요'}</Text>
        </View>
        <View style={styles.note}>
          <Text style={text('regular', 12, 22, colors.gray)}>{`${partner.name}의 이름과 생일은\n${withParticle(partner.name, '가')} 직접 바꿀 수 있어요.`}</Text>
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton label="보고 싶어 전하기" disabled={sending} onPress={sendMiss} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  body: { paddingHorizontal: 24, paddingTop: 32, paddingBottom: 24 },
  field: { paddingVertical: 18, gap: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  note: { marginTop: 24, padding: 18, borderRadius: 11, backgroundColor: colors.surface },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },
});
