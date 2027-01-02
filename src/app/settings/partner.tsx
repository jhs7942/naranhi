import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/paper';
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
      <Screen>
        <ScreenHeader title="상대 프로필" />
      </Screen>
    );
  }
  return (
    <Screen>
      <ScreenHeader title={`${partner.name}의 프로필`} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.group}>
        <View style={styles.field}>
          <Text style={text('regular', 11, 18, colors.gray)}>생일</Text>
          <Text style={text('medium', 17, 28, partner.birthday ? colors.text : colors.gray)}>{partner.birthday ? fmt.monthDay(partner.birthday) : '아직 넣지 않았어요'}</Text>
        </View>
        <View style={styles.field}>
          <Text style={text('regular', 11, 18, colors.gray)}>함께하기 시작한 날</Text>
          <Text style={text('medium', 17, 28, couple.startDate ? colors.text : colors.gray)}>{couple.startDate ? fmt.fullDay(couple.startDate) : '아직 정하지 않았어요'}</Text>
        </View>
        </View>
          <Text style={text('regular', 12.5, 22, colors.gray, { textAlign: 'center', paddingTop: 28 })}>{`${partner.name}의 이름과 생일은\n${withParticle(partner.name, '가')} 직접 바꿀 수 있어요.`}</Text>
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton label="보고 싶어 전하기" busy={sending} onPress={sendMiss} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24 },
  group: { borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' },
  field: { paddingVertical: 15, paddingHorizontal: 20, gap: 4, borderBottomWidth: 1, borderBottomColor: colors.border },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },
});
