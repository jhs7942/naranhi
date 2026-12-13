import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { SheetButtons, SheetInput, SheetScreen, SheetTitle } from '@/components/Sheet';
import { useQuery, useRepositories } from '@/data/DataProvider';
import { MAX_CAPTION, type MemberId, type Photo } from '@/data/types';
import { colors, text } from '@/theme/tokens';

/**
 * 사진 한줄쓰기 바텀시트 (피그마 '사진첩 7 · 한줄쓰기', '사진첩 9 · 한 줄 수정').
 * 홈의 '글쓰기'에서 연다. 4단계에서 사진첩의 사진 크게 보기도 이 화면을 쓴다.
 */
export default function PhotoCaptionScreen() {
  const { photoId } = useLocalSearchParams<{ photoId: string }>();
  const { data } = useQuery(async (r) => {
    const [couple, photo] = await Promise.all([r.couple.getCouple(), r.photos.getPhoto(photoId)]);
    return { meId: couple.meId, photo };
  }, [photoId]);

  return (
    <SheetScreen>
      {/* 불러온 글귀로 입력 초깃값을 정하므로, 데이터가 온 뒤에 폼을 그린다 */}
      {data?.photo ? <CaptionForm photo={data.photo} meId={data.meId} /> : null}
    </SheetScreen>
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
    <View>
      <SheetTitle>{photo.caption ? '한 줄 수정' : '한줄쓰기'}</SheetTitle>
      <View style={{ marginTop: 16, marginBottom: 18 }}>
        <SheetInput
          value={value}
          onChangeText={setValue}
          max={MAX_CAPTION}
          placeholder="이 사진에 한 줄을 남겨주세요"
          accessibilityLabel="사진에 남길 한 줄"
          autoFocus
          returnKeyType="done"
          onSubmitEditing={save}
          style={text('regular', 15)}
        />
        {failed ? <Text style={text('regular', 12, 18, colors.red, { marginTop: 8 })}>저장하지 못했어요. 다시 시도해주세요.</Text> : null}
      </View>
      <SheetButtons canSave={canSave} onSave={save} />
    </View>
  );
}
