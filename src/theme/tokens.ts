import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * 피그마 '기억의 서랍' 기준 색상. 바탕은 어두운 종이(ground)이고 그 위에 밝은 종이(sheet, card)를 얹는다.
 * 어두운 바탕 위의 글자는 text·text2·gray, 밝은 종이 위의 글자는 ink·inkSoft를 쓴다.
 */
export const colors = {
  ground: '#2b2321',
  groundViolet: '#302f38',
  groundFilm: '#0c0b0a',
  /** 어두운 바탕 위의 글자 */
  text: '#fbf8f3',
  text2: 'rgba(255,255,255,0.76)',
  gray: 'rgba(255,255,255,0.62)',
  muted: 'rgba(255,255,255,0.5)',
  hint: 'rgba(255,255,255,0.42)',
  /** 밝은 종이 위의 글자 */
  ink: '#1d1c22',
  inkSoft: '#5d584f',
  inkLine: 'rgba(29,28,34,0.14)',
  /** 펜으로 쓴 글씨 */
  pen: '#2452c8',
  white: '#ffffff',
  /** 모든 종이의 바탕색. 위에 홈 노트와 같은 종이 질감을 깐다 */
  paper: '#f5e9c9',
  /** 버튼: 크림색(주), 갈색(보조) */
  button: '#f6f4ef',
  buttonInk: '#1d1c22',
  buttonPlain: '#403633',
  buttonPlainBorder: 'rgba(255,255,255,0.24)',
  surface: '#382f2c',
  surfaceAlt: '#463b37',
  photoBg: 'rgba(255,255,255,0.2)',
  border: 'rgba(255,255,255,0.1)',
  panel: '#302826',
  panelBorder: 'rgba(255,255,255,0.15)',
  dim: 'rgba(8,6,5,0.56)',
  track: 'rgba(255,255,255,0.18)',
  checkbox: 'rgba(255,255,255,0.4)',
  disabled: 'rgba(255,255,255,0.3)',
  grabber: 'rgba(255,255,255,0.3)',
  doneText: 'rgba(255,255,255,0.5)',
  doneLink: 'rgba(143,176,255,0.6)',
  orange: '#ff8a1e',
  sky: '#a8d2ea',
  skyInk: '#1b2a33',
  skyLine: 'rgba(20,40,55,0.5)',
  red: '#ff8d7d',
  green: '#6cc48d',
  /** 되돌릴 수 없는 일: 버튼 바탕 / 글자 */
  danger: '#e2553f',
  dangerText: '#ff9a8a',
  warn: '#ffb09f',
  redSoft: 'rgba(226,85,63,0.22)',
  /** 글쓴이 색. fg는 어두운 바탕, ink는 종이 위 */
  seo: { bg: 'rgba(255,157,85,0.2)', fg: '#ff9d55', ink: '#e0711a' },
  do: { bg: 'rgba(126,162,255,0.2)', fg: '#8fb0ff', ink: '#2452c8' },
  /** 홈: 어두운 종이 바탕 위의 크림색 노트 */
  note: {
    ground: '#1d1817',
    cream: '#fff9ef',
    creamDim: '#c7bfb6',
    leaf: '#eae1d5',
    leafBack: '#d7c9b9',
    print: '#fffdf8',
    ink: '#332a25',
    inkSoft: '#675e57',
    stamp: '#a24937',
    seo: '#c67457',
    do: '#476fac',
    dot: '#f2a382',
    bar: '#292423',
    barBorder: '#463d39',
    button: '#fbf3e4',
    buttonInk: '#302522',
  },
  /** 사진을 못 불러온 자리 */
  photoEmpty: '#e3dfd3',
  film: {
    strip: '#161614',
  },
} as const;

/** expo-google-fonts 패키지에서 로드하는 폰트 이름. 피그마 폰트와 같은 서체라 대체 폰트 없음. */
export const fonts = {
  regular: 'NotoSansKR_400Regular',
  medium: 'NotoSansKR_500Medium',
  bold: 'NotoSansKR_700Bold',
  batang: 'GowunBatang_400Regular',
  batangBold: 'GowunBatang_700Bold',
  /** 날짜처럼 크게 쓰는 숫자. 글씨체를 바꾸려면 여기만 고친다 */
  numeral: 'GowunBatang_400Regular',
  /** 피그마 'Nanum Pen' = Google Fonts 'Nanum Pen Script' */
  pen: 'NanumPenScript_400Regular',
  mono: 'IBMPlexMono_400Regular',
  monoSemiBold: 'IBMPlexMono_600SemiBold',
  /** 초대 코드 (피그마 'Cousine Bold') */
  code: 'Cousine_700Bold',
} as const;

export function text(
  family: keyof typeof fonts,
  size: number,
  lineHeight?: number,
  color: string = colors.text,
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

/** boxShadow를 못 그리는 안드로이드 8 이하에서만 elevation을 쓴다. elevation이 있으면 겹쳐 놓은 종이의 앞뒤가 바뀐다 */
const OLD_ANDROID = Platform.OS === 'android' && Number(Platform.Version) < 28;
export function shadow(css: string, elevation = 4): ViewStyle {
  return OLD_ANDROID ? { elevation } : { boxShadow: css };
}

export const shadows = {
  card: shadow('0px 8px 10px rgba(41,36,31,0.16), 0px 1px 1px rgba(41,36,31,0.06)', 6),
  polaroid: shadow('0px 4px 10px rgba(40,36,30,0.10)', 3),
  popover: shadow('0px 6px 18px rgba(0,0,0,0.22)', 8),
  film: shadow('0px 2px 6px rgba(0,0,0,0.12)', 2),
  /** 바탕에 놓인 종이 */
  paper: shadow('7px 14px 33px rgba(0,0,0,0.3), 3px 4px 9px rgba(0,0,0,0.22), 1px 1px 1px rgba(0,0,0,0.3)', 6),
  button: shadow('0px 10px 22px rgba(0,0,0,0.4)', 6),
} as const;

export const layout = {
  /** 피그마 화면 폭 */
  designWidth: 390,
  screenPadding: 20,
  /** 떠 있는 탭 바 높이와, 화면 아래에서 띄우는 최소 간격 */
  noteBarHeight: 72,
  noteBarGap: 18,
} as const;
