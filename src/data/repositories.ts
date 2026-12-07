import type {
  AlbumTheme,
  Couple,
  DateKey,
  DiaryEntry,
  Invite,
  InvitePreview,
  InviteStatus,
  MemberId,
  NewDiaryEntry,
  NewScheduleEvent,
  Photo,
  ScheduleEvent,
  WishGoalInput,
  WishItem,
  WishSelection,
} from './types';

/**
 * 백엔드(Supabase 등)가 정해지면 이 인터페이스의 구현만 바꾼다.
 * 화면은 인터페이스에만 의존한다.
 */
export interface CoupleRepository {
  getCouple(): Promise<Couple>;
  /** 처음 만난 날을 정한다 */
  setStartDate(date: DateKey): Promise<void>;
  /** 내 초대 코드. 살아 있는 코드가 있으면 그것을, 없으면 새로 만든다. renew면 새 코드로 바꾼다 */
  getInvite(options?: { renew?: boolean; sentVia?: string }): Promise<Invite>;
  /** 받은 코드가 쓸 수 있는지, 누가 보낸 것인지 */
  previewInvite(code: string): Promise<InvitePreview>;
  /** 받은 코드로 연결한다. 성공하면 'connected' */
  redeemInvite(code: string): Promise<InviteStatus>;
  cancelInvite(): Promise<void>;
}

export interface DiaryRepository {
  /** 최신 날짜 순 */
  listEntries(): Promise<DiaryEntry[]>;
  listEntriesByDate(date: DateKey): Promise<DiaryEntry[]>;
  /** 로컬에 먼저 저장하고 동기화 대기열(outbox)에 넣는다. 네트워크 없이도 성공해야 한다. */
  createEntry(input: NewDiaryEntry): Promise<DiaryEntry>;
  toggleHeart(entryId: string, memberId: MemberId): Promise<DiaryEntry>;
}

export interface PhotoRepository {
  /** 최신 순 */
  listPhotos(): Promise<Photo[]>;
  getPhoto(id: string): Promise<Photo | undefined>;
  /** 홈 '그때 우리'. 이미 찍은 사진 중 하나를 무작위로. 없으면 undefined */
  pickRandomMemory(excludeId?: string): Promise<Photo | undefined>;
}

export interface ScheduleRepository {
  /** 날짜 오름차순 */
  listEvents(): Promise<ScheduleEvent[]>;
  createEvent(input: NewScheduleEvent): Promise<ScheduleEvent>;
}

export interface WishlistRepository {
  listItems(): Promise<WishItem[]>;
  toggleItem(wishId: string): Promise<void>;
  toggleSubGoal(wishId: string, subGoalId: string): Promise<void>;
  /** 위시를 새로 만들거나(wishId 없음) 고치고, 하위 목표를 덧붙인다 */
  saveGoal(input: WishGoalInput): Promise<WishItem>;
  remove(selection: WishSelection): Promise<void>;
}

/** 기기 로컬 설정. 서버와 동기화하지 않는다. */
export interface SettingsStore {
  getAlbumTheme(): Promise<AlbumTheme>;
  setAlbumTheme(theme: AlbumTheme): Promise<void>;
}

export interface Repositories {
  couple: CoupleRepository;
  diary: DiaryRepository;
  photos: PhotoRepository;
  schedule: ScheduleRepository;
  wishlist: WishlistRepository;
  settings: SettingsStore;
}
