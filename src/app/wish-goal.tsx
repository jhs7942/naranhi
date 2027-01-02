import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FieldLabel, SheetButtons, SheetInput, SheetScreen, SheetTitle } from '@/components/Sheet';
import { useToast } from '@/components/Toast';
import { Icon } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { WishItem } from '@/data/types';
import { colors, text } from '@/theme/tokens';

const MAX_TITLE = 40;

interface SubDraft {
  key: number;
  title: string;
  link: string;
}

/**
 * 기록 · 위시리스트 · 목표 추가 (134:2 바텀시트 135:2).
 * wishId가 있으면 그 위시(상위 목표)를 고치고 하위 목표를 덧붙인다. 없으면 새 위시를 만든다.
 */
export default function WishGoalScreen() {
  const { wishId } = useLocalSearchParams<{ wishId?: string }>();
  const { data } = useQuery(async (r) => {
    const [couple, wishes] = await Promise.all([r.couple.getCouple(), r.wishlist.listItems()]);
    return { meId: couple.meId, wish: wishes.find((w) => w.id === wishId) };
  }, [wishId]);

  return (
    <SheetScreen top={64}>
      {/* 불러온 값으로 입력 초깃값을 정하므로, 데이터가 온 뒤에 폼을 그린다 */}
      {data ? <GoalForm wish={data.wish} meId={data.meId} /> : null}
    </SheetScreen>
  );
}

function GoalForm({ wish, meId }: { wish?: WishItem; meId: WishItem['addedBy'] }) {
  const toast = useToast();
  const repos = useRepositories();
  const [title, setTitle] = useState(wish?.title ?? '');
  const [link, setLink] = useState(wish?.link ?? '');
  // 기존 위시에서 들어오면 하위 목표 한 칸을 미리 열어 둔다. 비워 두면 저장하지 않는다
  const [subs, setSubs] = useState<SubDraft[]>(wish ? [{ key: 1, title: '', link: '' }] : []);
  const [nextKey, setNextKey] = useState(2);
  const [saving, setSaving] = useState(false);

  const canSave = title.trim().length > 0 && subs.every((s) => s.title.trim().length > 0 || s.link.trim().length === 0) && !saving;
  const patch = (key: number, change: Partial<SubDraft>) => setSubs((list) => list.map((s) => (s.key === key ? { ...s, ...change } : s)));
  const addSub = () => {
    setSubs((list) => [...list, { key: nextKey, title: '', link: '' }]);
    setNextKey((k) => k + 1);
  };

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await repos.wishlist.saveGoal({
        wishId: wish?.id,
        title: title.trim(),
        link: link.trim() || undefined,
        addedBy: meId,
        newSubGoals: subs.filter((s) => s.title.trim()).map((s) => ({ title: s.title.trim(), link: s.link.trim() || undefined })),
      });
      router.back();
    } catch {
      toast('저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View>
      <SheetTitle>하고 싶은 것</SheetTitle>
      <View style={[styles.card, { marginTop: 10 }]}>
        <SheetInput value={title} onChangeText={setTitle} max={MAX_TITLE} placeholder="함께 하고 싶은 것" accessibilityLabel="하고 싶은 것" style={text('batang', 14.5, 20)} />
        <LinkField value={link} onChange={setLink} />
      </View>

      <View style={{ marginTop: 10 }}>
        <SheetTitle>준비할 것</SheetTitle>
      </View>
      {subs.map((sub, i) => (
        <View key={sub.key} style={[styles.card, { marginTop: i === 0 ? 14 : 10 }]}>
          <View style={styles.cardTop}>
            <View style={styles.numberRow}>
              <View style={styles.number}>
                <Text style={text('bold', 11.5, 14, colors.buttonInk)}>{i + 1}</Text>
              </View>
              <FieldLabel label="준비할 것" />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`준비할 것 ${i + 1} 삭제`}
              onPress={() => setSubs((list) => list.filter((s) => s.key !== sub.key))}
              hitSlop={10}
              style={styles.remove}>
              <Icon name="x" size={20} />
            </Pressable>
          </View>
          <SheetInput
            value={sub.title}
            onChangeText={(v) => patch(sub.key, { title: v })}
            max={MAX_TITLE}
            placeholder="준비할 것"
            accessibilityLabel={`준비할 것 ${i + 1}`}
            style={text('batang', 15, 22)}
          />
          <LinkField value={sub.link} onChange={(v) => patch(sub.key, { link: v })} />
        </View>
      ))}

      <Pressable accessibilityRole="button" onPress={addSub} style={styles.addSub}>
        <Icon name="plusSm" size={16} />
        <Text style={text('bold', 13.5, 19, colors.gray)}>준비할 것 추가</Text>
      </Pressable>

      <View style={{ marginTop: 41 }}>
        <SheetButtons canSave={canSave} onSave={save} />
      </View>
    </View>
  );
}

function LinkField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ gap: 8, paddingTop: 2 }}>
      <FieldLabel label="참고 링크" note="선택" />
      <SheetInput
        icon="linkInput"
        value={value}
        onChangeText={onChange}
        onClear={() => onChange('')}
        placeholder="https://"
        accessibilityLabel="참고 링크"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        style={text('regular', 14, 20)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingTop: 12, paddingBottom: 14, paddingHorizontal: 14, gap: 8 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  numberRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  number: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.button, alignItems: 'center', justifyContent: 'center' },
  remove: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  addSub: { marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12, borderWidth: 1.2, borderStyle: 'dashed', borderColor: colors.disabled },
});
