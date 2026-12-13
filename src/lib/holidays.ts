import type { ImageSource } from 'expo-image';

import type { DateKey } from '@/data/types';

/**
 * 누구나 아는 공개 기념일과 그 아이콘 (피그마 '아이콘 · 기념일 · 위시리스트', 1:14700).
 * 일정 목록에서 이 날의 일정 제목에 기념일 이름이 들어 있으면 제목 옆에 아이콘을 보여 준다.
 */
interface Holiday {
  /** 제목에서 찾을 이름들. 띄어쓰기는 무시한다 */
  names: string[];
  icon: ImageSource;
  /** 양력 날짜 'MM-DD'. 해마다 같은 날 */
  monthDay?: string;
  /** 음력 기념일의 양력 날짜. 해마다 달라서 표로 둔다 */
  dates?: DateKey[];
  /** 설·추석처럼 연휴가 앞뒤로 이어지는 날이면 그만큼 날짜를 넓혀 본다 */
  spreadDays?: number;
}

/** 설날(음력 1월 1일)의 양력 날짜, 2026~2035년 */
const SEOLLAL: DateKey[] = ['2026-02-17', '2027-02-07', '2028-01-27', '2029-02-13', '2030-02-03', '2031-01-23', '2032-02-11', '2033-01-31', '2034-02-19', '2035-02-08'];
/** 추석(음력 8월 15일)의 양력 날짜, 2026~2035년 */
const CHUSEOK: DateKey[] = ['2026-09-25', '2027-09-15', '2028-10-03', '2029-09-22', '2030-09-12', '2031-10-01', '2032-09-19', '2033-09-08', '2034-09-27', '2035-09-16'];

// 날짜가 함께 맞아야 하므로 12월 24일 '크리스마스 이브'는 이브 아이콘, 12월 25일은 크리스마스 아이콘이 된다
const HOLIDAYS: Holiday[] = [
  { names: ['새해', '신정', '1월1일'], monthDay: '01-01', icon: require('@/assets/figma/holiday-new-year.png') },
  { names: ['설날', '설연휴', '구정'], dates: SEOLLAL, spreadDays: 1, icon: require('@/assets/figma/holiday-seollal.png') },
  { names: ['발렌타인', '밸런타인'], monthDay: '02-14', icon: require('@/assets/figma/holiday-valentines-day.png') },
  { names: ['화이트데이'], monthDay: '03-14', icon: require('@/assets/figma/holiday-white-day.png') },
  { names: ['어린이날'], monthDay: '05-05', icon: require('@/assets/figma/holiday-childrens-day.png') },
  { names: ['어버이날'], monthDay: '05-08', icon: require('@/assets/figma/holiday-parents-day.png') },
  { names: ['로즈데이'], monthDay: '05-14', icon: require('@/assets/figma/holiday-rose-day.png') },
  { names: ['키스데이'], monthDay: '06-14', icon: require('@/assets/figma/holiday-kiss-day.png') },
  { names: ['추석', '한가위'], dates: CHUSEOK, spreadDays: 1, icon: require('@/assets/figma/holiday-chuseok.png') },
  { names: ['할로윈', '핼러윈'], monthDay: '10-31', icon: require('@/assets/figma/holiday-halloween.png') },
  { names: ['빼빼로'], monthDay: '11-11', icon: require('@/assets/figma/holiday-pepero-day.png') },
  { names: ['크리스마스이브'], monthDay: '12-24', icon: require('@/assets/figma/holiday-christmas-eve.png') },
  { names: ['크리스마스', '성탄절', '성탄'], monthDay: '12-25', icon: require('@/assets/figma/holiday-christmas.png') },
];

/** 하루를 밀리초로 */
const DAY_MS = 86_400_000;
/** 'YYYY-MM-DD'를 날짜 차이 계산용 숫자(일)로 바꾼다 */
const dayNumber = (key: DateKey) => Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10))) / DAY_MS;

/** 이 기념일이 그 날짜에 해당하는가 */
function onDate(holiday: Holiday, date: DateKey): boolean {
  if (holiday.monthDay) return date.slice(5) === holiday.monthDay;
  const spread = holiday.spreadDays ?? 0;
  return (holiday.dates ?? []).some((d) => Math.abs(dayNumber(d) - dayNumber(date)) <= spread);
}

/**
 * 일정이 공개 기념일이면 그 아이콘을 돌려준다.
 * 날짜와 제목이 함께 맞아야 한다. 12월 20일 '크리스마스 마켓'이나 12월 25일 '송년회'에는 붙지 않는다.
 * 여러 날 일정은 첫날로 본다.
 */
export function holidayIcon(title: string, date: DateKey): ImageSource | undefined {
  const plain = title.replace(/\s+/g, '');
  return HOLIDAYS.find((h) => onDate(h, date) && h.names.some((name) => plain.includes(name)))?.icon;
}
