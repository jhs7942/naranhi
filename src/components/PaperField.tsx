import { StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { colors, text } from '@/theme/tokens';
import { PaperCard } from './paper';

/** 펜글씨로 적는 종이 입력칸 (닉네임, 내 이름, 삭제 확인). max가 있으면 글자 수를 보여 준다 */
export function PaperField({ label, note, max, tilt, value, cardStyle, ...props }: Omit<TextInputProps, 'value' | 'maxLength'> & { value: string; label?: string; note?: string; max?: number; tilt?: number; cardStyle?: StyleProp<ViewStyle> }) {
  return (
    <PaperCard tilt={tilt} style={[styles.card, cardStyle]}>
      {label || max ? (
        <View style={styles.head}>
          <Text style={text('regular', 11.5, 17, colors.inkSoft)}>{label}</Text>
          {max ? (
            <Text style={text('mono', 11, 17, colors.inkSoft)}>
              {Array.from(value).length} / {max}
            </Text>
          ) : null}
        </View>
      ) : null}
      <TextInput value={value} maxLength={max} placeholderTextColor="rgba(29,28,34,0.34)" selectionColor={colors.pen} style={[text('pen', 32, 40, colors.pen), styles.input]} {...props} />
      {note ? <Text style={text('regular', 11.5, 17, colors.inkSoft, { paddingTop: 9 })}>{note}</Text> : null}
    </PaperCard>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 20 },
  head: { flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 6 },
  // 웹에서는 자리를 정해 두지 않으면 종이 그림이 글자를 덮는다
  input: { position: 'relative', height: 50, padding: 0, borderBottomWidth: 1, borderBottomColor: 'rgba(36,82,200,0.45)', outlineStyle: 'none' } as object,
});
