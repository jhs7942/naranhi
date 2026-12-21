import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useRepositories } from '@/data/DataProvider';
import type { Photo, ScheduleEvent, WishItem, WishSubGoal } from '@/data/types';
import { fmt, today } from '@/lib/date';
import { completedWishDate } from '@/lib/wish';
import { colors, text } from '@/theme/tokens';
import { useToast } from './Toast';
import { Fab, Icon } from './ui';

export type WishTab = 'todo' | 'done';
/** 처음엔 3개만 보이고 'N개 더 보기'로 펼친다 (126:2) */
const INITIAL_VISIBLE = 3;
const subKey = (wishId: string, subGoalId: string) => `${wishId}/${subGoalId}`;

/** 기록 · 위시리스트 (126:2 기본, 131:119 이룬 것, 144:2 편집 모드) */
export function Wishlist({
  wishes,
  events,
  photos,
  query,
  tab,
  onChangeTab: setTab,
  onChanged,
}: {
  wishes: WishItem[];
  events: ScheduleEvent[];
  photos: Photo[];
  /** 찾는 말(소문자). 있으면 두 탭을 합쳐 그 말이 들어간 위시만 보여 준다 */
  query: string;
  tab: WishTab;
  onChangeTab: (tab: WishTab) => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const repos = useRepositories();
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pickedWishes, setPickedWishes] = useState<ReadonlySet<string>>(new Set());
  const [pickedSubs, setPickedSubs] = useState<ReadonlySet<string>>(new Set());

  const todayKey = today();
  const todo = useMemo(() => wishes.filter((w) => !w.done), [wishes]);
  const eventByWish = useMemo(() => {
    const m = new Map<string, ScheduleEvent>();
    events.forEach((e) => {
      if (e.wishId && !m.has(e.wishId)) m.set(e.wishId, e);
    });
    return m;
  }, [events]);
  const completed = useMemo(() => {
    const byWish = new Map<string, Photo[]>();
    for (const photo of photos) {
      if (!photo.wishId) continue;
      const group = byWish.get(photo.wishId);
      if (group) group.push(photo);
      else byWish.set(photo.wishId, [photo]);
    }
    const result = new Map<string, { date?: string; count: number }>();
    for (const wish of wishes) {
      if (!wish.done) continue;
      const group = byWish.get(wish.id);
      const date = completedWishDate(wish, todayKey, group?.[0], eventByWish.get(wish.id));
      result.set(wish.id, { date, count: group?.length ?? 0 });
    }
    return result;
  }, [wishes, photos, eventByWish, todayKey]);
  const done = useMemo(() => {
    const time = (w: WishItem) => w.doneAt ?? completed.get(w.id)?.date ?? '';
    return wishes.filter((w) => w.done).sort((a, b) => time(b).localeCompare(time(a)));
  }, [wishes, completed]);

  const matches = (w: WishItem) => [w.title, ...w.subGoals.map((s) => s.title)].some((t) => t.toLowerCase().includes(query));
  const list = query ? wishes.filter(matches) : tab === 'todo' ? todo : done;
  const visible = showAll || query || tab === 'done' ? list : list.slice(0, INITIAL_VISIBLE);
  const hiddenCount = list.length - visible.length;
  const percent = wishes.length === 0 ? 0 : Math.round((done.length / wishes.length) * 100);
  const pickedCount = pickedWishes.size + pickedSubs.size;

  const toggleIn = (set: ReadonlySet<string>, key: string) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  };
  /** 저장이 안 되면 알리고 화면은 그대로 둔다 */
  const run = async (action: () => Promise<void>) => {
    try {
      await action();
      onChanged();
      return true;
    } catch {
      toast('저장하지 못했어요. 다시 시도해 주세요.');
      return false;
    }
  };
  const leaveEdit = () => {
    setEditing(false);
    setPickedWishes(new Set());
    setPickedSubs(new Set());
  };
  const removePicked = async () => {
    if (pickedCount === 0) return;
    const subGoals = [...pickedSubs].map((k) => {
      const [wishId, subGoalId] = k.split('/');
      return { wishId, subGoalId };
    });
    if (await run(() => repos.wishlist.remove({ wishIds: [...pickedWishes], subGoals }))) leaveEdit();
  };
  const openWish = (id: string) => router.push({ pathname: '/wish/[id]', params: { id } });
  const openGoal = (wishId?: string) => router.push(wishId ? { pathname: '/wish-goal', params: { wishId } } : '/wish-goal');

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 88 }}>
        <View style={styles.progressWrap}>
          <View style={styles.progressCard}>
            <View style={styles.progressHead}>
              <Text style={text('bold', 15, 21)}>
                {wishes.length}개 중에서 {done.length}개를 이뤘어요!
              </Text>
              <Text style={text('bold', 13, 18, colors.gray)}>{percent}%</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${percent}%` }]} />
            </View>
          </View>
          <Icon name="wand" size={32} style={styles.wand} />
        </View>

        <View style={styles.tabRow}>
          <View accessibilityRole="tablist" style={styles.tabs}>
            <SubTab label="하고 싶은 것" count={todo.length} active={tab === 'todo'} onPress={() => setTab('todo')} />
            <SubTab label="이룬 것" count={done.length} active={tab === 'done'} onPress={() => setTab('done')} />
          </View>
          {editing ? null : (
            <Pressable accessibilityRole="button" onPress={() => setEditing(true)} hitSlop={8} style={styles.editButton}>
              <Text style={text('bold', 13, 18, colors.disabled)}>편집</Text>
            </Pressable>
          )}
        </View>

        {list.length === 0 ? <Text style={text('regular', 14, 23, colors.gray, { textAlign: 'center', paddingTop: 80 })}>{query ? '찾는 위시가 없어요' : tab === 'todo' ? '같이 하고 싶은 일을 적어볼까요?' : '아직 이룬 일이 없어요'}</Text> : null}
        {visible.map((wish, i) => (
          <WishGroup
            key={wish.id}
            wish={wish}
            first={i === 0}
            event={eventByWish.get(wish.id)}
            completed={completed.get(wish.id)}
            expanded={expanded.has(wish.id)}
            editing={editing}
            picked={pickedWishes.has(wish.id)}
            pickedSubs={pickedSubs}
            onToggleExpand={() => setExpanded((s) => toggleIn(s, wish.id))}
            onToggleDone={async () => {
              const saved = await run(() => repos.wishlist.toggleItem(wish.id));
              // 방금 이뤘으면 '이룬 뒤' 화면으로 축하한다
              if (saved && !wish.done) openWish(wish.id);
            }}
            onToggleSub={(sub) => run(() => repos.wishlist.toggleSubGoal(wish.id, sub.id))}
            onOpen={() => openWish(wish.id)}
            onPick={() => setPickedWishes((s) => toggleIn(s, wish.id))}
            onPickSub={(sub) => setPickedSubs((s) => toggleIn(s, subKey(wish.id, sub.id)))}
            onEdit={() => openGoal(wish.id)}
          />
        ))}

        {hiddenCount > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => setShowAll(true)} style={styles.more}>
            <Text style={text('medium', 12.5, 17.5, colors.gray)}>{hiddenCount}개 더 보기</Text>
            <Icon name="chevronMore" size={13} />
          </Pressable>
        ) : null}
      </ScrollView>

      {editing ? (
        <View style={styles.editBar}>
          <Pressable accessibilityRole="button" onPress={leaveEdit} style={[styles.editBarButton, { backgroundColor: colors.albumBg }]}>
            <Text style={text('bold', 15, 21)}>취소</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: pickedCount === 0 }}
            disabled={pickedCount === 0}
            onPress={removePicked}
            style={[styles.editBarButton, { backgroundColor: colors.redSoft, gap: 6 }, pickedCount === 0 && { opacity: 0.5 }]}>
            <Icon name="trashRed" size={16} />
            <Text style={text('bold', 15, 21, colors.red)}>{pickedCount > 0 ? `삭제 ${pickedCount}` : '삭제'}</Text>
          </Pressable>
        </View>
      ) : tab === 'todo' ? (
        <Fab icon="plusFab" iconSize={26} label="위시 추가" onPress={() => openGoal()} />
      ) : null}
    </View>
  );
}

function SubTab({ label, count, active, onPress }: { label: string; count: number; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.tab, active && { borderBottomColor: colors.ink }]}>
      <Text style={text('bold', 15, 21, active ? colors.ink : colors.gray)}>{label}</Text>
      <Text style={text('bold', 15, 21, active ? colors.ink : colors.checkbox)}>{count}</Text>
    </Pressable>
  );
}

function WishGroup({
  wish,
  first,
  event,
  completed,
  expanded,
  editing,
  picked,
  pickedSubs,
  onToggleExpand,
  onToggleDone,
  onToggleSub,
  onPick,
  onPickSub,
  onOpen,
  onEdit,
}: {
  wish: WishItem;
  first: boolean;
  event?: ScheduleEvent;
  completed?: { date?: string; count: number };
  expanded: boolean;
  editing: boolean;
  picked: boolean;
  pickedSubs: ReadonlySet<string>;
  onToggleExpand: () => void;
  onToggleDone: () => void;
  onToggleSub: (sub: WishSubGoal) => void;
  onPick: () => void;
  onPickSub: (sub: WishSubGoal) => void;
  /** 목표 상세(이뤘으면 이룬 뒤) 열기 */
  onOpen: () => void;
  onEdit: () => void;
}) {
  const hasSubs = wish.subGoals.length > 0;
  // 편집 모드에서는 하위 목표도 고를 수 있게 늘 펼친다
  const open = hasSubs && (expanded || editing);
  return (
    <View style={!first && styles.groupDivider}>
      <View style={[styles.wishRow, editing && styles.wishRowEditing, picked && { backgroundColor: colors.redSoft }, open && !editing && { paddingBottom: 6 }]}>
        <Checkbox size={22} checked={wish.done} dimmed={editing} label={`${wish.title} ${wish.done ? '이룸 취소' : '이룸'}`} onPress={editing ? onPick : onToggleDone} />
        <Pressable
          accessibilityRole="button"
          accessibilityState={editing ? { selected: picked } : undefined}
          onPress={editing ? onPick : onOpen}
          style={styles.wishMain}>
          <View style={styles.wishText}>
            <Text style={text('batang', 15.5, 22, wish.done ? colors.doneText : colors.ink, wish.done ? styles.strike : undefined)}>{wish.title}</Text>
            {completed?.date ? (
              <Text style={text('regular', 12, 17, colors.gray)}>
                {fmt.fullDay(completed.date)}{completed.count ? `  ·  사진 ${completed.count}장` : ''}
              </Text>
            ) : event ? (
              <View style={styles.chip}>
                <Text style={text('bold', 10.5, 15, colors.do.fg)}>{fmt.dotRange(event.date, event.endDate)}</Text>
              </View>
            ) : null}
          </View>
        </Pressable>
        {!editing && hasSubs ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${wish.title} 하위 목표`} accessibilityState={{ expanded: open }} hitSlop={12} onPress={onToggleExpand} style={styles.box24}>
            <Icon name="chevronDown18" size={18} style={open ? { transform: [{ rotate: '180deg' }] } : undefined} />
          </Pressable>
        ) : null}
        {editing ? <PencilButton label={`${wish.title} 수정`} onPress={onEdit} /> : null}
      </View>

      {open ? (
        <View style={styles.subList}>
          <View style={styles.guide} />
          {wish.subGoals.map((sub) => {
            const subPicked = pickedSubs.has(subKey(wish.id, sub.id));
            const color = sub.link ? (sub.done ? colors.doneLink : colors.do.fg) : sub.done ? colors.doneText : colors.ink;
            return (
              <View key={sub.id} style={[styles.subRow, subPicked && { backgroundColor: colors.redSoft, borderRadius: 8 }]}>
                <Checkbox size={18} checked={sub.done} dimmed={editing} label={`${sub.title} ${sub.done ? '완료 취소' : '완료'}`} onPress={editing ? () => onPickSub(sub) : () => onToggleSub(sub)} />
                <Pressable
                  accessibilityRole={editing ? 'button' : sub.link ? 'link' : undefined}
                  accessibilityState={editing ? { selected: subPicked } : undefined}
                  disabled={!editing && !sub.link}
                  onPress={editing ? () => onPickSub(sub) : () => Linking.openURL(sub.link as string)}
                  style={styles.subText}>
                  <Text numberOfLines={1} style={[text('batang', 14.5, 20, color, sub.done ? styles.strike : undefined), { flexShrink: 1 }]}>
                    {sub.title}
                  </Text>
                  {sub.link ? <Icon name={sub.done ? 'linkMuted' : 'linkBlue'} size={14} /> : null}
                </Pressable>
                {editing ? <PencilButton label={`${sub.title} 수정`} onPress={onEdit} /> : null}
              </View>
            );
          })}
          {/* 이룬 위시와 편집 모드에서는 하위 목표를 더 붙이지 않는다 (131:119, 144:2) */}
          {editing || wish.done ? null : (
            <Pressable accessibilityRole="button" onPress={onEdit} style={styles.addSub}>
              <Icon name="plusGray" size={18} />
              <Text style={text('medium', 13, 18, colors.gray)}>하위 목표 추가</Text>
            </Pressable>
          )}
        </View>
      ) : null}
    </View>
  );
}

function Checkbox({ size, checked, dimmed, label, onPress }: { size: 18 | 22; checked: boolean; dimmed: boolean; label: string; onPress: () => void }) {
  const big = size === 22;
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label} onPress={onPress} hitSlop={10}>
      <View
        style={[
          styles.checkbox,
          { width: size, height: size, borderRadius: big ? 7 : 5 },
          checked ? { backgroundColor: colors.ink } : { borderWidth: 1.5, borderColor: colors.checkbox },
          dimmed && { opacity: 0.35 },
        ]}>
        {checked ? <Icon name={big ? 'checkWish' : 'checkWhite'} size={big ? 14 : 11.2} /> : null}
      </View>
    </Pressable>
  );
}

function PencilButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={10} style={styles.box24}>
      <Icon name="pencilSm" size={16} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  progressWrap: { paddingTop: 12, paddingBottom: 10, paddingHorizontal: 20 },
  progressCard: { backgroundColor: colors.albumBg, borderRadius: 14, paddingTop: 16, paddingBottom: 14, paddingHorizontal: 16, gap: 10 },
  progressHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.ink },
  // 피그마 156:2: 카드 왼쪽 위 모서리에 걸친 요술봉 (뒤집어서 살짝 기울임)
  wand: { position: 'absolute', left: 20, top: 3, transform: [{ rotate: '-177.08deg' }, { scaleY: -1 }] },
  tabRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 6, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: colors.border },
  tabs: { flexDirection: 'row', gap: 22 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingTop: 10, paddingBottom: 9, paddingHorizontal: 1, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  editButton: { paddingLeft: 8, paddingRight: 10, paddingVertical: 5, borderRadius: 8 },
  groupDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  wishRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 12 },
  wishRowEditing: { marginHorizontal: 8, marginVertical: 4, paddingHorizontal: 12, borderRadius: 12 },
  wishMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  wishText: { flex: 1, alignItems: 'flex-start', gap: 3 },
  strike: { textDecorationLine: 'line-through' },
  chip: { backgroundColor: colors.do.bg, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  box24: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  subList: { paddingLeft: 54, paddingRight: 20, paddingBottom: 10 },
  guide: { position: 'absolute', left: 30.25, top: 8, bottom: 12, width: 1.5, backgroundColor: colors.border },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, paddingVertical: 5 },
  subText: { flex: 1, minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: 4 },
  addSub: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 8, paddingBottom: 4 },
  checkbox: { alignItems: 'center', justifyContent: 'center' },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 10, paddingHorizontal: 20, borderTopWidth: 1, borderTopColor: colors.border },
  editBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 7, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.white },
  editBarButton: { flex: 1, height: 44, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
});
