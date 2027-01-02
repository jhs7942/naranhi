import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { Screen } from '@/components/paper';
import { useAuth } from '@/auth/AuthProvider';
import { useToast } from '@/components/Toast';
import { ScreenHeader } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { NotifySettings } from '@/data/types';
import { withParticle } from '@/lib/korean';
import { syncPushDevice } from '@/lib/push';
import { requestNotifyPermission, syncReminders } from '@/lib/reminders';
import { colors, text } from '@/theme/tokens';

/** 켜진 스위치 색 (피그마) */
const ON = colors.orange;
const OFF = '#6b5f5a';

/** 설정 4 · 알림. 이 기기에만 적용된다 */
export default function NotifyScreen() {
  const repos = useRepositories();
  const { userId } = useAuth();
  const toast = useToast();
  const { data, setData } = useQuery(async (r) => {
    const [couple, notify] = await Promise.all([r.couple.getCouple(), r.settings.getNotify()]);
    return { partner: couple.members.find((m) => m.id !== couple.meId), notify };
  });
  if (!data) return <Screen />;
  const who = data.partner ? withParticle(data.partner.name, '가') : '상대가';
  const rows: { key: keyof NotifySettings; label: string; note: string }[] = [
    { key: 'miss', label: '보고 싶어', note: `${who} 마음을 보냈을 때` },
    { key: 'entry', label: '새 기록', note: `${who} 기록을 남겼을 때` },
    { key: 'heart', label: '하트', note: '내 기록에 하트가 달렸을 때' },
    { key: 'schedule', label: '일정', note: '일정마다 정한 시점에' },
    { key: 'anniversary', label: '기념일', note: '100일마다, 만난 날과 생일 아침에' },
  ];

  const change = async (key: keyof NotifySettings, on: boolean) => {
    const notify = { ...data.notify, [key]: on };
    setData({ ...data, notify });
    try {
      await repos.settings.setNotify(notify);
      if (on && !(await requestNotifyPermission())) toast('휴대폰 설정에서 알림을 허용해 주세요');
      await syncReminders(repos);
      // 서버에 바로 못 알려도 기기에는 저장됐다. PushRegistrar가 다시 보낸다
      syncPushDevice(userId, notify).catch(() => undefined);
    } catch {
      setData(data);
      toast('저장하지 못했어요. 다시 시도해 주세요.');
    }
  };

  return (
    <Screen>
      <ScreenHeader title="알림" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 8 }}>
        <View style={styles.group}>
          {rows.map((row, i) => (
            <View key={row.key} style={[styles.row, i > 0 && styles.divider]}>
              <View style={{ flex: 1 }}>
                <Text style={text('medium', 15, 22)}>{row.label}</Text>
                <Text style={text('regular', 12.5, 18, colors.gray)}>{row.note}</Text>
              </View>
              <Switch
                accessibilityLabel={`${row.label} 알림`}
                value={data.notify[row.key]}
                onValueChange={(on) => change(row.key, on)}
                trackColor={{ true: ON, false: OFF }}
                ios_backgroundColor={OFF}
                thumbColor={colors.white}
                // 웹은 켜졌을 때 손잡이 색을 따로 정한다
                {...({ activeThumbColor: colors.white } as object)}
              />
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' },
  row: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
});
