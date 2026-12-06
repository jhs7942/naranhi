import type {
  AlbumTheme,
  Couple,
  DateKey,
  DiaryEntry,
  MemberId,
  NewDiaryEntry,
  Photo,
  ScheduleEvent,
  WishItem,
} from './types';

/**
 * 백엔드(Supabase 등)가 정해지면 이 인터페이스의 구현만 바꾼다.
 * 화면은 인터페이스에만 의존한다.
 */
export interface CoupleRepository {
  getCouple(): Promise<Couple>;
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
  listEvents(): Promise<ScheduleEvent[]>;
}

export interface WishlistRepository {
  listItems(): Promise<WishItem[]>;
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
