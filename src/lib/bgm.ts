import AsyncStorage from '@react-native-async-storage/async-storage';

import type { DateKey } from '@/data/types';

/**
 * 일기 쓸 때 까는 배경음악(브금).
 * - 12월 15일~25일: 크리스마스 곡
 * - 그 밖의 날: 'Bedside Warmth' 두 가지 버전 중 하나를 열 때마다 골라 튼다
 */
const CHRISTMAS = require('../../assets/audio/christmas-eve-village.mp3');
const EVERYDAY = [require('../../assets/audio/bedside-warmth.mp3'), require('../../assets/audio/bedside-warmth-2.mp3')];

/** 크리스마스 기간인지. 날짜 키(YYYY-MM-DD)로 판단해 기기 시간대 차이에 흔들리지 않는다 */
export function isChristmasSeason(date: DateKey): boolean {
  const [, month, day] = date.split('-').map(Number);
  return month === 12 && day >= 15 && day <= 25;
}

/** 이날 틀 곡. 평소 곡은 두 버전 중 무작위로 고른다 */
export function bgmTrackFor(date: DateKey): number {
  if (isChristmasSeason(date)) return CHRISTMAS;
  return EVERYDAY[Math.floor(Math.random() * EVERYDAY.length)];
}

/** 브금을 켜 둘지. 한 번 끄면 다음에 일기를 쓸 때도 꺼진 채로 연다 */
const KEY_BGM_ON = 'naranhi.bgm.on';

export async function loadBgmOn(): Promise<boolean> {
  try {
    // 처음에는 켜져 있다
    return (await AsyncStorage.getItem(KEY_BGM_ON)) !== 'false';
  } catch {
    return true;
  }
}

export function saveBgmOn(on: boolean) {
  AsyncStorage.setItem(KEY_BGM_ON, on ? 'true' : 'false').catch(() => undefined);
}
