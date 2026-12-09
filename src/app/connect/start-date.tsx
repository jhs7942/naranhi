import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ConnectLayout, PrimaryButton } from '@/components/connect/ConnectLayout';
import { MonthCalendar } from '@/components/connect/MonthCalendar';
import { useToast } from '@/components/Toast';
import { useRepositories } from '@/data/DataProvider';
import type { DateKey } from '@/data/types';
import { backOr } from '@/lib/connectFlow';
import { parse, today, weekday } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

/** 커플 연결 2 · 처음 만난 날. 초대하는 사람만 거친다 */
export default function StartDateScreen() {
  const repos = useRepositories();
  const toast = useToast();
  /** 아직 고르지 않았으면 undefined. 그동안은 오늘을 보여 준다 */
  const [picked, setPicked] = useState<DateKey | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  // 전에 정한 날이 있으면 그 날부터 보여 준다
  useEffect(() => {
    repos.couple
      .getCouple()
      .then((couple) => setPicked((current) => current ?? couple.startDate))
      .catch(() => undefined);
  }, [repos]);

  const value = picked ?? today();
  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await repos.couple.setStartDate(value);
      router.push('/connect/invite');
    } catch {
      toast('저장하지 못했어요. 다시 시도해 주세요.');
    }
    setSaving(false);
  };

  const d = parse(value);
  return (
    <ConnectLayout
      header="함께 쓰기"
      title="우리가 처음 만난 날"
      subtitle="이날부터 함께한 날을 세어둘게요."
      onBack={() => backOr('/connect/birthday')}
      footer={<PrimaryButton label="이 날짜로 할게요" disabled={saving} onPress={save} />}>
      <View style={styles.card}>
        <Text style={text('regular', 11, 16, colors.gray)}>처음 만난 날</Text>
        <View style={styles.date}>
          <Text style={text('bold', 18, 27)}>
            {d.getFullYear()}년 {d.getMonth() + 1}월 {d.getDate()}일
          </Text>
          <Text style={text('regular', 12, 23, colors.gray)}>{weekday(value)}요일</Text>
        </View>
      </View>
      <View style={{ paddingTop: 20 }}>
        <MonthCalendar value={value} max={today()} onChange={setPicked} />
      </View>
      <Text style={text('regular', 11, 19, colors.gray, { paddingTop: 16 })}>정확히 기억나지 않으면 나중에 바꿔도 괜찮아요.</Text>
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 17, height: 90, borderRadius: 12, backgroundColor: colors.surface, paddingHorizontal: 18, justifyContent: 'center', gap: 4 },
  date: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
});
