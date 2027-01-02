import { router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/Button';
import { PaperCard } from '@/components/paper';
import { PhotoImage } from '@/components/PhotoImage';
import { Icon } from '@/components/ui';
import type { DateKey, Photo, QuizAnswer } from '@/data/types';
import { fmt } from '@/lib/date';
import type { QuizChoice, QuizQuestion } from '@/lib/quiz';
import { colors, text } from '@/theme/tokens';

/** 문제 하나. 답을 고르면 그 자리에서 채점 결과와 그날 기록으로 가는 길을 보여 준다 */
export function Question({ question, answer, busyPick, onPick, next, onNext }: { question: QuizQuestion; answer?: QuizAnswer; busyPick?: string; onPick: (pick: string) => void; next: string; onNext: () => void }) {
  const locked = !!answer || !!busyPick;
  const isPair = question.kind === 'photoFirst';
  // 낮은 화면에서는 간격을 줄여, 채점한 뒤에도 보기 네 개가 버튼에 가리지 않게 한다
  const low = useWindowDimensions().height < 700;
  return (
    <>
      <ScrollView contentContainerStyle={styles.body}>
        <Text accessibilityLiveRegion="polite" style={text('bold', 26, 36, colors.text, { letterSpacing: -0.6 })}>
          {!answer ? question.title : answer.correct ? '맞았어요' : '아니었어요'}
        </Text>
        {/* 답이 나올 때 아래가 밀리지 않게 자리를 비워 둔다 */}
        <View style={styles.detail}>
          {answer ? (
            <>
              <Text style={text('regular', 14, 21, colors.text2)}>{fmt.fullDay(question.date)}</Text>
              <Pressable accessibilityRole="button" hitSlop={12} onPress={() => openDay(question.date)} style={({ pressed }) => pressed && { opacity: 0.7 }}>
                <Text style={text('medium', 14, 21, colors.text, { textDecorationLine: 'underline' })}>그날 기록 보기</Text>
              </Pressable>
            </>
          ) : null}
        </View>

        {question.photo ? (
          <View style={[styles.photo, low && styles.photoLow]}>
            <Print photo={question.photo} />
          </View>
        ) : null}
        {question.entry ? (
          <PaperCard style={styles.entry}>
            <Text numberOfLines={9} style={text('batang', 15.5, 27, colors.ink)}>
              {question.entry.body}
            </Text>
          </PaperCard>
        ) : null}

        <View style={[styles.choices, isPair && styles.pair, low && styles.choicesLow, !question.photo && !question.entry && { paddingTop: 34 }]}>
          {question.choices.map((choice, i) => {
            const isAnswer = answer?.answer === choice.pick;
            const state = { busy: busyPick === choice.pick, right: isAnswer, missed: !!answer && answer.pick === choice.pick && !isAnswer, dim: answer ? !isAnswer : !!busyPick && busyPick !== choice.pick };
            return (
              <Pressable
                key={choice.pick}
                accessibilityRole="button"
                accessibilityLabel={choiceLabel(choice, i, answer)}
                accessibilityState={{ disabled: locked, busy: busyPick === choice.pick }}
                disabled={locked}
                onPress={() => onPick(choice.pick)}
                style={({ pressed }) => [isPair ? styles.half : question.kind === 'photoMonth' || question.kind === 'entryAuthor' ? styles.short : styles.long, pressed && { opacity: 0.75 }]}>
                {choice.photo ? <PhotoChoice photo={choice.photo} date={answer ? choice.date : undefined} tilt={i ? 1.5 : -1.5} {...state} /> : <TextChoice choice={choice} isMonth={question.kind === 'photoMonth'} showDate={!!answer} low={low} {...state} />}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      {answer ? (
        <View style={styles.footer}>
          <Button label={next} onPress={onNext} />
        </View>
      ) : null}
    </>
  );
}

const openDay = (date: DateKey) => router.push({ pathname: '/record/[date]', params: { date } });

function choiceLabel(choice: QuizChoice, index: number, answer?: QuizAnswer): string {
  const name = choice.photo ? `${index + 1}번째 사진` : choice.label;
  if (!answer) return name;
  return [name, answer.answer === choice.pick && '정답', answer.pick === choice.pick && '내가 고른 답'].filter(Boolean).join(', ');
}

interface ChoiceState {
  /** 골라서 채점을 기다리는 중 */
  busy: boolean;
  /** 정답 */
  right: boolean;
  /** 내가 골랐지만 틀린 답 */
  missed: boolean;
  dim: boolean;
}

function TextChoice({ choice, isMonth, showDate, low, busy, right, missed, dim }: ChoiceState & { choice: QuizChoice; isMonth: boolean; showDate: boolean; low: boolean }) {
  const note = isMonth ? choice.pick.slice(0, 4) : showDate && choice.date ? fmt.dotFull(choice.date) : undefined;
  return (
    <PaperCard style={[styles.choice, low && styles.choiceLow, dim && styles.dim]}>
      <Text numberOfLines={2} style={text('bold', isMonth ? 19 : 15.5, isMonth ? 26 : 22, colors.ink, { flex: 1, textDecorationLine: missed ? 'line-through' : 'none' })}>
        {choice.label}
      </Text>
      {note ? <Text style={text('mono', 11, 16, colors.inkSoft)}>{note}</Text> : null}
      {busy ? <ActivityIndicator size="small" color={colors.pen} /> : null}
      {right ? <Icon name="checkRadio" size={13} tint={colors.pen} /> : null}
    </PaperCard>
  );
}

function PhotoChoice({ photo, date, tilt, busy, right, missed, dim }: ChoiceState & { photo: Photo; date?: DateKey; tilt: number }) {
  return (
    <PaperCard tilt={tilt} style={[styles.photoChoice, dim && styles.dim]}>
      <View style={styles.crop}>
        <PhotoImage photo={photo} />
      </View>
      <View style={styles.photoDate}>
        {date ? <Text style={text('bold', 13, 19, colors.ink, { textDecorationLine: missed ? 'line-through' : 'none' })}>{fmt.dotFull(date)}</Text> : null}
        {busy ? <ActivityIndicator size="small" color={colors.pen} /> : null}
        {right ? <Icon name="checkRadio" size={12} tint={colors.pen} /> : null}
      </View>
    </PaperCard>
  );
}

/** 사진 원본 비율을 지킨 인화지. 너무 길거나 넓으면 가장자리를 자른다 */
function Print({ photo }: { photo: Photo }) {
  const { width, height } = useWindowDimensions();
  const ratio = Math.min(1.3, Math.max(0.8, photo.width / photo.height));
  // 작은 폰에서도 보기 네 개가 아래 버튼, 탭 바와 함께 보이게 한다
  const photoWidth = Math.min(width * 0.66, Math.min(height * 0.34, Math.max(110, height - 585)) * ratio);
  return (
    <PaperCard tilt={2} style={styles.print}>
      <PhotoImage photo={photo} width={photoWidth} height={photoWidth / ratio} />
    </PaperCard>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 28, paddingTop: 8, paddingBottom: 24 },
  detail: { minHeight: 21, flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  photo: { alignItems: 'center', paddingTop: 22, paddingBottom: 12 },
  photoLow: { paddingTop: 10, paddingBottom: 4 },
  print: { padding: 10, paddingBottom: 30 },
  entry: { marginTop: 22, paddingVertical: 20, paddingHorizontal: 20 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 24 },
  choicesLow: { gap: 8, paddingTop: 14 },
  pair: { gap: 14 },
  half: { flex: 1 },
  short: { flexGrow: 1, flexBasis: '45%' },
  long: { width: '100%' },
  choice: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 17, paddingVertical: 12 },
  choiceLow: { minHeight: 48, paddingVertical: 8 },
  dim: { opacity: 0.45 },
  photoChoice: { padding: 8 },
  crop: { width: '100%', aspectRatio: 0.8 },
  photoDate: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingTop: 6 },
  footer: { paddingHorizontal: 28, paddingTop: 8, paddingBottom: 16 },
});
