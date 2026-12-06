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
  members: [Member, Member];
  /** 처음 만난 날. 이 날이 1일째 */
  startDate: DateKey;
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
}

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
}

export interface WishItem {
  id: string;
  title: string;
  done: boolean;
  addedBy: MemberId;
}

export type AlbumTheme = 'grid' | 'polaroid' | 'film';
