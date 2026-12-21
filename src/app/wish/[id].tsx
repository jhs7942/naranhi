import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/connect/ConnectLayout';
import { useToast } from '@/components/Toast';
import { Icon, ScreenHeader } from '@/components/ui';
import { useQuery, useRepositories } from '@/data/DataProvider';
import type { Couple, DiaryEntry, Photo, ScheduleEvent, WishItem } from '@/data/types';
import { diffDays, fmt, today, toKey } from '@/lib/date';
import { withParticle } from '@/lib/korean';
import { completedWishDate } from '@/lib/wish';
import { colors, text } from '@/theme/tokens';

/** 위시리스트 3 · 목표 상세, 위시리스트 4 · 이룬 뒤 */
export default function WishScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, reload } = useQuery(async (r) => {
    const [couple, wishes, events, photos] = await Promise.all([r.couple.getCouple(), r.wishlist.listItems(), r.schedule.listEvents(), r.photos.listPhotos()]);
    const wish = wishes.find((w) => w.id === id);
    const linked = photos.filter((p) => p.wishId === id);
    const ids = new Set(linked.map((p) => p.id));
    const entries = wish?.done && ids.size ? (await r.diary.listEntries()).filter((e) => e.photoIds.some((pid) => ids.has(pid))) : [];
    return { couple, wish, event: events.find((e) => e.wishId === id), photos: linked, entries };
  }, [id]);
  useFocusEffect(useCallback(() => reload(), [reload]));

  if (!data) return <SafeAreaView style={styles.screen} />;
  const { couple, wish, event, photos, entries } = data;
  if (!wish) {
    return (
      <SafeAreaView style={styles.screen}>
        <ScreenHeader title="같이 하고 싶은 일" />
        <Text style={text('regular', 14, 23, colors.gray, { textAlign: 'center', paddingTop: 160 })}>지워진 위시예요</Text>
      </SafeAreaView>
    );
  }
  return wish.done ? <DoneWish wish={wish} event={event} photos={photos} entries={entries} /> : <GoalDetail wish={wish} event={event} couple={couple} onChanged={reload} />;
}

function GoalDetail({ wish, event, couple, onChanged }: { wish: WishItem; event?: ScheduleEvent; couple: Couple; onChanged: () => void }) {
  const repos = useRepositories();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const author = couple.members.find((m) => m.id === wish.addedBy);
  const doneCount = wish.subGoals.filter((s) => s.done).length;
  const nights = event?.endDate ? diffDays(event.date, event.endDate) : 0;
  const edit = () => router.push({ pathname: '/wish-goal', params: { wishId: wish.id } });

  /** 저장이 끝날 때까지 다른 버튼을 막고, 안 되면 알린다 */
  const run = async (action: Promise<void>) => {
    setBusy(true);
    try {
      await action;
      onChanged();
    } catch {
      toast('저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title="같이 하고 싶은 일" action={{ label: '수정', onPress: edit }} />
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={text('bold', 28, 39, colors.ink, { letterSpacing: -0.8 })}>{wish.title}</Text>
        {author ? (
          <Text style={text('regular', 14, 23, colors.gray, { paddingTop: 8 })}>
            {wish.createdAt ? `${fmt.monthDay(toKey(new Date(wish.createdAt)))}에 ` : ''}
            {withParticle(author.name, '가')} 적어둔 일
          </Text>
        ) : null}

        {wish.subGoals.length > 0 ? (
          <>
            <View style={styles.progressHead}>
              <Text style={text('bold', 22, 28)}>
                {doneCount} / {wish.subGoals.length}
              </Text>
              <Text style={text('regular', 11, 16, colors.gray)}>준비한 것</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${(doneCount / wish.subGoals.length) * 100}%` }]} />
            </View>
          </>
        ) : null}

        <View style={{ paddingTop: 14 }}>
          {wish.subGoals.map((sub) => (
            <View key={sub.id} style={styles.sub}>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: sub.done, disabled: busy }} disabled={busy} onPress={() => run(repos.wishlist.toggleSubGoal(wish.id, sub.id))} style={styles.subMain}>
                <View style={[styles.check, sub.done ? { backgroundColor: colors.ink } : { borderWidth: 1.2, borderColor: colors.checkbox }]}>{sub.done ? <Icon name="checkWhite" size={11} /> : null}</View>
                <Text style={text('regular', 13, 19, sub.done ? colors.gray : colors.ink, { flex: 1 })}>{sub.title}</Text>
              </Pressable>
              {sub.link ? <LinkButton url={sub.link} label={`${sub.title} 링크 열기`} /> : null}
            </View>
          ))}
          <Pressable accessibilityRole="button" onPress={edit} style={styles.add}>
            <Icon name="plusGray" size={16} />
            <Text style={text('regular', 11, 16, colors.gray)}>하나 더 적기</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => (event ? router.push({ pathname: '/event/[id]', params: { id: event.id } }) : router.push({ pathname: '/schedule-add', params: { wishId: wish.id } }))}
          style={styles.card}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={text('regular', 10, 14, colors.gray)}>잡아둔 약속</Text>
            <Text style={text('medium', 13, 19)}>{event ? `${fmt.monthDayW(event.date)}${event.endDate ? ` – ${fmt.monthDayW(event.endDate)}` : ''}` : '아직 없어요. 날짜를 정해볼까요?'}</Text>
            {nights > 0 ? (
              <Text style={text('regular', 11, 16, colors.gray)}>
                {nights}박 {nights + 1}일
              </Text>
            ) : null}
          </View>
          <Icon name="chevronRight16" size={16} />
        </Pressable>
        {wish.link ? (
          <Pressable accessibilityRole="link" onPress={() => openLink(wish.link, toast)} style={styles.card}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={text('regular', 10, 14, colors.gray)}>참고 링크</Text>
              <Text numberOfLines={1} style={text('medium', 13, 19, colors.do.fg)}>
                {wish.link}
              </Text>
            </View>
            <Icon name="linkBlue" size={14} />
          </Pressable>
        ) : null}
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton label="위시리스트 완료" disabled={busy} onPress={() => run(repos.wishlist.toggleItem(wish.id))} />
      </View>
    </SafeAreaView>
  );
}

function LinkButton({ url, label }: { url: string; label: string }) {
  const toast = useToast();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} hitSlop={12} onPress={() => openLink(url, toast)}>
      <Icon name="linkBlue" size={14} />
    </Pressable>
  );
}

/** 'naver.com'처럼 앞부분 없이 적은 주소도 연다. 웹 주소만 연다 */
function openLink(url: string | undefined, toast: (message: string) => void) {
  if (!url) return;
  const target = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  Linking.openURL(target).catch(() => toast('링크를 열지 못했어요'));
}

function DoneWish({ wish, event, photos, entries }: { wish: WishItem; event?: ScheduleEvent; photos: Photo[]; entries: DiaryEntry[] }) {
  const repos = useRepositories();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const date = completedWishDate(wish, today(), photos[0], event);
  const [index, setIndex] = useState(0);
  const undo = async () => {
    try {
      await repos.wishlist.toggleItem(wish.id);
      router.back();
    } catch {
      toast('되돌리지 못했어요. 다시 시도해 주세요.');
    }
  };
  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title="같이 이룬 일" action={{ label: '되돌리기', onPress: undo }} />
      <ScrollView contentContainerStyle={{ alignItems: 'center', paddingTop: 28, paddingBottom: 20 }}>
        <View style={styles.badge}>
          <Icon name="wand" size={52} />
        </View>
        <Text style={text('bold', 28, 39, colors.ink, { letterSpacing: -0.8, textAlign: 'center', paddingTop: 18 })}>우리, 이거 해냈네</Text>
        <Text style={text('regular', 13, 20, colors.gray, { textAlign: 'center', paddingTop: 6, paddingHorizontal: 24 })}>{wish.title}</Text>
        {date ? <Text style={text('regular', 12, 17, colors.gray, { paddingTop: 6 })}>{fmt.fullDay(date)}</Text> : null}
        {photos.length ? (
          <View style={{ width, marginTop: 24 }}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}>
              {photos.map((photo, i) => (
                <Pressable
                  key={photo.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${i + 1}번째 사진 크게 보기`}
                  onPress={() => router.push({ pathname: '/photo/[id]', params: { id: photo.id, wishId: wish.id } })}
                  style={[styles.photo, { width: width - 28 }]}>
                  <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit={photo.kind === 'fourcut' ? 'contain' : 'cover'} />
                </Pressable>
              ))}
            </ScrollView>
            {photos.length > 1 ? (
              <Text style={text('regular', 12, 17, colors.gray, { textAlign: 'center', paddingTop: 8 })}>
                {Math.min(index + 1, photos.length)} / {photos.length}
              </Text>
            ) : null}
          </View>
        ) : null}
        {entries.length ? (
          <View style={{ alignSelf: 'stretch', paddingHorizontal: 24, paddingTop: 12 }}>
            {entries.map((entry) => (
              <Pressable
                key={entry.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/record/[date]', params: { date: entry.date } })}
                style={styles.diary}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={text('regular', 12, 17, colors.gray)}>{fmt.longDay(entry.date)} 일기</Text>
                  {entry.body ? <Text numberOfLines={2} style={text('batang', 15, 22)}>{entry.body}</Text> : null}
                </View>
                <Icon name="chevronRight16" size={16} />
              </Pressable>
            ))}
          </View>
        ) : <Text style={text('regular', 13, 20, colors.text2, { paddingTop: 22 })}>다녀온 얘기도 남겨둘까요?</Text>}
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton label="사진과 이야기 남기기" onPress={() => router.push({ pathname: '/compose', params: { wishId: wish.id, ...(date ? { date } : null) } })} />
        <Pressable accessibilityRole="button" onPress={() => router.dismissTo({ pathname: '/records', params: { at: String(Date.now()) } })} style={styles.textButton}>
          <Text style={text('regular', 12, 17, colors.gray)}>이룬 것 보러 가기</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  body: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 20 },
  progressHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingTop: 26, paddingBottom: 10 },
  track: { height: 3, borderRadius: 2, backgroundColor: colors.surfaceAlt, overflow: 'hidden' },
  fill: { height: 3, backgroundColor: colors.gray },
  sub: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 10 },
  subMain: { flex: 1, minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 12 },
  check: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  add: { alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 13 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, padding: 16, borderRadius: 12, backgroundColor: colors.surface },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 12 },
  textButton: { height: 44, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  photo: { height: 256, marginHorizontal: 14, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  diary: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
