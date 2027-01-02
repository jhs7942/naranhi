import { colors } from '@/theme/tokens';

/**
 * assets/figma/* : 피그마에서 받은 SVG 원본
 * assets/icons/* : 피그마에 별도 에셋이 없어 같은 선 굵기·색으로 직접 그린 보조 아이콘
 */
export const icons = {
  share: require('@/assets/figma/ic-share.svg'),
  shareWhite: require('@/assets/figma/ic-share-white.svg'),
  copy: require('@/assets/figma/ic-copy.svg'),
  chevronRight18: require('@/assets/figma/ic-chevron-right-18.svg'),
  calendarEmoji: require('@/assets/figma/ic-calendar-emoji.png'),
  kakaoBubble: require('@/assets/figma/ic-kakao-bubble.svg'),
  naver: require('@/assets/figma/ic-naver.svg'),
  google: require('@/assets/figma/ic-google.svg'),
  settings: require('@/assets/figma/ic-settings.svg'),
  refresh: require('@/assets/figma/ic-refresh.svg'),
  refreshMuted: require('@/assets/figma/ic-refresh-muted.svg'),
  pencil: require('@/assets/figma/ic-pencil.svg'),
  heart: require('@/assets/figma/ic-heart.svg'),
  heartWhite: require('@/assets/figma/ic-heart-white.svg'),
  popoverPointer: require('@/assets/figma/popover-pointer.svg'),
  imageSmall: require('@/assets/figma/ic-image-sm.svg'),
  imageWhite: require('@/assets/figma/ic-image-white.svg'),
  photoAttach: require('@/assets/figma/ic-photo-attach.svg'),
  expand: require('@/assets/figma/ic-expand.svg'),
  chevronDown: require('@/assets/figma/ic-chevron-down.svg'),
  chevronDownSm: require('@/assets/figma/ic-chevron-down-sm.svg'),
  chevronRightSm: require('@/assets/figma/ic-chevron-right-sm.svg'),
  search: require('@/assets/figma/ic-search.svg'),
  filter: require('@/assets/figma/ic-filter.svg'),
  starOutline: require('@/assets/icons/star-outline.svg'),
  selectPhotos: require('@/assets/icons/select-photos.svg'),
  starBadge: require('@/assets/figma/ic-star-badge.svg'),
  // 위시리스트 · 일정 추가
  chevronDown18: require('@/assets/figma/ic-chevron-down-18.svg'),
  chevronMore: require('@/assets/figma/ic-chevron-more.svg'),
  checkWhite: require('@/assets/figma/ic-check-white.svg'),
  checkRadio: require('@/assets/figma/ic-check-radio.svg'),
  checkBadge: require('@/assets/figma/ic-check-badge.svg'),
  linkMuted: require('@/assets/figma/ic-link-muted.svg'),
  linkBlue: require('@/assets/figma/ic-link-blue.svg'),
  linkInput: require('@/assets/figma/ic-link-input.svg'),
  linkChip: require('@/assets/figma/ic-link-chip.svg'),
  plusGray: require('@/assets/figma/ic-plus-gray.svg'),
  plusSm: require('@/assets/figma/ic-plus-sm.svg'),
  clear: require('@/assets/figma/ic-clear.svg'),
  x: require('@/assets/figma/ic-x.svg'),
  trashRed: require('@/assets/figma/ic-trash-red.svg'),
  pencilSm: require('@/assets/figma/ic-pencil-sm.svg'),
  searchSm: require('@/assets/figma/ic-search-sm.svg'),
  arrowRightSm: require('@/assets/figma/ic-arrow-right-sm.svg'),
  dotMeet: require('@/assets/figma/dot-meet.svg'),
  dotNormal: require('@/assets/figma/dot-normal.svg'),
  dotAnniversary: require('@/assets/figma/dot-anniversary.svg'),
  // 보조 아이콘
  chevronLeft: require('@/assets/icons/chevron-left.svg'),
  chevronLeft20: require('@/assets/icons/chevron-left-20.svg'),
  chevronRight20: require('@/assets/icons/chevron-right-20.svg'),
  chevronRight16: require('@/assets/icons/chevron-right-16.svg'),
  plus: require('@/assets/icons/plus-26.svg'),
  heartOutline: require('@/assets/icons/heart-outline.svg'),
  heartFilled: require('@/assets/icons/heart-filled.svg'),
  more: require('@/assets/icons/more.svg'),
  fourcut: require('@/assets/icons/fourcut.svg'),
  triLeft: require('@/assets/icons/tri-left.svg'),
  triRight: require('@/assets/icons/tri-right.svg'),
  caretUpWhite: require('@/assets/icons/caret-up-white.svg'),
  caretDownWhite: require('@/assets/icons/caret-down-white.svg'),
  // 홈 (크림색 노트). 선이 밝은 색이라 쓸 때 tint로 색을 정한다
  noteBell: require('@/assets/icons/note-bell.svg'),
  noteSettings: require('@/assets/icons/note-settings.svg'),
  noteBinder: require('@/assets/icons/note-binder.svg'),
  noteFilm: require('@/assets/icons/note-film.svg'),
  noteShuffle: require('@/assets/icons/note-shuffle.svg'),
  noteHome: require('@/assets/icons/note-home.svg'),
  noteRecord: require('@/assets/icons/note-record.svg'),
  notePencil: require('@/assets/icons/note-pencil.svg'),
  noteAlbum: require('@/assets/icons/note-album.svg'),
  noteSchedule: require('@/assets/icons/note-schedule.svg'),
  noteHeart: require('@/assets/icons/note-heart.svg'),
  // 어두운 종이 화면
  wave: require('@/assets/icons/wave.svg'),
  book: require('@/assets/icons/book.svg'),
  music: require('@/assets/icons/music.svg'),
  person: require('@/assets/icons/person.svg'),
  widget: require('@/assets/icons/widget.svg'),
  logout: require('@/assets/icons/logout.svg'),
  unlink: require('@/assets/icons/unlink.svg'),
  download: require('@/assets/icons/download.svg'),
} as const;

export type IconName = keyof typeof icons;

/** 원래 색 그대로 쓰는 아이콘. 나머지는 어두운 바탕에 맞춰 밝게 칠한다 */
const ORIGINAL = new Set<IconName>(['calendarEmoji', 'kakaoBubble', 'naver', 'google', 'heart', 'heartWhite', 'heartFilled', 'popoverPointer', 'starBadge', 'clear', 'dotMeet', 'dotNormal', 'dotAnniversary']);
/** 보조 아이콘. 곁의 회색 글자와 같은 색 */
const QUIET = new Set<IconName>(['arrowRightSm', 'chevronDown18', 'chevronDownSm', 'chevronMore', 'chevronRight16', 'chevronRight18', 'chevronRightSm', 'expand', 'imageSmall', 'linkInput', 'plusGray', 'plusSm', 'refreshMuted', 'searchSm', 'pencilSm', 'x']);
/** 크림색 바탕 위의 체크 */
const CHECKS = new Set<IconName>(['checkWhite', 'checkRadio', 'checkBadge']);

/** tint를 주지 않았을 때의 색 */
export function defaultTint(name: IconName): string | undefined {
  if (ORIGINAL.has(name)) return undefined;
  if (QUIET.has(name)) return colors.gray;
  if (CHECKS.has(name)) return colors.buttonInk;
  if (name === 'trashRed') return colors.dangerText;
  if (name === 'linkBlue' || name === 'linkChip') return colors.do.fg;
  return name === 'linkMuted' ? colors.doneLink : colors.text;
}
