import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ConnectLayout, PrimaryButton } from '@/components/connect/ConnectLayout';
import { NOT_READY, useToast } from '@/components/Toast';
import { Icon } from '@/components/ui';
import { useQuery } from '@/data/DataProvider';
import { resetTo } from '@/lib/connectFlow';
import { parse } from '@/lib/date';
import { requestNotifyPermission } from '@/lib/reminders';
import { colors, text } from '@/theme/tokens';

/** 커플 연결 8 · 연결 완료 */
export default function DoneScreen() {
  const toast = useToast();
  const { data: couple } = useQuery((r) => r.couple.getCouple());
  const me = couple?.members.find((m) => m.id === couple.meId);
  const partner = couple?.members.find((m) => m.id !== couple.meId);
  const start = couple?.startDate ? parse(couple.startDate) : undefined;

  // 두 사람 모두 거치는 화면이라 여기서 알림을 묻는다. 거절해도 그대로 쓸 수 있다.
  // 허용하면 PushRegistrar가 이 폰을 등록한다
  useEffect(() => {
    requestNotifyPermission().catch(() => undefined);
  }, []);

  // 작성기를 닫으면 홈이 나오도록 홈을 먼저 깔고 그 위에 연다
  const write = () => {
    resetTo('/');
    router.push('/compose');
  };

  return (
    <ConnectLayout
      header="둘의 일기장"
      title={'이제 둘이 쓰는\n일기장이에요'}
      subtitle="오늘 뭐 했는지부터 들려주세요."
      footer={
        <>
          {/* TODO(9단계): 위젯 추가 안내로 연결 */}
          <Pressable accessibilityRole="button" hitSlop={10} onPress={() => toast(NOT_READY)} style={styles.widget}>
            <Text style={text('regular', 11, 16, colors.gray)}>홈 화면에 위젯 꺼내기</Text>
            <Icon name="chevronRight16" size={14} tint={colors.gray} />
          </Pressable>
          <PrimaryButton label="첫 이야기 남기기" onPress={write} />
        </>
      }>
      <View style={styles.pair}>
        {me && partner ? (
          <View style={styles.names}>
            <Text style={text('bold', 18, 27)}>{partner.name}</Text>
            <Text style={{ fontSize: 12, lineHeight: 18 }}>❤️</Text>
            <Text style={text('bold', 18, 27)}>{me.name}</Text>
          </View>
        ) : null}
        {start ? (
          <>
            <Text style={text('regular', 11, 18, colors.gray, { paddingTop: 19 })}>우리의 첫날</Text>
            <Text style={text('medium', 15, 23, colors.ink, { paddingTop: 6, letterSpacing: 0.5 })}>
              {start.getFullYear()}. {start.getMonth() + 1}. {start.getDate()}
            </Text>
          </>
        ) : null}
      </View>
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  pair: { marginTop: 18, paddingTop: 28, paddingBottom: 26, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
  names: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  widget: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
});
