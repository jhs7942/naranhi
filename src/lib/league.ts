import type { League, LeagueDivision, LeagueState } from '@/data/types';
import { QUIZ_SIZE } from '@/lib/quiz';

/** 낮은 등급부터. 서버의 tier 숫자가 이 배열의 자리 번호다. 색은 피그마 L6의 티켓 색 */
export const TIERS = [
  { name: '브론즈', color: '#d9a07c' },
  { name: '실버', color: '#cdd1d6' },
  { name: '골드', color: '#e9c766' },
  { name: '플레', color: '#a5dccd' },
  { name: '에메랄드', color: '#86c99a' },
  { name: '다이아', color: '#a9c0f2' },
  { name: '마스터', color: '#cdb0ea' },
  { name: '챌린저', color: '#f58a62' },
] as const;

export const DIVISION_LABEL: Record<LeagueDivision, string> = { girlfriend: '여자친구', boyfriend: '남자친구' };

/** 하루 점수. 실제로 매기는 것은 서버다 (docs/sql/2027-01-01-weekly-league.sql, 2027-01-02-solo-quiz.sql) */
export const DAILY_POINTS = { wrote: 10, withPhoto: 3, hearted: 2 } as const;
/** 퀴즈는 맞힌 문제마다 1점 */
export const DAILY_MAX = DAILY_POINTS.wrote + DAILY_POINTS.withPhoto + DAILY_POINTS.hearted + QUIZ_SIZE;

export function todayPoints(today: League['today']): number {
  return (today.wrote ? DAILY_POINTS.wrote : 0) + (today.withPhoto ? DAILY_POINTS.withPhoto : 0) + (today.hearted ? DAILY_POINTS.hearted : 0) + today.quiz;
}

/** 등급 이름은 모두 받침이 없어 '로'만 붙인다 */
const toTier = (tier: number) => `${TIERS[tier].name}로`;

/** 승급권까지 모자란 점수. 이미 승급권이거나 승급할 등급이 없으면 0 */
export function pointsToUp(league: League): number {
  const me = league.rows.find((r) => r.isMe);
  const cut = league.rows.filter((r) => r.zone === 'up').at(-1);
  return me && cut && me.zone !== 'up' ? cut.points - me.points : 0;
}

/** 순위 화면 맨 위 한 줄 */
export function standingLine(league: League): string {
  const me = league.rows.find((r) => r.isMe);
  if (me?.zone === 'up') return `이대로면 ${toTier(league.tier + 1)} 올라가요`;
  const gap = pointsToUp(league);
  if (gap > 0) return `${gap}점만 더 모으면 ${toTier(league.tier + 1)} 올라가요`;
  return me?.zone === 'down' ? '조금만 더 남겨 볼까요?' : `이번 주도 ${TIERS[league.tier].name}예요`;
}

export const upLine = (tier: number) => `여기까지 ${toTier(tier + 1)} 올라가요`;
export const downLine = (tier: number) => `여기부터 ${toTier(tier - 1)} 내려가요`;

/** 지난주 결과 화면의 제목과 결과 등급 */
export function resultOf(result: NonNullable<League['lastResult']>): { tier: number; title: string; body: string } {
  const tier = result.tier + (result.outcome === 'up' ? 1 : result.outcome === 'down' ? -1 : 0);
  if (result.outcome === 'up') return { tier, title: `${toTier(tier)} 올라갔어요`, body: '이번 주는 새로운 사람들과 겨뤄요.' };
  if (result.outcome === 'down') return { tier, title: `${toTier(tier)} 내려왔어요`, body: `이번 주에 상위 25%에 들면 다시 ${TIERS[result.tier].name}예요.` };
  return { tier, title: `이번 주도 ${TIERS[tier].name}예요`, body: result.short ? `승급까지 ${result.short}점이 모자랐어요.` : '이번 주도 함께 남겨 봐요.' };
}

/** 홈의 리그 한 줄. 서버에 리그가 없거나 아직 참가 전이면 undefined */
export function homeLine(state: LeagueState): { value: string; note?: string; href: '/league' | '/league/result' } | undefined {
  if (state.status !== 'joined') return undefined;
  const { league, resultSeen } = state;
  if (!resultSeen) return { value: '지난주 결과 보기', href: '/league/result' };
  const me = league.rows.find((r) => r.isMe);
  const tier = TIERS[league.tier].name;
  if (!me) return { value: tier, note: league.settling ? '오전 9시에 시작해요' : '아직 순위가 없어요', href: '/league' };
  const gap = pointsToUp(league);
  return { value: `${tier} ${me.place}위`, note: me.zone === 'up' ? '승급권' : gap > 0 ? `승급까지 ${gap}점` : undefined, href: '/league' };
}
