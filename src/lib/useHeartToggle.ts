import { useRef } from 'react';

import { useToast } from '@/components/Toast';
import { useRepositories } from '@/data/DataProvider';
import type { MemberId } from '@/data/types';

/**
 * 하트는 화면을 먼저 바꾸고 저장한다. 요청은 누른 순서대로 하나씩 보내므로 연달아 눌러도 마지막 상태가 남는다.
 * flip은 화면의 하트 상태를 한 번 뒤집는 함수다.
 * 실패하면 한 번 더 뒤집지 않고 reload로 저장소 값을 다시 읽는다.
 * 기다리는 사이 화면을 새로 불러왔으면 되뒤집기가 엉뚱한 쪽으로 가기 때문이다.
 */
export function useHeartToggle(reload: () => void) {
  const repos = useRepositories();
  const toast = useToast();
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  return (entryId: string, memberId: MemberId, flip: () => void) => {
    flip();
    queue.current = queue.current
      .then(() => repos.diary.toggleHeart(entryId, memberId))
      .catch(() => {
        reload();
        toast('하트를 남기지 못했어요');
      });
  };
}
