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
  /** 원본 픽셀 크기. 홈 랜덤 추억의 가로/세로 레이아웃 선택에 사용 */
  width: number;
  height: number;
  takenOn: DateKey;
  kind: PhotoKind;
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

export interface NewDiaryEntry {
  date: DateKey;
  authorId: MemberId;
  body: string;
  photoIds?: string[];
}

export type ScheduleKind = 'meet' | 'normal' | 'anniversary';

export interface ScheduleEvent {
  id: string;
  date: DateKey;
  title: string;
  kind: ScheduleKind;
  allDay: boolean;
  remindDaysBefore?: number;
  /** 여러 날 일정의 마지막 날. 없으면 하루짜리 */
  endDate?: DateKey;
  /** 위시리스트에서 고른 일정이면 그 위시 id */
  wishId?: string;
}

export interface NewScheduleEvent {
  title: string;
  date: DateKey;
  endDate?: DateKey;
  kind: ScheduleKind;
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
