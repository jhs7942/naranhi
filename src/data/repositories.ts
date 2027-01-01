import type {
  AccountDeletion,
  AlbumTheme,
  Couple,
  DateKey,
  DiaryEntry,
  Invite,
  InvitePreview,
  InviteStatus,
  LeagueDivision,
  LeagueState,
  MemberId,
  NewDiaryEntry,
  NewPhoto,
  NewScheduleEvent,
  NewsRead,
  Notice,
  NotifySettings,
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
  /** 내 생일 (양력). 아직 넣지 않았으면 undefined */
  getMyBirthday(): Promise<DateKey | undefined>;
  /** 기기에 먼저 저장하고 서버에는 뒤에서 올린다 */
  setBirthday(date: DateKey): Promise<void>;
  /** 처음 만난 날을 정한다 */
  setStartDate(date: DateKey): Promise<void>;
  /** 내 초대 코드. 살아 있는 코드가 있으면 그것을, 없으면 새로 만든다. renew면 새 코드로 바꾼다 */
  getInvite(options?: { renew?: boolean; sentVia?: string }): Promise<Invite>;
  /** 받은 코드가 쓸 수 있는지, 누가 보낸 것인지 */
  previewInvite(code: string): Promise<InvitePreview>;
  /** 받은 코드로 연결한다. 성공하면 'connected' */
  redeemInvite(code: string): Promise<InviteStatus>;
  cancelInvite(): Promise<void>;
  /** 내 이름을 바꾼다 */
  setName(name: string): Promise<void>;
  /** 연결을 끊는다. 함께 쓰던 기록은 한 달 동안 보관된다 */
  disconnect(): Promise<void>;
  /** 계정 삭제를 요청한다. 한 달 안에 다시 로그인해 취소할 수 있다 */
  requestAccountDeletion(): Promise<void>;
  /** 삭제 요청 중이면 그 내용, 아니면 undefined */
  getAccountDeletion(): Promise<AccountDeletion | undefined>;
  cancelAccountDeletion(): Promise<void>;
}

/** 아직 전송하지 못한 수정도 같은 순서로 적용한다. 사진을 뺄 때는 다른 기기에서 바꾼 본문을 덮지 않는다. */
export function applyEntryEdit(entry: DiaryEntry, body?: string, removedPhotoIds?: string[]): DiaryEntry {
  return {
    ...entry,
    body: body ?? entry.body,
    photoIds: removedPhotoIds?.length ? entry.photoIds.filter((id) => !removedPhotoIds.includes(id)) : entry.photoIds,
  };
}

export interface DiaryRepository {
  /** 최신 날짜 순 */
  listEntries(): Promise<DiaryEntry[]>;
  listEntriesByDate(date: DateKey): Promise<DiaryEntry[]>;
  /** 로컬에 먼저 저장하고 동기화 대기열(outbox)에 넣는다. 네트워크 없이도 성공해야 한다. */
  createEntry(input: NewDiaryEntry): Promise<DiaryEntry>;
  /** 내가 쓴 글을 고친다. 사진은 일기와의 연결만 끊고 사진첩에는 남긴다. */
  updateEntry(entryId: string, body: string | undefined, removedPhotoIds?: string[]): Promise<void>;
  /** 내가 쓴 글을 지운다. 붙어 있던 사진은 사진첩에 남는다 */
  deleteEntry(entryId: string): Promise<void>;
  toggleHeart(entryId: string, memberId: MemberId): Promise<DiaryEntry>;
}

export interface PhotoRepository {
  /** 최신 순 */
  listPhotos(): Promise<Photo[]>;
  getPhoto(id: string): Promise<Photo | undefined>;
  /** 사진에 한 줄을 남기거나 고친다. 상대가 이미 쓴 글귀는 고칠 수 없어 오류를 던진다 */
  setCaption(photoId: string, caption: string, memberId: MemberId): Promise<void>;
  /** 기기에 먼저 저장하고 서버에는 뒤에서 올린다. 올린 순서대로 id를 돌려준다 */
  addPhotos(input: NewPhoto[]): Promise<string[]>;
  setFavorite(photoId: string, favorite: boolean): Promise<void>;
  /** 둘의 사진첩에서 지운다. 상대가 글귀를 쓴 사진이면 오류를 던진다 */
  deletePhoto(photoId: string): Promise<void>;
  /** 기기 보관함에서 네컷으로 보이는 사진 수. 아직 실제로 찾지 않아 목업만 0이 아닌 값을 돌려준다 */
  countFourCutCandidates(): Promise<number>;
}

export interface ScheduleRepository {
  /** 날짜 오름차순 */
  listEvents(): Promise<ScheduleEvent[]>;
  createEvent(input: NewScheduleEvent): Promise<ScheduleEvent>;
  updateEvent(eventId: string, input: NewScheduleEvent): Promise<void>;
  deleteEvent(eventId: string): Promise<void>;
}

export interface NoticeRepository {
  /** 최신 순. 서버에 알림 표가 아직 없으면 빈 목록 */
  listNotices(): Promise<Notice[]>;
  /** 상대에게 '보고 싶어'를 전한다 */
  sendMiss(): Promise<void>;
}

export interface WishlistRepository {
  listItems(): Promise<WishItem[]>;
  toggleItem(wishId: string): Promise<void>;
  toggleSubGoal(wishId: string, subGoalId: string): Promise<void>;
  /** 위시를 새로 만들거나(wishId 없음) 고치고, 하위 목표를 덧붙인다 */
  saveGoal(input: WishGoalInput): Promise<WishItem>;
  remove(selection: WishSelection): Promise<void>;
}

/** 주간 리그. 점수와 순위는 서버가 매기고 앱은 읽기만 한다 */
export interface LeagueRepository {
  getLeague(): Promise<LeagueState>;
  /** 별명을 하나 뽑는다. 직접 쓸 수는 없다 */
  drawNickname(): Promise<string>;
  join(division: LeagueDivision, nickname: string): Promise<void>;
  /** 그만둔다. 별명, 점수, 지난 결과가 모두 지워진다 */
  leave(): Promise<void>;
  /** 지난주 결과를 봤다고 이 기기에 적는다 */
  markResultSeen(weekStart: DateKey): Promise<void>;
}

/** 기기 로컬 설정. 서버와 동기화하지 않는다. */
export interface SettingsStore {
  getAlbumTheme(): Promise<AlbumTheme>;
  setAlbumTheme(theme: AlbumTheme): Promise<void>;
  /** 일기장 글자 크기. TEXT_SCALES의 자리 번호 */
  getTextSize(): Promise<number>;
  setTextSize(index: number): Promise<void>;
  getNotify(): Promise<NotifySettings>;
  setNotify(value: NotifySettings): Promise<void>;
  getNewsRead(): Promise<NewsRead>;
  setNewsRead(value: NewsRead): Promise<void>;
}

export interface Repositories {
  couple: CoupleRepository;
  diary: DiaryRepository;
  photos: PhotoRepository;
  schedule: ScheduleRepository;
  wishlist: WishlistRepository;
  notices: NoticeRepository;
  league: LeagueRepository;
  settings: SettingsStore;
}
