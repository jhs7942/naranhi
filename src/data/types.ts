import type { ImageSource } from 'expo-image';

/** require() 결과(number) 또는 { uri } */
export type PhotoSource = number | ImageSource;

/** 'YYYY-MM-DD' (기기 로컬 날짜) */
export type DateKey = string;

export type MemberId = 'seo' | 'do';

export interface Member {
  id: MemberId;
  name: string;
  /** 아바타에 쓰는 한 글자 */
  initial: string;
  /** 생일 (양력). 아직 넣지 않았거나 서버에 생일 칸이 없으면 없다 */
  birthday?: DateKey;
}

export interface Couple {
  id: string;
  /** 연결 전(혼자인 커플)에는 나 한 명, 연결 뒤에는 두 명. 커플에 먼저 들어온 사람이 앞 */
  members: Member[];
  /** 처음 만난 날. 이 날이 1일째. 아직 정하지 않았으면 없다 */
  startDate?: DateKey;
  /** 앱을 쓰고 있는 사람 */
  meId: MemberId;
}

export type PhotoKind = 'photo' | 'fourcut';
export type FourCutLayout = 'strip' | 'grid' | 'wide' | 'tall';

export interface Photo {
  id: string;
  /** 목업에선 require() 결과, 실제로는 { uri } */
  source: PhotoSource;
  /** 원본 픽셀 크기. 홈 메인 사진을 원본 비율로 보여 줄 때 사용 */
  width: number;
  height: number;
  takenOn: DateKey;
  kind: PhotoKind;
  /** 올린 사람. 커플을 떠난 사람이면 없다 */
  uploadedBy?: MemberId;
  /** 올린 시각 (ISO) */
  createdAt: string;
  /** 별표(즐겨찾기) */
  favorite?: boolean;
  fourCutLayout?: FourCutLayout;
  /** 위시리스트를 이루며 찍은 사진이면 그 위시 id. 사진첩에 '위시' 배지로 표시 */
  wishId?: string;
  /** 사진에 남긴 한 줄(글귀). 홈과 폴라로이드에 손글씨로 보인다 (예: '붕어빵 집') */
  caption?: string;
  /** 글귀를 쓴 사람. 글귀가 있으면 이 사람만 글귀를 고치거나 사진을 지울 수 있다 */
  captionBy?: MemberId;
}

/** 사진을 올릴 때 필요한 값. uri는 크기를 줄여 앱 폴더에 넣은 파일이다 */
export interface NewPhoto {
  uri: string;
  width: number;
  height: number;
  takenOn: DateKey;
  kind: PhotoKind;
  fourCutLayout?: FourCutLayout;
  wishId?: string;
}

/** 글귀 최대 글자 수 */
export const MAX_CAPTION = 25;

export type SyncState = 'synced' | 'pending';

export interface DiaryEntry {
  id: string;
  date: DateKey;
  authorId: MemberId;
  body: string;
  /** ISO 시각 */
  createdAt: string;
  photoIds: string[];
  /** 이 글에 하트를 누른 사람 */
  heartedBy: MemberId[];
  syncState: SyncState;
}

/** 퀴즈 한 문제의 답. question은 문제 이름 (lib/quiz의 key) */
export interface QuizAnswer {
  question: string;
  pick: string;
  answer: string;
  correct: boolean;
}

/** 그날 내가 푼 문제와, 되도록 다시 내지 않을 최근 문제의 이름 */
export interface QuizDay {
  answers: QuizAnswer[];
  recent: string[];
}

/** 일기장 글자 크기 배율 */
export const TEXT_SCALES = [1, 1.15, 1.3] as const;

export interface NewDiaryEntry {
  date: DateKey;
  authorId: MemberId;
  body: string;
  photoIds?: string[];
}

export type ScheduleKind = 'meet' | 'normal' | 'anniversary';

/** 일정 색. 검정은 '만나는 날', 나머지 색은 정해진 뜻이 없다 */
export type ScheduleColor = 'black' | 'blue' | 'red' | 'green';

export interface ScheduleEvent {
  id: string;
  date: DateKey;
  title: string;
  kind: ScheduleKind;
  color: ScheduleColor;
  allDay: boolean;
  /** 직접 정한 일회성 알림 시각 (ISO) */
  reminderAt?: string;
  /** 이전 버전에서 정한 오전 10시 알림 */
  remindDaysBefore?: number;
  /** 시간·장소 등 남겨둘 말 */
  memo?: string;
  /** 여러 날 일정의 마지막 날. 없으면 하루짜리 */
  endDate?: DateKey;
  /** 위시리스트에서 고른 일정이면 그 위시 id */
  wishId?: string;
}

export interface NewScheduleEvent {
  title: string;
  date: DateKey;
  endDate?: DateKey;
  color: ScheduleColor;
  reminderAt?: string;
  remindDaysBefore?: number;
  memo?: string;
  wishId?: string;
}

export interface WishSubGoal {
  id: string;
  title: string;
  done: boolean;
  /** 참고 링크 (선택) */
  link?: string;
}

export interface WishItem {
  id: string;
  title: string;
  done: boolean;
  addedBy: MemberId;
  /** 적어둔 시각 (ISO) */
  createdAt?: string;
  /** 이룬 시각 (ISO) */
  doneAt?: string;
  /** 참고 링크 (선택) */
  link?: string;
  subGoals: WishSubGoal[];
}

export interface WishSubGoalInput {
  title: string;
  link?: string;
}

/** 목표 추가 화면 저장 값. wishId가 있으면 그 위시를 고치고 하위 목표를 덧붙인다 */
export interface WishGoalInput {
  wishId?: string;
  title: string;
  link?: string;
  addedBy: MemberId;
  newSubGoals: WishSubGoalInput[];
}

/** 편집 모드에서 고른 삭제 대상 */
export interface WishSelection {
  wishIds: string[];
  subGoals: { wishId: string; subGoalId: string }[];
}

export type AlbumTheme = 'grid' | 'polaroid' | 'film';

/** 내가 만든 초대 코드 */
export interface Invite {
  /** 'AB-1234' */
  code: string;
  /** ISO 시각. 만든 뒤 24시간 */
  expiresAt: string;
}

export type InviteStatus =
  | 'ok'
  | 'connected'
  | 'not_found'
  | 'expired'
  | 'own_code'
  | 'already_connected'
  | 'inviter_unavailable'
  | 'rate_limited'
  | 'invalid_code';

export interface InvitePreview {
  status: InviteStatus;
  /** status가 'ok'일 때 초대한 사람 이름 */
  inviterName?: string;
  /** 초대한 사람이 정한 처음 만난 날. 정하지 않았거나 서버 수정 전이면 없다 */
  startDate?: DateKey;
}

/** 상대가 한 일로 생기는 소식. 일정 알림은 일정에서 바로 계산한다 (lib/news.ts) */
export type NoticeKind = 'entry' | 'heart' | 'miss' | 'photo_deleted' | 'disconnected';

export interface Notice {
  id: string;
  kind: NoticeKind;
  /** ISO 시각 */
  createdAt: string;
  /** 새 기록·하트: 그 글의 id */
  entryId?: string;
  /** 사진 삭제: 그 사진의 날짜 */
  date?: DateKey;
}

/** 알림 종류별로 켜고 끈다 */
export interface NotifySettings {
  miss: boolean;
  entry: boolean;
  heart: boolean;
  schedule: boolean;
  anniversary: boolean;
}

/** 읽은 소식. readAllAt 이전의 소식은 모두 읽은 것으로 본다 */
export interface NewsRead {
  readAllAt?: string;
  ids: string[];
}

/** 계정 삭제 요청 상태 */
export interface AccountDeletion {
  /** 완전히 지워지는 날 */
  scheduledFor: DateKey;
}

/** 여자친구 리그 / 남자친구 리그 */
export type LeagueDivision = 'girlfriend' | 'boyfriend';
/** 이대로 끝나면 승급 / 유지 / 강등. 서버가 정해 준다 */
export type LeagueZone = 'up' | 'stay' | 'down';

/** 남에게 보이는 것은 이 값뿐이다 */
export interface LeagueRow {
  place: number;
  nickname: string;
  points: number;
  zone: LeagueZone;
  isMe: boolean;
}

export interface LeagueResult {
  /** 결과가 나온 주의 월요일 */
  weekStart: DateKey;
  outcome: LeagueZone;
  /** 그 주에 겨룬 등급. TIERS의 자리 번호 */
  tier: number;
  place: number;
  points: number;
  /** 기록한 날 수 */
  days: number;
  /** 승급까지 모자란 점수. 승급한 사람이 없으면 null */
  short: number | null;
}

export interface League {
  division: LeagueDivision;
  nickname: string;
  /** TIERS의 자리 번호 */
  tier: number;
  /** 이번 주 월요일 */
  weekStart: DateKey;
  /** 월요일 오전 9시 전이라 지난주 결과를 아직 정하지 않았다 */
  settling: boolean;
  /** quiz는 오늘 맞힌 문제 수 */
  today: { wrote: boolean; withPhoto: boolean; hearted: boolean; quiz: number };
  /** 점수 높은 순. 이번 주 첫 기록 전이면 비어 있다 */
  rows: LeagueRow[];
  /** 지난주에 겨뤘으면 그 결과 */
  lastResult: LeagueResult | null;
}

/** unavailable: 서버에 리그가 아직 없다. 화면은 리그를 숨긴다 */
export type LeagueState = { status: 'unavailable' } | { status: 'notJoined' } | { status: 'joined'; league: League; resultSeen: boolean };
