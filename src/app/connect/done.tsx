import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ConnectLayout, PrimaryButton } from '@/components/connect/ConnectLayout';
import { NamePair } from '@/components/NamePair';
import { DayTicket } from '@/components/paper';
import { NOT_READY, useToast } from '@/components/Toast';
import { useQuery } from '@/data/DataProvider';
import { resetTo } from '@/lib/connectFlow';
import { dayCount, parse, today } from '@/lib/date';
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
          <PrimaryButton label="첫 이야기 남기기" onPress={write} />
          {/* TODO(9단계): 위젯 추가 안내로 연결 */}
          <Pressable accessibilityRole="button" onPress={() => toast(NOT_READY)} style={styles.widget}>
            <Text style={text('regular', 13, 19, colors.text2)}>홈 화면에 위젯 꺼내기</Text>
          </Pressable>
        </>
      }>
      {me && partner ? (
        <View style={{ paddingTop: 68 }}>
          <NamePair left={{ name: partner.name }} right={{ name: me.name }} />
        </View>
      ) : null}
      {start && couple?.startDate ? (
        <View style={styles.start}>
          <DayTicket dayNo={dayCount(couple.startDate, today()) ?? 1} tilt={-3} />
          <Text style={text('regular', 12, 18, colors.gray)}>
            우리의 첫날{'  '}
            <Text style={text('mono', 13, 18)}>
              {start.getFullYear()}. {start.getMonth() + 1}. {start.getDate()}
            </Text>
          </Text>
        </View>
      ) : null}
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  start: { alignItems: 'center', gap: 18, paddingTop: 34 },
  widget: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
