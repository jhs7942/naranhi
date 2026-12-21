import { useState } from 'react';

import { useRepositories } from '@/data/DataProvider';
import type { Couple, DiaryEntry, Photo } from '@/data/types';
import { isCaptionLocked } from '@/lib/caption';
import { colors } from '@/theme/tokens';
import { BottomPanel, PanelRow, PanelTextButton } from './BottomPanel';
import { useToast } from './Toast';

type Props = {
  entry: DiaryEntry;
  body?: string;
  photos: Photo[];
  couple: Couple;
  onClose: () => void;
  onSaved: () => void;
};

export function EntryPhotoRemovalPanel({ entry, body, photos, couple, onClose, onSaved }: Props) {
  const repos = useRepositories();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  // 저장소가 실제로 지울 수 있는 사진과 같은 규칙으로 고른다
  const deletable = photos.filter((p) => !isCaptionLocked(p, couple.meId, couple.members));
  const protectedCount = photos.length - deletable.length;
  const close = () => {
    if (!saving) onClose();
  };

  const save = async (deleteFromAlbum: boolean) => {
    if (saving || entry.authorId !== couple.meId) return;
    setSaving(true);
    try {
      await repos.diary.updateEntry(entry.id, body === entry.body ? undefined : body, photos.map((p) => p.id));
    } catch {
      setSaving(false);
      toast('저장하지 못했어요. 다시 시도해 주세요.');
      return;
    }
    if (deleteFromAlbum) {
      // 기기 사진 목록을 덮어쓰지 않도록 한 장씩 처리한다.
      let failed = 0;
      for (const photo of deletable) {
        try {
          await repos.photos.deletePhoto(photo.id);
        } catch {
          failed++;
        }
      }
      if (failed) toast(`일기에서는 뺐지만 사진첩에서 ${failed}장을 삭제하지 못했어요.`);
    }
    onSaved();
  };

  return (
    <BottomPanel
      visible
      title={deletable.length ? `사진 ${photos.length}장을 사진첩에서도 삭제할까요?` : '일기에서만 사진을 뺄까요?'}
      message={[
        protectedCount ? `상대가 한 줄을 남긴 사진 ${protectedCount}장은 사진첩에 남아요.` : '',
        deletable.length ? '둘의 사진첩에서 삭제하면 되돌릴 수 없어요.' : '',
      ].filter(Boolean).join('\n')}
      onClose={close}>
      <PanelRow label="일기에서만 빼기" note="사진첩에 남겨요" onPress={() => save(false)} />
      {deletable.length ? (
        <PanelRow label="사진첩에서도 삭제" color={colors.danger} note={protectedCount ? `${deletable.length}장` : undefined} onPress={() => save(true)} />
      ) : null}
      <PanelTextButton label={saving ? '저장 중…' : '취소'} onPress={close} />
    </BottomPanel>
  );
}
