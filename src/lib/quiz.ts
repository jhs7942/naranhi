import type { Couple, DateKey, DiaryEntry, Photo, QuizDay, ScheduleEvent, WishItem } from '@/data/types';
import { dayOf, diffDays, fmt, monthKey, prevMonth } from '@/lib/date';
import { withParticle } from '@/lib/korean';

/** 하루에 푸는 문제 수 */
export const QUIZ_SIZE = 5;

/** 문제를 만드는 재료. 둘이 남긴 기록 전부 */
export interface QuizRecords {
  couple: Couple;
  photos: Photo[];
  entries: DiaryEntry[];
  events: ScheduleEvent[];
  wishes: WishItem[];
}

/** 기록 하나로 내는 문제 */
const SINGLES = ['photoMonth', 'entryAuthor'] as const;
/** 기록 둘을 견주는 문제 */
const PAIRS = ['photoFirst', 'eventFirst', 'wishFirst'] as const;
const KINDS = [...SINGLES, ...PAIRS] as const;
export type QuizKind = (typeof KINDS)[number];

export interface QuizChoice {
  /** 서버에 보내는 답 */
  pick: string;
  label: string;
  photo?: Photo;
  /** 답을 고른 뒤에 보여 줄 날 */
  date?: DateKey;
}

export interface QuizQuestion {
  /** 서버와 주고받는 문제 이름. 'photoMonth:<사진 id>', 'photoFirst:<사진 id>:<사진 id>' */
  key: string;
  kind: QuizKind;
  title: string;
  choices: QuizChoice[];
  answer: string;
  /** 결과 화면에서 이 문제를 부르는 말 */
  summary: string;
  /** 정답의 날 */
  date: DateKey;
  /** 문제로 보여 줄 사진이나 일기 */
  photo?: Photo;
  entry?: DiaryEntry;
}

/** 너무 최근 기록은 문제가 되지 않는다 */
const MIN_AGE_DAYS = 14;
/** 무엇이 먼저였는지 물을 때 두 날의 간격 */
const MIN_GAP_DAYS = 7;
const MIN_BODY = 10;
const MONTH_CHOICES = 4;
/** '먼저' 문제는 섞은 기록에서 이만큼만 짝을 짓는다. 기록이 수천 개여도 홈이 멈추지 않게 */
const PAIR_POOL = 60;

/** 같은 글자면 언제나 같은 수 (FNV-1a) */
function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** seed가 같으면 늘 같은 순서로 섞는다. 해시는 하나에 한 번만 구한다 */
function shuffle<T>(list: readonly T[], seed: string, id: (item: T) => string): T[] {
  return list
    .map((item) => ({ item, id: id(item), rank: hash(seed + id(item)) }))
    .sort((a, b) => a.rank - b.rank || (a.id < b.id ? -1 : 1))
    .map(({ item }) => item);
}

interface Dated {
  id: string;
  date: DateKey;
  label: string;
  photo?: Photo;
}

/** 문제로 낼 수 있는 기록. 오늘 생긴 것은 뺀다(푸는 중에 문제가 바뀌지 않게) */
function materials({ couple, photos, entries, events, wishes }: QuizRecords, day: DateKey) {
  const names = couple.members.map((m) => m.name);
  const old = (date: DateKey) => diffDays(date, day) >= MIN_AGE_DAYS;
  return {
    photos: photos.filter((p) => p.kind === 'photo' && dayOf(p.createdAt) < day && old(p.takenOn)),
    // 이름이 나오면 누가 썼는지 바로 알 수 있다
    entries: entries.filter((e) => e.syncState === 'synced' && dayOf(e.createdAt) < day && old(e.date) && e.body.trim().length >= MIN_BODY && !names.some((name) => name && e.body.includes(name))),
    events: events.filter((e) => e.kind !== 'anniversary' && (e.endDate ?? e.date) < day).map((e): Dated => ({ id: e.id, date: e.date, label: e.title })),
    wishes: wishes.flatMap((w): Dated[] => (w.done && w.doneAt && dayOf(w.doneAt) < day ? [{ id: w.id, date: dayOf(w.doneAt), label: w.title }] : [])),
  };
}

/** 날이 충분히 떨어진 것끼리 둘씩 짝을 짓는다 */
function pairs(kind: QuizKind, items: Dated[]): string[] {
  const rest = items.slice(0, PAIR_POOL);
  const keys: string[] = [];
  while (rest.length > 1) {
    const a = rest.shift()!;
    const i = rest.findIndex((b) => Math.abs(diffDays(a.date, b.date)) >= MIN_GAP_DAYS && (!a.label || a.label !== b.label));
    if (i < 0) continue;
    const [b] = rest.splice(i, 1);
    keys.push([kind, ...[a.id, b.id].sort()].join(':'));
  }
  return keys;
}

const datedPhoto = (p: Photo): Dated => ({ id: p.id, date: p.takenOn, label: '', photo: p });

/** 오늘의 문제에서 아직 풀지 않은 것. 같은 사람이 같은 날 보면 늘 같은 문제다 */
export function remainingQuestions(records: QuizRecords, day: DateKey, { answers, recent }: QuizDay): QuizQuestion[] {
  const seed = day + records.couple.meId;
  const pool = materials(records, day);
  const photos = shuffle(pool.photos, seed, (p) => p.id);
  const bothWrote = new Set(pool.entries.map((e) => e.authorId)).size > 1;
  const byKind: Record<QuizKind, string[]> = {
    photoMonth: photos.map((p) => `photoMonth:${p.id}`),
    entryAuthor: bothWrote ? shuffle(pool.entries, seed, (e) => e.id).map((e) => `entryAuthor:${e.id}`) : [],
    photoFirst: pairs('photoFirst', shuffle(pool.photos, `${seed}first`, (p) => p.id).map(datedPhoto)),
    eventFirst: pairs('eventFirst', shuffle(pool.events, seed, (e) => e.id)),
    wishFirst: pairs('wishFirst', shuffle(pool.wishes, seed, (w) => w.id)),
  };
  const dateOf = new Map<string, DateKey>([
    ...pool.photos.map((p) => [p.id, p.takenOn] as const),
    ...pool.entries.map((e) => [e.id, e.date] as const),
    ...[...pool.events, ...pool.wishes].map((d) => [d.id, d.date] as const),
  ]);
  // 최근에 푼 문제는 새 문제가 모자랄 때만 다시 낸다
  const seen = new Set(recent);
  const round = (kinds: readonly QuizKind[], again: boolean) => kinds.map((kind) => byKind[kind].filter((key) => seen.has(key) === again));
  let keys = pickKeys([round(KINDS, false), round(KINDS, true)], dateOf);
  if (keys.length < QUIZ_SIZE) {
    // 둘을 견주는 문제는 기록을 두 개씩 쓴다. 기록이 적으면 하나로 내는 문제부터 채운다
    const singlesFirst = pickKeys([round(SINGLES, false), round(SINGLES, true), round(PAIRS, false), round(PAIRS, true)], dateOf);
    if (singlesFirst.length > keys.length) keys = singlesFirst;
  }
  const done = new Set(answers.map((a) => a.question));
  return keys
    .filter((key) => !done.has(key))
    .slice(0, Math.max(0, QUIZ_SIZE - answers.length))
    .flatMap((key) => questionOf(key, records, day) ?? []);
}

/** 앞 묶음부터, 묶음 안에서는 종류를 돌아가며 하나씩 고른다. 오늘 것을 빼도 남게 하루치의 두 배까지 고른다 */
function pickKeys(rounds: string[][][], dateOf: ReadonlyMap<string, DateKey>): string[] {
  const idsOf = (key: string) => key.split(':').slice(1);
  // 같은 기록은 하루에 두 번 나오지 않는다. 같은 날의 기록도 앞 문제가 답을 알려 주므로 모자랄 때만 낸다
  const used = new Set<string>();
  const usedDates = new Set<DateKey | undefined>();
  const keys: string[] = [];
  const takeFrom = (queues: string[][], newDates: boolean) => {
    for (let found = true; found && keys.length < QUIZ_SIZE * 2; ) {
      found = false;
      for (const queue of queues) {
        const i = queue.findIndex((key) => !idsOf(key).some((id) => used.has(id) || (newDates && usedDates.has(dateOf.get(id)))));
        if (i < 0) continue;
        const [key] = queue.splice(i, 1);
        for (const id of idsOf(key)) {
          used.add(id);
          usedDates.add(dateOf.get(id));
        }
        keys.push(key);
        found = true;
      }
    }
  };
  for (const queues of rounds) {
    takeFrom(queues, true);
    takeFrom(queues, false);
  }
  return keys;
}

/** 이름으로 문제를 만든다. 그 기록이 지워졌으면 undefined */
export function questionOf(key: string, records: QuizRecords, day: DateKey): QuizQuestion | undefined {
  const [kind, a, b] = key.split(':') as [QuizKind, string, string?];
  const { couple, photos, entries, events, wishes } = records;
  if (kind === 'photoMonth') {
    const photo = photos.find((p) => p.id === a);
    if (!photo) return undefined;
    return {
      key,
      kind,
      title: '이때가 몇 월이었더라?',
      photo,
      date: photo.takenOn,
      answer: monthKey(photo.takenOn),
      choices: monthChoices(photo, photos, day).map((month) => ({ pick: month, label: `${Number(month.slice(5))}월` })),
      summary: `${fmt.monthDay(photo.takenOn)} 사진`,
    };
  }
  if (kind === 'entryAuthor') {
    const entry = entries.find((e) => e.id === a);
    const author = entry && couple.members.find((m) => m.id === entry.authorId);
    if (!entry || !author) return undefined;
    return {
      key,
      kind,
      title: '누가 쓴 일기더라?',
      entry,
      date: entry.date,
      answer: entry.authorId === couple.meId ? 'me' : 'partner',
      choices: couple.members.map((m) => ({ pick: m.id === couple.meId ? 'me' : 'partner', label: m.name })),
      summary: `${withParticle(author.name, '가')} 쓴 ${fmt.monthDay(entry.date)} 일기`,
    };
  }
  const dated = (id?: string): Dated | undefined => {
    if (kind === 'photoFirst') {
      const photo = photos.find((p) => p.id === id);
      return photo && datedPhoto(photo);
    }
    if (kind === 'eventFirst') {
      const event = events.find((e) => e.id === id);
      return event && { id: event.id, date: event.date, label: event.title };
    }
    const wish = wishes.find((w) => w.id === id);
    return wish?.doneAt ? { id: wish.id, date: dayOf(wish.doneAt), label: wish.title } : undefined;
  };
  const [x, y] = [dated(a), dated(b)];
  if (!x || !y) return undefined;
  const first = x.date < y.date ? x : y;
  return {
    key,
    kind,
    title: kind === 'photoFirst' ? '어느 사진이 먼저였더라?' : kind === 'eventFirst' ? '어느 약속이 먼저였더라?' : '어느 쪽을 먼저 이뤘더라?',
    date: first.date,
    answer: first.id,
    choices: shuffle([x, y], day, (item) => item.id).map((item) => ({ pick: item.id, label: item.label, photo: item.photo, date: item.date })),
    summary: kind === 'photoFirst' ? `${fmt.monthDay(first.date)} 사진이 먼저` : `${kind === 'eventFirst' ? '먼저 한 약속' : '먼저 이룬 일'}: ${first.label}`,
  };
}

const monthBefore = (month: string): string => monthKey(prevMonth(`${month}-01`));

/** 고를 달('2026-10') 네 개. 이른 달부터. 사진이 있는 달이 모자라면 바로 앞 달들로 채운다 */
function monthChoices(photo: Photo, photos: readonly Photo[], day: DateKey): string[] {
  const answer = monthKey(photo.takenOn);
  const months = [...new Set(photos.filter((p) => p.kind === 'photo' && dayOf(p.createdAt) < day && diffDays(p.takenOn, day) >= MIN_AGE_DAYS).map((p) => monthKey(p.takenOn)))].filter((m) => m !== answer);
  const others = shuffle(months, day + photo.id, (m) => m).slice(0, MONTH_CHOICES - 1);
  for (let month = monthBefore(answer); others.length < MONTH_CHOICES - 1; month = monthBefore(month)) if (!others.includes(month)) others.push(month);
  return [answer, ...others].sort();
}
