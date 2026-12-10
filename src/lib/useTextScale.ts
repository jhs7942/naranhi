import { useEffect, useState } from 'react';

import { useRepositories } from '@/data/DataProvider';
import { TEXT_SCALES } from '@/data/types';

/** 'Aa' 글자 크기. 누를 때마다 보통 → 크게 → 더 크게 → 보통으로 돌고 기기에 기억한다 */
export function useTextScale(): [scale: number, next: () => void] {
  const { settings } = useRepositories();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    settings.getTextSize().then(setIndex, () => undefined);
  }, [settings]);
  const next = () => {
    const to = (index + 1) % TEXT_SCALES.length;
    setIndex(to);
    settings.setTextSize(to).catch(() => undefined);
  };
  return [TEXT_SCALES[index], next];
}
