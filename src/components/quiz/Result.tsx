import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { PaperCard } from '@/components/paper';
import { useQuery } from '@/data/DataProvider';
import type { DateKey, QuizAnswer } from '@/data/types';
import { today, todayInKorea } from '@/lib/date';
import { questionOf, type QuizRecords } from '@/lib/quiz';
import { colors, text } from '@/theme/tokens';

/** 다 푼 뒤. 푼 문제를 누르면 그날 기록으로 가고, 오늘 쓴 글이 없으면 쓰러 갈 수 있다 */
export function Result({ answers, records, day, onClose }: { answers: QuizAnswer[]; records: QuizRecords; day: DateKey; /** 결과를 접고 추억을 본다 */ onClose: () => void }) {
  const { data: league } = useQuery((r) => r.league.getLeague());
  // 자정을 넘겼으면 리그의 '오늘'은 이 퀴즈의 날이 아니다
  const points = league?.status === 'joined' && todayInKorea() === day ? league.league.today.quiz : 0;
  const wroteToday = records.entries.some((e) => e.date === today() && e.authorId === records.couple.meId);
  return (
    <>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={text('bold', 26, 36, colors.text, { letterSpacing: -0.6 })}>
          {answers.length}문제 중 {answers.filter((a) => a.correct).length}문제 맞혔어요
        </Text>
        <Text style={text('regular', 14, 21, colors.text2, { minHeight: 21, paddingTop: 4 })}>{points > 0 ? `리그 점수 +${points}` : ''}</Text>
        <PaperCard style={styles.list}>
          {answers.map((answer, i) => {
            const question = questionOf(answer.question, records, day);
            const photo = question?.photo ?? question?.choices.find((c) => c.pick === question.answer)?.photo;
            return (
              <Pressable
                key={answer.question}
                accessibilityRole="button"
                accessibilityLabel={`${question?.summary ?? '지워진 기록'}, ${answer.correct ? '맞음' : '틀림'}`}
                disabled={!question}
                onPress={() => question && router.push({ pathname: '/record/[date]', params: { date: question.date } })}
                style={({ pressed }) => [styles.item, i > 0 && styles.divider, pressed && { opacity: 0.6 }]}>
                {photo ? (
                  <View style={styles.thumb}>
                    <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={photo.id} />
                  </View>
                ) : null}
                <Text numberOfLines={2} style={text('medium', 14.5, 21, question ? colors.ink : colors.inkSoft, { flex: 1 })}>
                  {question?.summary ?? '지워진 기록'}
                </Text>
                <Text style={text('bold', 13, 19, answer.correct ? colors.pen : colors.inkSoft)}>{answer.correct ? '맞음' : '틀림'}</Text>
              </Pressable>
            );
          })}
        </PaperCard>
      </ScrollView>
      <View style={styles.footer}>
        {wroteToday ? null : <Button label="오늘 이야기 남기기" onPress={() => router.push('/compose')} />}
        <Button label="추억 보기" tone={wroteToday ? 'cream' : 'plain'} onPress={onClose} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 28, paddingTop: 8, paddingBottom: 24 },
  footer: { gap: 10, paddingHorizontal: 28, paddingTop: 8, paddingBottom: 16 },
  list: { marginTop: 20, paddingHorizontal: 18, paddingVertical: 4 },
  item: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  thumb: { width: 38, height: 38, backgroundColor: colors.photoEmpty },
  divider: { borderTopWidth: 1, borderTopColor: colors.inkLine },
});
