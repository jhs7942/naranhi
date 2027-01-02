import type { Couple, DiaryEntry, MemberId, Notice, Photo, ScheduleEvent, WishItem } from '../types';

/**
 * 피그마 목업과 같은 데이터. 오늘 = 2026-12-03(목), 629일째.
 * 사진은 피그마에서 렌더링한 썸네일(assets/mock)과 홈 일러스트(assets/figma)를 돌려 쓴다.
 */
export const MOCK_TODAY = '2026-12-03';

export const couple: Couple = {
  id: 'couple-1',
  members: [
    { id: 'seo', name: '은서', initial: '은' },
    { id: 'do', name: '현승', initial: '현', birthday: '1999-12-11' },
  ],
  startDate: '2025-03-15',
  meId: 'seo',
};

const img = {
  p1: require('@/assets/mock/photo-1.png'),
  p2: require('@/assets/mock/photo-2.png'),
  p3: require('@/assets/mock/photo-3.png'),
  p4: require('@/assets/mock/photo-4.png'),
  p5: require('@/assets/mock/photo-5.png'),
  p6: require('@/assets/mock/photo-6.png'),
  p7: require('@/assets/mock/photo-7.png'),
  city: require('@/assets/figma/photo-city-portrait.svg'),
  trees: require('@/assets/figma/photo-winter-trees.svg'),
};
const pool = [img.p1, img.p2, img.p3, img.p4, img.p5, img.p6, img.p7];

let seq = 0;
function photo(takenOn: string, opts: Partial<Photo> = {}): Photo {
  seq += 1;
  return {
    id: `ph-${seq}`,
    source: pool[(seq - 1) % pool.length],
    width: 1200,
    height: 1200,
    takenOn,
    kind: 'photo',
    uploadedBy: 'seo',
    createdAt: `${takenOn}T21:40:00+09:00`,
    ...opts,
  };
}
function photos(takenOn: string, count: number, opts: Partial<Photo> = {}): Photo[] {
  return Array.from({ length: count }, () => photo(takenOn, opts));
}

// 세로 사진 1장(홈 58:2), 가로 사진 1장(홈 36:2)은 피그마 일러스트 사용
const cityPortrait = photo('2026-12-02', { source: img.city, width: 960, height: 1280, wishId: 'w-8', caption: '붕어빵 집', captionBy: 'do', uploadedBy: 'do' });
const winterLandscape = photo('2026-11-08', { source: img.trees, width: 1480, height: 1000 });

const byDate: Record<string, Photo[]> = {
  '2026-12-02': [cityPortrait],
  '2026-11-29': [
    ...photos('2026-11-29', 4),
    photo('2026-11-29', { wishId: 'w-9', caption: '성수 전시', captionBy: 'seo' }),
    photo('2026-11-29'),
    photo('2026-11-29', { favorite: true }),
    photo('2026-11-29'),
  ],
  '2026-11-22': photos('2026-11-22', 1),
  '2026-11-21': photos('2026-11-21', 1),
  '2026-11-15': [
    ...photos('2026-11-15', 7),
    photo('2026-11-15', { favorite: true }),
    photo('2026-11-15', { kind: 'fourcut', fourCutLayout: 'strip', width: 600, height: 1800 }),
  ],
  '2026-11-08': [winterLandscape],
  '2026-11-07': photos('2026-11-07', 1),
  '2026-11-04': [
    photo('2026-11-04'),
    photo('2026-11-04', { kind: 'fourcut', fourCutLayout: 'grid', width: 1200, height: 1800 }),
  ],
  '2026-10-17': photos('2026-10-17', 3),
  '2026-10-03': [...photos('2026-10-03', 4), photo('2026-10-03', { favorite: true })],
  '2026-09-04': photos('2026-09-04', 1),
  '2026-08-30': [
    photo('2026-08-30', { favorite: true }),
    photo('2026-08-30'),
    photo('2026-08-30', { kind: 'fourcut', fourCutLayout: 'strip', width: 600, height: 1800 }),
  ],
  '2026-08-05': [
    ...photos('2026-08-05', 3),
    photo('2026-08-05', { kind: 'fourcut', fourCutLayout: 'wide', width: 1800, height: 650 }),
  ],
};

export const seedPhotos: Photo[] = Object.values(byDate)
  .flat()
  .sort((a, b) => (a.takenOn < b.takenOn ? 1 : a.takenOn > b.takenOn ? -1 : 0));

let entrySeq = 0;
function entry(
  date: string,
  authorId: MemberId,
  body: string,
  time: string,
  photoIds: string[] = [],
  heartedBy: MemberId[] = [],
): DiaryEntry {
  entrySeq += 1;
  return {
    id: `en-${entrySeq}`,
    date,
    authorId,
    body,
    createdAt: `${date}T${time}:00+09:00`,
    photoIds,
    heartedBy,
    syncState: 'synced',
  };
}
const ids = (d: string) => (byDate[d] ?? []).map((p) => p.id);

/** 사진만 올리고 글이 없는 날도 기록 목록에 보인다 → body '' */
export const seedEntries: DiaryEntry[] = [
  entry('2026-12-02', 'do', '퇴근길에 네가 말한 붕어빵 집 드디어 찾았다. 팥 둘, 슈크림 둘. 식기 전에 다 먹어버려서 사진은 이것뿐.', '21:40', ids('2026-12-02')),
  entry('2026-12-02', 'seo', '회의가 길어져서 저녁도 못 먹었는데 붕어빵 사진 보고 웃음이 났다. 토요일엔 꼭 같이 먹자.', '23:10', [], ['do']),
  entry('2026-11-30', 'seo', '기차 시간 때문에 일요일 저녁은 늘 조금 급하다. 오늘은 플랫폼까지 같이 걸었는데, 현승이 내 가방 끈을 계속 고쳐 매 줬다. 별말 없이 그런 걸 하는 사람이라는 게 새삼 좋았다. 집에 와서 가방을 열어 보니 귤이 두 개 들어 있었다. 언제 넣었는지 모르겠다.', '22:05'),
  entry('2026-11-29', 'seo', '성수에서 하루 종일 걸었다. 전시는 생각보다 작았고, 대신 옆 골목 카페가 좋았다. 창가 자리에서 두 시간이나 있었네.', '21:30', ids('2026-11-29')),
  entry('2026-11-28', 'do', '내일 본다.', '23:50'),
  entry('2026-11-25', 'seo', '야근. 통화 10분이 오늘의 전부였지만 목소리 들으니까 좀 살 것 같았다.', '23:40'),
  entry('2026-11-22', 'do', '김치찌개를 처음으로 혼자 끓여 봤다. 네가 알려준 대로 설탕 반 숟갈. 다음에 오면 해 줄게.', '20:15', ids('2026-11-22')),
  entry('2026-11-21', 'seo', '', '18:00', ids('2026-11-21')),
  entry('2026-11-15', 'seo', '속초. 새벽 기차를 타느라 둘 다 반쯤 졸면서 도착했는데, 바다를 보자마자 잠이 깼다. 점심은 물회, 저녁은 닭강정. 계획한 건 그게 전부였고 나머지 시간은 그냥 바다 앞에 앉아 있었다. 그런 여행이 제일 좋다는 걸 이제 안다. 돌아오는 길에 찍은 네컷은 표정이 다 이상해서 마음에 든다.', '22:30', ids('2026-11-15')),
  entry('2026-11-15', 'do', '바다 앞에서 은서가 한참 말이 없길래 왜 그러냐고 물었더니 "그냥 좋아서"라고 했다. 나도 그랬다.', '23:00'),
  entry('2026-11-08', 'seo', '첫눈. 보자마자 전화했다.', '09:20', ids('2026-11-08')),
  entry('2026-11-07', 'do', '출장 끝. 숙소 창밖이 온통 단풍이었는데 혼자 보기 아까웠다.', '21:00', ids('2026-11-07')),
  entry('2026-11-04', 'seo', '600일. 숫자는 그냥 숫자인데도 케이크는 먹어야 하니까.', '22:00', ids('2026-11-04')),
  entry('2026-11-04', 'do', '600일째 되는 날. 여전히 약속 시간에 10분 늦는 사람과, 여전히 그걸 기다리는 사람.', '22:40'),
  entry('2026-10-24', 'do', '주말에 못 봐서 영상통화로 같은 영화를 틀어 놓고 봤다. 중간에 은서가 잠들어서 엔딩은 혼자 봤다. 스포는 안 하기로.', '01:10'),
  entry('2026-10-17', 'seo', '한강. 바람이 차서 금방 들어왔지만 라면은 맛있었다.', '21:00', ids('2026-10-17')),
  entry('2026-10-03', 'seo', '', '19:00', ids('2026-10-03')),
  entry('2026-10-02', 'do', '코스모스 보러 가자고 한 건 나였는데 사진은 은서가 다 찍었다.', '22:00'),
  entry('2026-09-18', 'seo', '연휴 마지막 날. 각자 집에서 올라오는 기차 안에서 내내 문자.', '21:00'),
  entry('2026-09-04', 'do', '여름 끝. 올해 마지막 빙수.', '20:00', ids('2026-09-04')),
  entry('2026-08-30', 'seo', '', '19:00', ids('2026-08-30')),
  entry('2026-08-05', 'do', '', '19:00', ids('2026-08-05')),
];

export const seedEvents: ScheduleEvent[] = [
  { id: 'ev-1', date: '2026-12-02', title: '현승이랑 밥먹그러가기', kind: 'normal', color: 'blue', allDay: true, remindDaysBefore: 3 },
  { id: 'ev-2', date: '2026-12-05', title: '붕어빵 먹으러 가기', kind: 'meet', color: 'black', allDay: true, remindDaysBefore: 3, memo: '오후 2시 성수동', wishId: 'w-3' },
  { id: 'ev-3', date: '2026-12-11', title: '현승 회사 송년회', kind: 'normal', color: 'blue', allDay: true },
  { id: 'ev-6', date: '2026-12-12', endDate: '2026-12-13', title: '기차 타고 강릉 바다 보러 가기', kind: 'meet', color: 'black', allDay: true, wishId: 'w-2' },
  { id: 'ev-4', date: '2026-12-19', title: '전시 보러 가기', kind: 'meet', color: 'black', allDay: true },
  { id: 'ev-5', date: '2026-12-25', title: '크리스마스', kind: 'anniversary', color: 'red', allDay: true },
];

/** 위시리스트 (126:2, 131:119). 12개 중 5개 이룸 */
export const seedWishes: WishItem[] = [
  { id: 'w-1', title: '필름카메라로 서로 찍어주기', done: false, addedBy: 'do', subGoals: [] },
  {
    id: 'w-2',
    title: '기차 타고 강릉 바다 보러 가기',
    done: false,
    addedBy: 'do',
    createdAt: '2026-11-22T20:00:00+09:00',
    link: 'https://map.naver.com/p/search/강릉 안목해변',
    subGoals: [
      { id: 'w-2-1', title: '기차표 예매하기', done: true, link: 'https://www.korail.com' },
      { id: 'w-2-2', title: '바다 앞 숙소 정하기', done: true, link: 'https://map.naver.com/p/search/강릉 숙소' },
      { id: 'w-2-3', title: '바다 보면서 커피 마시기', done: false },
      { id: 'w-2-4', title: '바다 보이는 카페 찾아두기', done: false, link: 'https://map.naver.com/p/search/강릉 카페' },
    ],
  },
  { id: 'w-3', title: '그 붕어빵 집 같이 가기', done: false, addedBy: 'seo', subGoals: [] },
  { id: 'w-4', title: '제주도 한 달 살기', done: false, addedBy: 'seo', subGoals: [] },
  { id: 'w-5', title: '같이 김장하기', done: false, addedBy: 'do', subGoals: [] },
  { id: 'w-6', title: '첫눈 오는 날 남산 가기', done: false, addedBy: 'seo', subGoals: [] },
  { id: 'w-7', title: '서로 요리 하나씩 가르쳐 주기', done: false, addedBy: 'do', subGoals: [] },
  { id: 'w-8', title: '퇴근길 붕어빵 집 찾기', done: true, doneAt: '2026-12-02T21:40:00+09:00', addedBy: 'do', subGoals: [] },
  {
    id: 'w-9',
    title: '성수에서 하루 데이트',
    done: true,
    addedBy: 'seo',
    subGoals: [
      { id: 'w-9-1', title: '전시 보기', done: true, link: 'https://map.naver.com/p/search/성수 전시' },
      { id: 'w-9-2', title: '카페 골목 걷기', done: true },
      { id: 'w-9-3', title: '소품샵 들러서 엽서 사기', done: true },
    ],
  },
  { id: 'w-10', title: '서로에게 손편지 써주기', done: true, addedBy: 'seo', subGoals: [] },
  { id: 'w-11', title: '한강 야경 보면서 걷기', done: true, doneAt: '2026-10-17T21:00:00+09:00', addedBy: 'do', subGoals: [] },
  { id: 'w-12', title: '속초 바다 보기', done: true, addedBy: 'seo', subGoals: [] },
];

/** 알림함 예시 (알림 4) */
export const seedNotices: Notice[] = [
  { id: 'nt-1', kind: 'entry', createdAt: '2026-12-02T21:40:00+09:00', entryId: 'en-1' },
  { id: 'nt-2', kind: 'miss', createdAt: '2026-12-02T21:00:00+09:00' },
  { id: 'nt-3', kind: 'heart', createdAt: '2026-12-02T23:20:00+09:00', entryId: 'en-2' },
  { id: 'nt-4', kind: 'photo_deleted', createdAt: '2026-12-01T19:00:00+09:00', date: '2026-11-30' },
];
