import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { BigAvatar, ConnectLayout, PrimaryButton } from '@/components/connect/ConnectLayout';
import { Icon } from '@/components/ui';
import { useQuery } from '@/data/DataProvider';
import { dayCount, parse, today } from '@/lib/date';
import { colors, shadow, text } from '@/theme/tokens';

/** 커플 연결 · 5 연결 완료 (34:2) */
export default function DoneScreen() {
  const { data: couple } = useQuery((r) => r.couple.getCouple());
  const days = couple ? dayCount(couple.startDate, today()) : undefined;
  const start = couple?.startDate ? parse(couple.startDate) : undefined;

  return (
    <ConnectLayout footer={<PrimaryButton label="시작하기" onPress={() => router.replace('/')} />}>
      {couple ? (
        <>
          <View style={styles.hero}>
            <View style={styles.pair}>
              {couple.members.map((m) => (
                <BigAvatar key={m.id} memberId={m.id} initial={m.initial} />
              ))}
              <View style={styles.heart}>
                <Icon name="heartFilled" size={16} />
              </View>
            </View>
            <Text style={text('bold', 13, 18.2, colors.green, { paddingTop: 26, paddingBottom: 6 })}>연결됐어요</Text>
            <Text style={text('bold', 25, 33.75, colors.ink, { letterSpacing: -0.5, textAlign: 'center' })}>
              {`${couple.members.map((m) => m.name).join(' · ')}\n오늘부터 나란히`}
            </Text>
            {days !== undefined && start ? (
              <>
                <View style={styles.count}>
                  <Text style={text('bold', 56, 56, colors.ink, { letterSpacing: -1.68 })}>{days}</Text>
                  <Text style={text('bold', 20, 28, colors.ink, { marginLeft: 3 })}>일째</Text>
                </View>
                <Text style={text('regular', 14, 22.4, colors.text2, { paddingTop: 8 })}>
                  {start.getFullYear()}년 {start.getMonth() + 1}월 {start.getDate()}일부터
                </Text>
              </>
            ) : null}
          </View>
          <View style={styles.list}>
            <View style={styles.check}>
              <Icon name="checkWhite" size={14} />
            </View>
            <Text style={text('regular', 14, 21, colors.text2)}>연결 전에 쓴 기록을 함께 볼 수 있게 됐어요</Text>
          </View>
        </>
      ) : null}
    </ConnectLayout>
  );
}

const styles = StyleSheet.create({
  hero: { paddingTop: 24, alignItems: 'center' },
  pair: { flexDirection: 'row', gap: 24, alignItems: 'center' },
  heart: {
    position: 'absolute',
    left: 58,
    top: 14,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow('0px 2px 4px rgba(0,0,0,0.12)', 2),
  },
  count: { flexDirection: 'row', alignItems: 'flex-end', paddingTop: 18 },
  list: { marginTop: 34, backgroundColor: colors.surface, borderRadius: 16, padding: 16, flexDirection: 'row', gap: 10, alignItems: 'center' },
  check: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
});
