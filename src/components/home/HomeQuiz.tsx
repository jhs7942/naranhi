import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Question } from '@/components/quiz/Question';
import { Result } from '@/components/quiz/Result';
import { useToast } from '@/components/Toast';
import { useRepositories } from '@/data/DataProvider';
import type { DateKey, QuizAnswer } from '@/data/types';
import type { QuizQuestion, QuizRecords } from '@/lib/quiz';
import { colors, text } from '@/theme/tokens';

/** 홈에서 푸는 오늘의 퀴즈. 답을 고르면 그 자리에서 채점하고, 다 풀면 결과를 보여 준다 */
export function HomeQuiz({ day, records, answers, remaining, onAnswered, onFailed, onSkip, onClose }: {
  day: DateKey;
  records: QuizRecords;
  answers: QuizAnswer[];
  remaining: QuizQuestion[];
  onAnswered: (answer: QuizAnswer) => void;
  /** 그사이 날이 바뀌었거나 상대가 기록을 지웠을 수 있다. 문제를 다시 불러온다 */
  onFailed: () => void;
  /** 채점이 안 될 때 퀴즈를 미루고 추억을 본다 */
  onSkip: () => void;
  /** 결과를 접고 추억을 본다 */
  onClose: () => void;
}) {
  const repos = useRepositories();
  const toast = useToast();
  const [busyPick, setBusyPick] = useState<string>();
  const [failed, setFailed] = useState(false);
  // 방금 채점한 문제. '다음 문제'를 누를 때까지 남아 있는다
  const [graded, setGraded] = useState<{ question: QuizQuestion; answer: QuizAnswer }>();
  const question = graded?.question ?? remaining[0];

  const pick = async (choice: string) => {
    setBusyPick(choice);
    try {
      const answer = await repos.quiz.answer(day, question.key, choice);
      setGraded({ question, answer });
      setFailed(false);
      onAnswered(answer);
    } catch {
      toast('채점하지 못했어요. 다시 시도해 주세요.');
      setFailed(true);
      onFailed();
    } finally {
      setBusyPick(undefined);
    }
  };

  return (
    <>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={text('bold', 15, 23, colors.note.cream)}>
          오늘의 퀴즈
        </Text>
        {failed && !busyPick ? (
          <Pressable accessibilityRole="button" hitSlop={12} onPress={onSkip}>
            <Text style={text('medium', 14, 21, colors.note.cream, { textDecorationLine: 'underline' })}>추억 먼저 보기</Text>
          </Pressable>
        ) : question ? (
          <Text style={text('mono', 13, 20, colors.note.creamDim)}>
            {graded ? answers.length : answers.length + 1}/{answers.length + remaining.length}
          </Text>
        ) : null}
      </View>
      {question ? (
        <Question key={question.key} question={question} answer={graded?.answer} busyPick={busyPick} onPick={pick} next={remaining.length ? '다음 문제' : '결과 보기'} onNext={() => setGraded(undefined)} />
      ) : (
        <Result answers={answers} records={records} day={day} onClose={onClose} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  head: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 28 },
});
