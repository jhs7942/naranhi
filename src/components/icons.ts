/**
 * assets/figma/* : 피그마에서 받은 SVG 원본
 * assets/icons/* : 피그마에 별도 에셋이 없어 같은 선 굵기·색으로 직접 그린 보조 아이콘
 */
export const icons = {
  bell: require('@/assets/figma/ic-bell.svg'),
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
  chevronDownMd: require('@/assets/figma/ic-chevron-down-md.svg'),
  chevronRightSm: require('@/assets/figma/ic-chevron-right-sm.svg'),
  search: require('@/assets/figma/ic-search.svg'),
  penWhite: require('@/assets/figma/ic-pen-white.svg'),
  filter: require('@/assets/figma/ic-filter.svg'),
  starBadge: require('@/assets/figma/ic-star-badge.svg'),
  imageFab: require('@/assets/figma/ic-image-fab.svg'),
  tabHome: require('@/assets/figma/tab-home-active.svg'),
  tabRecord: require('@/assets/figma/tab-record.svg'),
  tabAlbum: require('@/assets/figma/tab-album.svg'),
  tabSchedule: require('@/assets/figma/tab-schedule.svg'),
  // 보조 아이콘
  chevronLeft: require('@/assets/icons/chevron-left.svg'),
  chevronLeft20: require('@/assets/icons/chevron-left-20.svg'),
  chevronRight20: require('@/assets/icons/chevron-right-20.svg'),
  chevronRight16: require('@/assets/icons/chevron-right-16.svg'),
  plus: require('@/assets/icons/plus-26.svg'),
  heartOutline: require('@/assets/icons/heart-outline.svg'),
  heartFilled: require('@/assets/icons/heart-filled.svg'),
  more: require('@/assets/icons/more.svg'),
  filmRoll: require('@/assets/icons/film-roll.svg'),
  fourcut: require('@/assets/icons/fourcut.svg'),
  triLeft: require('@/assets/icons/tri-left.svg'),
  triRight: require('@/assets/icons/tri-right.svg'),
  caretUpWhite: require('@/assets/icons/caret-up-white.svg'),
  caretDownWhite: require('@/assets/icons/caret-down-white.svg'),
} as const;

export type IconName = keyof typeof icons;
