import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useRepositories } from '@/data/DataProvider';
import type { Photo, ScheduleEvent, WishItem, WishSubGoal } from '@/data/types';
import { fmt, today } from '@/lib/date';
import { completedWishDate } from '@/lib/wish';
import { colors, text } from '@/theme/tokens';
import { Button } from './Button';
import { PaperCard, useTabBarSpace } from './paper';
import { useToast } from './Toast';
import { Icon } from './ui';

export type WishTab = 'todo' | 'done';
/** 처음엔 5개만 보이고 'N개 더 보기'로 펼친다 */
const INITIAL_VISIBLE = 5;
const subKey = (wishId: string, subGoalId: string) => `${wishId}/${subGoalId}`;

/** 기록 · 위시리스트 (피그마 E1, E2). 위시마다 종이 한 장 */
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
  const bottomSpace = useTabBarSpace();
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
  const empty = wishes.length === 0;
  const recent = useMemo(() => done.flatMap((wish) => {
    const photo = photos.find((p) => p.wishId === wish.id);
    return photo ? [{ wish, photo }] : [];
  }).slice(0, 2), [done, photos]);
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
      <ScrollView contentContainerStyle={{ paddingBottom: editing ? 24 : bottomSpace }}>
        <View style={styles.summary}>
          <Text style={text('regular', 12, 17, colors.gray)}>함께 이룬 것</Text>
          <View style={styles.score} accessible accessibilityLabel={`${wishes.length}개 중 ${done.length}개를 이뤘어요`}>
            <Text style={text('numeral', 60, 68, colors.text, { letterSpacing: -2 })}>{done.length}</Text>
            <Text style={text('numeral', 24, 32, colors.text2, { paddingBottom: 8 })}> / {wishes.length}</Text>
          </View>
        </View>

        <View style={styles.tabRow}>
          <View accessibilityRole="tablist" style={styles.tabs}>
            <SubTab label="하고 싶은 것" count={todo.length} active={tab === 'todo'} onPress={() => setTab('todo')} />
            <SubTab label="이룬 것" count={done.length} active={tab === 'done'} onPress={() => setTab('done')} />
          </View>
          {editing || empty ? null : (
            <Pressable accessibilityRole="button" onPress={() => setEditing(true)} hitSlop={8} style={styles.editButton}>
              <Text style={text('regular', 13, 18, colors.gray)}>편집</Text>
            </Pressable>
          )}
        </View>

        {empty ? (
          <View>
            <PaperCard style={styles.ticket}>
              <View style={styles.stub}>
                <View style={styles.circle} />
                <Text style={text('mono', 9, 12, colors.skyInk)}>No.01</Text>
              </View>
              <View style={[styles.ticketBody, { flexDirection: 'row', alignItems: 'center' }]}>
                <Text style={text('regular', 15, 22, colors.inkSoft, { flex: 1 })}>둘이 해 보고 싶은 것</Text>
                <Pressable accessibilityRole="button" hitSlop={12} onPress={() => openGoal()} style={styles.write}>
                  <Text style={text('bold', 14, 20, colors.white)}>적기</Text>
                </Pressable>
              </View>
            </PaperCard>
            <Text style={text('regular', 13, 21, colors.gray, { textAlign: 'center', paddingTop: 18, paddingHorizontal: 30 })}>{'이루면 번호표가 그날의 사진에 붙어\n사진첩에 남아요.'}</Text>
          </View>
        ) : list.length === 0 ? <Text style={text('regular', 14, 23, colors.gray, { textAlign: 'center', paddingTop: 80 })}>{query ? '찾는 위시가 없어요' : tab === 'todo' ? '같이 하고 싶은 일을 적어볼까요?' : '아직 이룬 일이 없어요'}</Text> : null}
        {visible.map((wish) => (
          <WishGroup
            key={wish.id}
            wish={wish}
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

        {tab === 'todo' && !query && !editing && recent.length > 0 ? (
          <View style={styles.recent}>
            <Text style={text('regular', 12, 18, colors.gray)}>최근에 이룬 것 · 사진첩에도 함께 남아요</Text>
            <View style={styles.recentRow}>
              {recent.map(({ wish, photo }) => (
                <Pressable key={wish.id} accessibilityRole="button" accessibilityLabel={`이룬 것, ${wish.title}`} onPress={() => openWish(wish.id)} style={styles.recentCard}>
                  <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" />
                  <View style={styles.recentTitle}>
                    <Text numberOfLines={1} style={text('medium', 12, 17, colors.white)}>{wish.title}</Text>
                  </View>
                  <View style={styles.dateTag}>
                    <Text style={text('numeral', 14, 19, colors.skyInk)}>{fmt.dotMonthDay(completed.get(wish.id)?.date ?? photo.takenOn)}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      {editing ? (
        <View style={[styles.editBar, { paddingBottom: bottomSpace }]}>
          <Button label="취소" tone="plain" onPress={leaveEdit} style={{ flex: 1 }} />
          <Button label={pickedCount > 0 ? `삭제 ${pickedCount}` : '삭제'} tone="danger" disabled={pickedCount === 0} onPress={removePicked} style={{ flex: 1 }} />
        </View>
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
      style={[styles.tab, active && { borderBottomColor: colors.text }]}>
      <Text style={text(active ? 'bold' : 'regular', 14, 20, active ? colors.text : colors.gray)}>{label}</Text>
      <Text style={text('mono', 12, 20, active ? colors.text : colors.gray)}>{count}</Text>
    </Pressable>
  );
}

function WishGroup({
  wish,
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
  const doneSubs = wish.subGoals.filter((s) => s.done).length;
  // 다음에 할 작은 목표 하나를 펜글씨로 보여 준다
  const nextSub = wish.done ? undefined : wish.subGoals.find((s) => !s.done);
  return (
    <View style={styles.group}>
      <PaperCard style={[styles.ticket, picked && styles.ticketPicked]}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: editing ? picked : wish.done }}
          accessibilityLabel={editing ? `${wish.title} 고르기` : `${wish.title} ${wish.done ? '이룸 취소' : '이룸'}`}
          onPress={editing ? onPick : onToggleDone}
          style={styles.stub}>
          <View style={[styles.circle, (editing ? picked : wish.done) && { backgroundColor: editing ? colors.danger : colors.skyInk, borderWidth: 0 }]}>{(editing ? picked : wish.done) ? <Icon name="checkWhite" size={12} tint={colors.white} /> : null}</View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={editing ? { selected: picked } : undefined} onPress={editing ? onPick : onOpen} style={styles.ticketBody}>
          <View style={styles.ticketTop}>
            <Text numberOfLines={2} style={text('medium', 15.5, 22, colors.ink, { flex: 1 })}>{wish.title}</Text>
            {event && !wish.done ? <Text style={text('mono', 10.5, 16, colors.pen)}>{fmt.dotRange(event.date, event.endDate)} 일정</Text> : null}
          </View>
          {nextSub ? <Text numberOfLines={1} style={text('pen', 21.5, 26, colors.pen)}>{nextSub.title}</Text> : null}
          {completed?.date ? (
            <Text style={text('regular', 12, 17, colors.inkSoft)}>
              {fmt.fullDay(completed.date)}{completed.count ? `  ·  사진 ${completed.count}장` : ''}
            </Text>
          ) : null}
          {hasSubs && !wish.done ? (
            <View style={styles.progress}>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${(doneSubs / wish.subGoals.length) * 100}%` }]} />
              </View>
              <Text style={text('mono', 10, 14, colors.inkSoft)}>{doneSubs}/{wish.subGoals.length}</Text>
            </View>
          ) : null}
        </Pressable>
        {!editing && hasSubs ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${wish.title} 준비할 것`} accessibilityState={{ expanded: open }} onPress={onToggleExpand} style={styles.expand}>
            <Icon name="chevronDown18" size={18} tint={colors.inkSoft} style={open ? { transform: [{ rotate: '180deg' }] } : undefined} />
          </Pressable>
        ) : null}
        {editing ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${wish.title} 수정`} onPress={onEdit} style={styles.expand}>
            <Icon name="pencilSm" size={16} tint={colors.inkSoft} />
          </Pressable>
        ) : null}
      </PaperCard>

      {open ? (
        <View style={styles.subList}>
          <View style={styles.guide} />
          {wish.subGoals.map((sub) => {
            const subPicked = pickedSubs.has(subKey(wish.id, sub.id));
            const color = sub.link ? (sub.done ? colors.doneLink : colors.do.fg) : sub.done ? colors.doneText : colors.text;
            return (
              <View key={sub.id} style={[styles.subRow, subPicked && { backgroundColor: colors.redSoft, borderRadius: 8 }]}>
                <Checkbox checked={sub.done} dimmed={editing} label={`${sub.title} ${sub.done ? '완료 취소' : '완료'}`} onPress={editing ? () => onPickSub(sub) : () => onToggleSub(sub)} />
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
              <Text style={text('medium', 13, 18, colors.gray)}>준비할 것 추가</Text>
            </Pressable>
          )}
        </View>
      ) : null}
    </View>
  );
}

function Checkbox({ checked, dimmed, label, onPress }: { checked: boolean; dimmed: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label} onPress={onPress} hitSlop={10}>
      <View style={[styles.checkbox, checked ? { backgroundColor: colors.sky } : { borderWidth: 1.5, borderColor: colors.checkbox }, dimmed && { opacity: 0.35 }]}>{checked ? <Icon name="checkWhite" size={11} /> : null}</View>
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
  summary: { paddingTop: 6, paddingHorizontal: 20 },
  score: { flexDirection: 'row', alignItems: 'flex-end' },
  tabRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, paddingBottom: 12, paddingHorizontal: 20 },
  tabs: { flexDirection: 'row', gap: 22 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingTop: 10, paddingBottom: 9, paddingHorizontal: 1, borderBottomWidth: 1.5, borderBottomColor: 'transparent' },
  editButton: { paddingLeft: 8, paddingRight: 10, paddingVertical: 5, borderRadius: 8 },
  group: { marginBottom: 10 },
  ticket: { minHeight: 74, marginHorizontal: 16, flexDirection: 'row', alignItems: 'stretch' },
  ticketPicked: { boxShadow: `0px 0px 0px 2px ${colors.danger}` },
  stub: { width: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sky, borderTopLeftRadius: 2, borderBottomLeftRadius: 2, borderRightWidth: 1, borderStyle: 'dashed', borderColor: colors.skyLine },
  circle: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.4, borderColor: colors.skyInk, alignItems: 'center', justifyContent: 'center' },
  ticketBody: { flex: 1, justifyContent: 'center', gap: 3, paddingVertical: 12, paddingHorizontal: 14 },
  ticketTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 3 },
  track: { width: 110, height: 3, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(30,28,36,0.16)' },
  fill: { height: 3, backgroundColor: colors.pen },
  expand: { width: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  write: { height: 34, paddingHorizontal: 16, borderRadius: 17, justifyContent: 'center', backgroundColor: colors.pen },
  strike: { textDecorationLine: 'line-through' },
  recent: { paddingTop: 20, paddingHorizontal: 16, gap: 12 },
  recentRow: { flexDirection: 'row', gap: 14 },
  recentCard: { flex: 1, maxWidth: '48%', height: 143, borderWidth: 5, borderColor: colors.white, backgroundColor: colors.surfaceAlt },
  recentTitle: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: 'rgba(0,0,0,0.42)' },
  dateTag: { position: 'absolute', right: 2, top: -8, width: 42, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sky, transform: [{ rotate: '-8deg' }] },
  box24: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  subList: { paddingLeft: 66, paddingRight: 24, paddingTop: 6, paddingBottom: 6 },
  guide: { position: 'absolute', left: 41, top: 8, bottom: 12, width: 1.5, backgroundColor: colors.border },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, paddingVertical: 5 },
  subText: { flex: 1, minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: 4 },
  addSub: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 8, paddingBottom: 4 },
  checkbox: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 10, paddingHorizontal: 20 },
  editBar: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10 },
});
