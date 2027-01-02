import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ConnectLayout, PrimaryButton } from '@/components/connect/ConnectLayout';
import { DateWheel } from '@/components/DateWheel';
import { DayTicket } from '@/components/paper';
import { useToast } from '@/components/Toast';
import { useRepositories } from '@/data/DataProvider';
import type { DateKey } from '@/data/types';
import { backOr } from '@/lib/connectFlow';
import { dayCount, parse, today, weekday } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

const MIN_YEAR = 1950;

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
      step={3}
      title="우리가 처음 만난 날"
      onBack={() => backOr('/connect/birthday')}
      footer={<PrimaryButton label="이 날짜로 할게요" busy={saving} onPress={save} />}>
      <View style={styles.date}>
        <Text style={text('numeral', 42, 54, colors.text, { letterSpacing: -1.5 })}>
          {d.getFullYear()}. {String(d.getMonth() + 1).padStart(2, '0')}. {String(d.getDate()).padStart(2, '0')}
        </Text>
        <Text style={text('regular', 12, 17, colors.gray, { paddingBottom: 10 })}>{weekday(value)}요일</Text>
      </View>
      <DateWheel value={value} minYear={MIN_YEAR} max={today()} onChange={setPicked} />
      <View style={styles.ticket}>
        <DayTicket dayNo={dayCount(value, today()) ?? 1} tilt={-3} />
      </View>
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  date: { flexDirection: 'row', alignItems: 'flex-end', gap: 9, paddingTop: 34, paddingBottom: 20 },
  ticket: { alignItems: 'flex-start', paddingTop: 22 },
});
