import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, IconButton } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import { fmt, today } from '@/lib/date';
import { colors, text } from '@/theme/tokens';

/** 작성기 (2:2 오버레이). 로컬에 먼저 저장 → 동기화는 나중에 */
export default function ComposeScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const date = params.date ?? today();
  const repos = useRepositories();
  const { data: couple } = useQuery((r) => r.couple.getCouple());
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);
  const canSave = body.trim().length > 0 && !saving && !!couple;

  const save = async () => {
    if (!canSave || !couple) return;
    setSaving(true);
    try {
      await repos.diary.createEntry({ date, authorId: couple.meId, body: body.trim() });
      router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.headerSide}>
            <Text style={text('regular', 16, 22.4)}>닫기</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="날짜 바꾸기" style={styles.dateButton}>
            <Text style={text('bold', 16, 19.2, colors.ink, { textAlign: 'center' })}>
              {date === today() ? '오늘 · ' : ''}
              {fmt.monthDayW(date)}
            </Text>
            <Icon name="chevronDown" size={14} />
          </Pressable>
          <View style={styles.headerSide} />
        </View>

        <View style={styles.editor}>
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder="오늘은 어땠어요?"
            placeholderTextColor={colors.gray}
            multiline
            autoFocus
            textAlignVertical="top"
            style={[text('batang', 18, 32.4), styles.input]}
          />
        </View>

        <View style={styles.toolbar}>
          {/* TODO: expo-image-picker로 사진 첨부 */}
          <IconButton icon="photoAttach" label="사진 첨부" onPress={() => {}} />
          <View style={{ flex: 1 }} />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSave }}
            disabled={!canSave}
            onPress={save}
            style={[styles.saveButton, canSave && { backgroundColor: colors.ink }]}>
            <Text style={text('bold', 15, 21, canSave ? colors.white : colors.gray)}>남기기</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  headerSide: { flex: 1, minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  dateButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 10 },
  editor: { flex: 1, paddingTop: 8, paddingHorizontal: 22, paddingBottom: 24 },
  input: { flex: 1, minHeight: 120, padding: 2, outlineStyle: 'none' } as object,
  toolbar: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 4, paddingRight: 12, borderTopWidth: 1, borderTopColor: colors.border },
  saveButton: { height: 40, paddingHorizontal: 18, borderRadius: 20, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
});
