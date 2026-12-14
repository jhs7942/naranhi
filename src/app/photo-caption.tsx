import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAndroidKeyboardLift } from '@/components/Sheet';
import { useQuery, useRepositories } from '@/data/DataProvider';
import { MAX_CAPTION, type MemberId, type Photo } from '@/data/types';
import { text } from '@/theme/tokens';

/**
 * 사진 한줄쓰기 (피그마 '사진첩 7 · 한줄쓰기', '사진첩 9 · 한 줄 수정').
 * 홈의 '글쓰기'와 사진 크게 보기에서 연다.
 * 흰 바텀시트 없이, 어둡게 깔린 화면 위에 흰 손글씨로 바로 쓰는 모양이다 (2026-12-14 사용자 요청: 시트가 안 예쁨).
 * 위 왼쪽 '취소', 오른쪽 '저장'. 빈 곳을 눌러도 닫힌다.
 */
export default function PhotoCaptionScreen() {
  const { photoId } = useLocalSearchParams<{ photoId: string }>();
  const { data } = useQuery(async (r) => {
    const [couple, photo] = await Promise.all([r.couple.getCouple(), r.photos.getPhoto(photoId)]);
    return { meId: couple.meId, photo };
  }, [photoId]);

  const insets = useSafeAreaInsets();
  const dim = useRef<ComponentRef<typeof View>>(null);
  // 안드로이드: 키보드가 가리는 만큼 아래를 비워, 쓰는 글이 늘 키보드 위 가운데에 오게 한다
  const androidLift = useAndroidKeyboardLift(dim);

  return (
    <View ref={dim} style={[styles.dim, { paddingTop: insets.top, paddingBottom: Math.max(androidLift, insets.bottom) }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={() => router.back()} style={StyleSheet.absoluteFill} />
      {/* 불러온 글귀로 입력 초깃값을 정하므로, 데이터가 온 뒤에 폼을 그린다 */}
      {data?.photo ? <CaptionForm photo={data.photo} meId={data.meId} /> : null}
    </View>
  );
}

function CaptionForm({ photo, meId }: { photo: Photo; meId: MemberId }) {
  const repos = useRepositories();
  const [value, setValue] = useState(photo.caption ?? '');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const canSave = value.trim().length > 0 && !saving;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setFailed(false);
    try {
      await repos.photos.setCaption(photo.id, value.trim(), meId);
      router.back();
    } catch {
      // 쓴 글은 그대로 두고 다시 저장할 수 있게 한다
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    // box-none: 글자·버튼이 없는 빈 곳을 누르면 뒤의 '닫기'가 눌린다
    <Animated.View entering={FadeIn.duration(220)} style={styles.form} pointerEvents="box-none">
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={12}>
          <Text style={text('medium', 16, 22, 'rgba(255,255,255,0.85)')}>취소</Text>
        </Pressable>
        <Text style={text('bold', 16, 22, '#ffffff')}>{photo.caption ? '한 줄 수정' : '한줄쓰기'}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave }}
          disabled={!canSave}
          onPress={save}
          hitSlop={12}
          style={!canSave && { opacity: 0.35 }}>
          <Text style={text('bold', 16, 22, '#ffffff')}>{saving ? '저장 중…' : '저장'}</Text>
        </Pressable>
      </View>

      {/* 가운데: 흰 손글씨 입력 + 글자 수 */}
      <View style={styles.center} pointerEvents="box-none">
        <TextInput
          value={value}
          onChangeText={setValue}
          maxLength={MAX_CAPTION}
          placeholder="이 사진에 한 줄을 남겨주세요"
          placeholderTextColor="rgba(255,255,255,0.45)"
          accessibilityLabel="사진에 남길 한 줄"
          autoFocus
          multiline
          // 줄바꿈 대신 키보드의 완료로 저장한다 (한 줄 글귀)
          submitBehavior="submit"
          returnKeyType="done"
          onSubmitEditing={save}
          selectionColor="#ffffff"
          cursorColor="#ffffff"
          style={[text('pen', 32, 40, '#ffffff'), styles.input]}
        />
        <Text style={text('medium', 12, 16, 'rgba(255,255,255,0.6)', { marginTop: 10 })}>
          {value.length}/{MAX_CAPTION}
        </Text>
        {failed ? <Text style={text('regular', 13, 18, '#ffb4b4', { marginTop: 8 })}>저장하지 못했어요. 다시 시도해주세요.</Text> : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // 한줄쓰기는 흰 시트가 없어 글자가 잘 보이도록 시트 화면보다 조금 더 어둡게 깐다
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.62)' },
  form: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  input: { width: '100%', textAlign: 'center', padding: 0, outlineStyle: 'none' } as object,
});
