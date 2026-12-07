import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ConnectLayout, PrimaryButton } from '@/components/connect/ConnectLayout';
import { DateWheel, type WheelDate } from '@/components/connect/DateWheel';
import { Icon } from '@/components/ui';
import { useRepositories } from '@/data/DataProvider';
import { dayCount, parse, toKey, today, weekday } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

/** 커플 연결 · 3 처음 만난 날 (32:2) */
export default function StartDateScreen() {
  const repos = useRepositories();
  const now = today();
  const [value, setValue] = useState<WheelDate>(() => {
    const d = parse(now);
    return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
  });
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const picked = toKey(new Date(value.year, value.month - 1, value.day));
  // 앞날은 고를 수 없다. 넘어가면 오늘로 되돌린다
  const change = (next: WheelDate) => {
    const key = toKey(new Date(next.year, next.month - 1, next.day));
    if (key <= now) return setValue(next);
    const d = parse(now);
    setValue({ year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() });
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setFailed(false);
    try {
      await repos.couple.setStartDate(picked);
      router.replace('/connect/invite');
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <ConnectLayout
      step={2}
      title="우리가 처음 만난 날"
      subtitle="홈의 함께한 날수와 기념일 알림이 이 날짜로 계산돼요."
      onBack={router.canGoBack() ? () => router.back() : undefined}
      footer={
        <>
          {failed ? <Text style={text('regular', 12.5, 18, colors.red, { textAlign: 'center', paddingBottom: 8 })}>저장하지 못했어요. 다시 시도해 주세요.</Text> : null}
          <PrimaryButton label="이 날짜로 시작하기" disabled={saving} onPress={save} />
        </>
      }>
      <View style={styles.dateRow}>
        <Icon name="calendarEmoji" size={24} />
        <Text style={text('bold', 16, 22.4)}>
          {value.year}년 {value.month}월 {value.day}일 {weekday(picked)}요일
        </Text>
      </View>
      <View style={{ paddingTop: 12 }}>
        <DateWheel value={value} maxYear={parse(now).getFullYear()} onChange={change} />
      </View>
      <View style={styles.count}>
        <Text style={text('regular', 13, 18.2, colors.text2)}>오늘은</Text>
        <Text style={text('bold', 16, 22.4)}>{dayCount(picked, now)}일째</Text>
      </View>
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  dateRow: { marginTop: 24, paddingHorizontal: 16, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', gap: 10 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 14 },
});
