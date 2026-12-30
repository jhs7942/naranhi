import AsyncStorage from '@react-native-async-storage/async-storage';

import type { DateKey } from '@/data/types';

/**
 * 일기 쓸 때 까는 배경음악(브금).
 * - 12월 15일~25일: 크리스마스 곡
 * - 그 밖의 날: 평소 곡
 *
 * 두 곡 모두 Suno Pro 구독 중에 만들고 내려받았다 (2026-12-30, 상업적 이용 가능)
 * - 평소: https://suno.com/song/f36f9282-ee3f-4c5f-822c-764a62d53d71
 * - 크리스마스: https://suno.com/song/d3104d56-e1ee-41a9-8d09-72409fae2fe9
 */
const CHRISTMAS = require('../../assets/audio/diary-christmas.mp3');
const EVERYDAY = require('../../assets/audio/diary-everyday.mp3');

/** 크리스마스 기간인지. 날짜 키(YYYY-MM-DD)로 판단해 기기 시간대 차이에 흔들리지 않는다 */
export function isChristmasSeason(date: DateKey): boolean {
  const [, month, day] = date.split('-').map(Number);
  return month === 12 && day >= 15 && day <= 25;
}

/** 이날 틀 곡 */
export function bgmTrackFor(date: DateKey): number {
  return isChristmasSeason(date) ? CHRISTMAS : EVERYDAY;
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
