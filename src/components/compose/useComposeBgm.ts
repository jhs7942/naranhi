import { setAudioModeAsync, useAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import type { DateKey } from '@/data/types';
import { bgmTrackFor, loadBgmOn, saveBgmOn } from '@/lib/bgm';

/** 글 쓰는 데 방해되지 않게 작게 깐다 (0~1) */
const BGM_VOLUME = 0.35;

/**
 * 반복·볼륨을 맞추고 켜거나 멈춘다.
 * expo-audio 플레이어는 속성을 바꿔 조작하는 방식이라, 훅 밖의 함수에서 바꾼다
 */
function applyBgm(player: AudioPlayer, on: boolean) {
  player.loop = true;
  player.volume = BGM_VOLUME;
  try {
    if (on) player.play();
    else player.pause();
  } catch {
    // 웹 브라우저가 자동 재생을 막는 등 재생에 실패해도 글쓰기는 계속된다
  }
}

/**
 * 일기 작성 화면의 배경음악.
 * 화면을 열면 저장해 둔 켜짐/꺼짐 설정을 읽어 반복 재생하고, 화면을 닫으면 플레이어가 저절로 풀린다.
 * 곡은 화면을 연 날(today) 기준으로 고른다. 지난 날짜의 일기를 써도 크리스마스 기간엔 크리스마스 곡이 나온다
 */
export function useComposeBgm(today: DateKey) {
  // 열 때 한 번만 곡을 고른다 (다시 그릴 때마다 바뀌지 않게)
  const track = useMemo(() => bgmTrackFor(today), [today]);
  const player = useAudioPlayer(track);
  const [on, setOn] = useState<boolean | undefined>(undefined);

  // 저장된 설정 읽기 + 오디오 모드 (아이폰 무음 스위치를 켜 두면 브금도 나지 않게)
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: false }).catch(() => undefined);
    let alive = true;
    loadBgmOn().then((value) => alive && setOn(value));
    return () => {
      alive = false;
    };
  }, []);

  // 켜짐이면 반복 재생, 꺼짐이면 멈춘다
  useEffect(() => {
    if (on !== undefined) applyBgm(player, on);
  }, [on, player]);

  // 앱을 내렸다가 다시 열면 이어서 튼다 (내려가 있는 동안은 OS가 멈춘다)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && on) applyBgm(player, true);
    });
    return () => sub.remove();
  }, [on, player]);

  const toggle = () => {
    const next = !on;
    setOn(next);
    saveBgmOn(next);
  };

  return { on: on ?? false, ready: on !== undefined, toggle };
}
