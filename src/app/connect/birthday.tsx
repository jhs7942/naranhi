import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ConnectLayout, OutlineButton, PrimaryButton } from '@/components/connect/ConnectLayout';
import { DateWheel } from '@/components/connect/DateWheel';
import { useToast } from '@/components/Toast';
import { Icon } from '@/components/ui';
import { useRepositories } from '@/data/DataProvider';
import { parse, today } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

/** 휠이 처음 가리키는 날 */
const DEFAULT = '2000-01-01';
const MIN_YEAR = 1920;

/** 커플 연결 1 · 내 생일. 여기서 초대하는 사람과 초대받은 사람의 길이 나뉜다 */
export default function BirthdayScreen() {
  const repos = useRepositories();
  const toast = useToast();
  const [value, setValue] = useState(DEFAULT);

  // 전에 넣은 생일이 있으면 보여 준다. 그사이 사용자가 휠을 움직였으면 그대로 둔다
  useEffect(() => {
    repos.couple
      .getMyBirthday()
      .then((saved) => {
        if (saved) setValue((current) => (current === DEFAULT ? saved : current));
      })
      .catch(() => undefined);
  }, [repos]);

  const next = async (to: '/connect/start-date' | '/connect/code') => {
    try {
      await repos.couple.setBirthday(value);
      router.push(to);
    } catch {
      toast('저장하지 못했어요. 다시 시도해 주세요.');
    }
  };

  const d = parse(value);
  return (
    <ConnectLayout
      header="함께 쓰기"
      title="생일도 같이 챙겨요"
      subtitle={'생일을 알려주세요.\n나중에 설정에서 바꿀 수 있어요.'}
      onBack={router.canGoBack() ? () => router.back() : undefined}
      footer={
        <>
          <PrimaryButton label="다음" onPress={() => next('/connect/start-date')} />
          {/* 초대받은 사람은 처음 만난 날을 건너뛴다. 초대한 사람이 정한 날짜를 쓴다 */}
          <OutlineButton label="초대 코드를 받았어요" onPress={() => next('/connect/code')} />
        </>
      }>
      <View style={{ paddingTop: 34 }}>
        <DateWheel value={value} minYear={MIN_YEAR} max={today()} onChange={setValue} />
      </View>
      <View style={styles.summary}>
        <Icon name="calendarSm" size={17} tint={colors.text2} />
        <Text style={text('regular', 13, 22, colors.text2, { flex: 1 })}>
          {d.getFullYear()}년 {d.getMonth() + 1}월 {d.getDate()}일
        </Text>
        <Text style={text('regular', 11, 22, colors.gray)}>양력</Text>
      </View>
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 22 },
});
