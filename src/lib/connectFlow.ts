import * as Clipboard from 'expo-clipboard';
import { router, type Href } from 'expo-router';
import { Share } from 'react-native';

import type { Repositories } from '@/data/repositories';
import type { InviteStatus } from '@/data/types';

/** 쌓인 연결 화면을 모두 걷어 내고 옮긴다. 뒤로 가기로 연결 화면에 되돌아가지 않는다 */
export function resetTo(href: Href) {
  if (router.canDismiss()) router.dismissAll();
  router.replace(href);
}

/** 앞 화면이 있으면 뒤로, 앱을 새로 켜 바로 열린 화면이면 정해 둔 앞 단계로 간다 */
export function backOr(href: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(href);
}

/**
 * '나중에 연결하고 먼저 써 보기'를 누르면 이번 실행 동안은 연결 화면을 다시 띄우지 않는다.
 * 저장하지 않으므로, 혼자인 동안에는 앱을 새로 켤 때 연결 화면이 다시 나온다.
 * 누른 계정만 미룬다. 저장소(repos)는 계정마다 새로 만들어지므로 그것으로 계정을 구분한다.
 * (전에는 그냥 true/false라서, 로그아웃하고 다른 계정으로 들어와도 연결 화면이 건너뛰어졌다)
 */
let skippedFor: Repositories | undefined;
export const skipConnect = (repos: Repositories) => {
  skippedFor = repos;
};
const isConnectSkipped = (repos: Repositories) => skippedFor === repos;

/** 아직 혼자면 이어서 할 커플 연결 화면, 이미 연결됐거나 미뤘으면 undefined (닉네임 → 내 생일 → 처음 만난 날 → 내 초대 코드) */
export async function nextConnectStep(repos: Repositories): Promise<Href | undefined> {
  const [couple, birthday] = await Promise.all([repos.couple.getCouple(), repos.couple.getMyBirthday()]);
  if (couple.members.length >= 2 || isConnectSkipped(repos)) return undefined;
  // 전에 하다 만 단계부터 이어서 보여 준다
  // 생일을 아직 안 넣었으면 처음부터: 닉네임을 먼저 정하고 생일로 넘어간다
  if (!birthday) return '/connect/nickname';
  return couple.startDate ? '/connect/invite' : '/connect/start-date';
}

/** 연결 상태가 나빠 코드를 확인하지 못했을 때 */
export const CHECK_FAILED = '확인하지 못했어요.\n잠시 뒤 다시 시도해 주세요.';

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
      return '코드를 찾지 못했어요.\n받은 코드를 다시 확인해주세요.';
  }
}

/** 남은 시간 '23시간 41분' */
export function remaining(expiresAt: string, now: number): string {
  const minutes = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 60_000));
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}시간 ${minutes % 60}분` : `${minutes}분`;
}

function inviteShareText(code: string): string {
  return `나란히에서 같이 기록해요.\n앱에서 '초대 코드를 받았어요'를 누르고 이 코드를 넣어 주세요.\n\n${code}`;
}

type ShareResult = 'sent' | 'copied' | 'cancelled' | 'failed';

/** 공유 결과마다 토스트로 알릴 말. 공유 창에서 끝난 일은 따로 알리지 않는다 */
export const SHARE_NOTICE: Record<ShareResult, string | undefined> = {
  sent: undefined,
  cancelled: undefined,
  copied: '초대 글을 복사했어요',
  failed: '초대를 보내지 못했어요. 코드를 직접 알려 주세요.',
};

/** 공유 창으로 초대를 보낸다. 공유 창을 열 수 없는 환경(웹 등)에서는 초대 글을 복사해 둔다 */
export async function shareInvite(code: string): Promise<ShareResult> {
  const message = inviteShareText(code);
  try {
    const result = await Share.share({ message });
    return result.action === Share.dismissedAction ? 'cancelled' : 'sent';
  } catch {
    const copied = await Clipboard.setStringAsync(message).catch(() => false);
    return copied ? 'copied' : 'failed';
  }
}
