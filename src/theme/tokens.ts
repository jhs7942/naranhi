import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/** 피그마 '나란히 커플 다이어리' 기준 색상. docs/figma-notes.md 참고. */
export const colors = {
  ink: '#191a18',
  text2: '#5a5c57',
  gray: '#7b7d77',
  muted: '#999991',
  handInk: '#3a3834',
  white: '#ffffff',
  surface: '#f4f4f1',
  surfaceAlt: '#e9e9e5',
  albumBg: '#f3f2ee',
  photoBg: '#dcdad4',
  border: '#e7e7e2',
  dashed: '#d6d4cc',
  paper: '#f7f6f2',
  /** 위시리스트 · 바텀시트 */
  track: '#e2e1dc',
  checkbox: '#b9bab4',
  sheetCard: '#faf9f6',
  hint: '#a3a49e',
  disabled: '#c9c9c3',
  grabber: '#d9d8d3',
  doneText: '#9a9b95',
  doneLink: '#8fa3d0',
  red: '#e5484d',
  green: '#2fa45f',
  danger: '#cf3a2e',
  /** 커플 연결의 차분한 경고색 (글자 / 테두리) */
  warn: '#b56d65',
  warnBorder: '#cc7f77',
  redSoft: '#fdeded',
  seo: { bg: '#faeedd', fg: '#c9741f' },
  do: { bg: '#e6ecf8', fg: '#3e63b8' },
  notebook: {
    page: '#fbf8f1',
    pageBack: '#f1ece0',
    pageBack2: '#e8e2d4',
    rule: '#e6dfcf',
    divider: '#d9d1bf',
    track: '#d9d6ce',
    buttonBorder: '#dad7cf',
  },
  /** 바인더 디자인의 재료 색 (피그마 OScDc7G0ghXQG6l9xsBlFI '나란히 색') */
  binder: {
    leather: '#2b2321',
    nav: '#211d1c',
    navActive: '#493f3b',
    navBorder: 'rgba(255,255,255,0.12)',
    onDark: '#ffffff',
    onDarkSoft: 'rgba(255,255,255,0.72)',
    label: '#f6f4ef',
    labelInk: '#1d1c22',
    paper: '#f4f2ec',
    paperSoft: '#e7e4dd',
    paperText: '#55524c',
    paperCaption: '#6a665f',
    paperRule: 'rgba(50,55,80,0.38)',
    /** 커플이 쓴 글의 볼펜 색 */
    pen: '#2452c8',
    /** 배경 흐림 없이 글이 읽히도록 피그마(56%)보다 덜 비치게 한다 */
    tracing: 'rgba(247,246,242,0.8)',
    sleeve: 'rgba(226,219,213,0.16)',
    spine: 'rgba(228,224,219,0.74)',
    hole: '#231c1a',
    ticket: '#a8d2ea',
    ticketInk: '#1b2a33',
    ticketCut: 'rgba(20,40,55,0.5)',
    news: '#ff8a1e',
  },
  /** 홈 필름 보기: 화면을 세로로 지나가는 필름 띠 */
  filmRoll: {
    base: '#0e0b09',
    hole: '#372d2a',
    edge: '#ff8a1e',
    /** 띠 위아래를 어둡게 덮는 색 */
    fade: '#1b1513',
    tape: 'rgba(226,214,186,0.6)',
    meta: '#2b2a33',
    rule: 'rgba(255,255,255,0.2)',
    soft: 'rgba(255,255,255,0.68)',
    off: 'rgba(255,255,255,0.6)',
  },
  film: {
    strip: '#161614',
    frame: '#2a2a27',
    frameEmpty: '#22221f',
    sprocket: '#ecebe6',
    label: '#d9a441',
    stamp: '#ff8a2b',
  },
} as const;

/** expo-google-fonts 패키지에서 로드하는 폰트 이름. 피그마 폰트와 같은 서체라 대체 폰트 없음. */
export const fonts = {
  regular: 'NotoSansKR_400Regular',
  medium: 'NotoSansKR_500Medium',
  bold: 'NotoSansKR_700Bold',
  batang: 'GowunBatang_400Regular',
  batangBold: 'GowunBatang_700Bold',
  /** 피그마 'Nanum Pen' = Google Fonts 'Nanum Pen Script' */
  pen: 'NanumPenScript_400Regular',
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
  monoSemiBold: 'IBMPlexMono_600SemiBold',
  /** 홈의 큰 날짜 */
  serifItalic: 'InstrumentSerif_400Regular_Italic',
  /** 초대 코드 (피그마 'Cousine Bold') */
  code: 'Cousine_700Bold',
} as const;

export function text(
  family: keyof typeof fonts,
  size: number,
  lineHeight?: number,
  color: string = colors.ink,
  extra?: TextStyle,
): TextStyle {
  return {
    fontFamily: fonts[family],
    fontSize: size,
    ...(lineHeight ? { lineHeight } : null),
    color,
    // Android 폰트 상하 여백 제거 (피그마 line-height와 맞추기)
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
    ...extra,
  };
}

/** 그림자: iOS/Web은 boxShadow, Android는 elevation 보조 */
export function shadow(css: string, elevation = 4): ViewStyle {
  return { boxShadow: css, ...(Platform.OS === 'android' ? { elevation } : null) };
}

export const shadows = {
  card: shadow('0px 8px 10px rgba(41,36,31,0.16), 0px 1px 1px rgba(41,36,31,0.06)', 6),
  fab: shadow('0px 6px 18px rgba(0,0,0,0.22)', 8),
  polaroid: shadow('0px 4px 10px rgba(40,36,30,0.10)', 3),
  fourCut: shadow('0px 4px 10px rgba(40,36,30,0.12)', 3),
  popover: shadow('0px 6px 18px rgba(0,0,0,0.22)', 8),
  film: shadow('0px 2px 6px rgba(0,0,0,0.12)', 2),
  paper: shadow('0px 2px 6px rgba(40,36,30,0.10)', 2),
  /** 바인더 디자인: 속지 위에 놓인 종이와 하단 메뉴 */
  nav: shadow('0px 6px 16px rgba(0,0,0,0.35)', 8),
  print: shadow('7px 14px 33px rgba(0,0,0,0.30), 3px 4px 9px rgba(0,0,0,0.22), 1px 1px 1px rgba(0,0,0,0.30)', 0),
  slip: shadow('4px 8px 21px rgba(0,0,0,0.20), 2px 3px 6px rgba(0,0,0,0.15), 1px 1px 1px rgba(0,0,0,0.25)', 0),
  sleeve: shadow('10px 22px 34px rgba(0,0,0,0.50)', 0),
  filmRoll: shadow('0px 20px 40px rgba(0,0,0,0.50)', 0),
} as const;

export const layout = {
  /** 피그마 화면 폭 */
  designWidth: 390,
  screenPadding: 20,
  /** 하단 메뉴의 둥근 막대 높이 */
  tabBarHeight: 64,
} as const;
