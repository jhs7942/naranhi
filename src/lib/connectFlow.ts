import type { InviteStatus } from '@/data/types';

/**
 * '나중에 연결하고 먼저 써 보기'를 누르면 이번 실행 동안은 연결 화면을 다시 띄우지 않는다.
 * 저장하지 않으므로, 혼자인 동안에는 앱을 새로 켤 때 연결 화면이 다시 나온다.
 */
let skipped = false;
export const skipConnect = () => {
  skipped = true;
};
export const isConnectSkipped = () => skipped;

/** 초대 코드를 쓸 수 없을 때 보여 줄 말 */
export function inviteMessage(status: InviteStatus): string | undefined {
  switch (status) {
    case 'ok':
    case 'connected':
      return undefined;
    case 'expired':
      return '만료된 코드예요. 상대에게 새 코드를 받아 주세요.';
    case 'own_code':
      return '내가 만든 코드예요. 상대가 보낸 코드를 입력해 주세요.';
    case 'already_connected':
      return '이미 연결되어 있어요.';
    case 'inviter_unavailable':
      return '상대가 이미 다른 사람과 연결되어 있어요.';
    case 'rate_limited':
      return '여러 번 틀렸어요. 잠시 뒤 다시 시도해 주세요.';
    default:
      return '코드를 찾지 못했어요. 다시 확인해 주세요.';
  }
}

/** 남은 시간 '23:41' (시:분) */
export function remaining(expiresAt: string, now: number): string {
  const minutes = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 60_000));
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function inviteShareText(code: string): string {
  return `나란히에서 같이 기록해요.\n앱에서 '받은 코드 입력하기'를 누르고 이 코드를 넣어 주세요.\n\n${code}`;
}
