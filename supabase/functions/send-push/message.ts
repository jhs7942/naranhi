/**
 * 푸시 문구. 계산만 하고 서버나 Expo는 부르지 않는다.
 * 잠금화면에 보이므로 일기 내용은 넣지 않는다.
 * 문구와 여는 화면은 앱 알림함(src/lib/news.ts의 buildNews)과 맞춘다.
 */

/** DB 함수 push_targets의 한 줄 */
export interface PushTarget {
  token: string;
  kind: 'entry' | 'heart' | 'miss' | 'disconnected';
  actor_name: string | null;
  entry_id: string | null;
  /** 'YYYY-MM-DD' */
  entry_date: string | null;
}

export interface PushText {
  title: string;
  body: string;
  /** 누르면 열 화면. 앱의 NotificationOpener가 연다 */
  url: string;
}

/** 이름에 '가'를 붙인다. 현승 → 현승이가, 지수 → 지수가, Alex → Alex님이 (앱의 src/lib/korean.ts와 같은 규칙) */
function subject(name: string | null): string {
  if (!name) return '상대가';
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  if (!(code >= 0 && code < 11172)) return `${name}님이`;
  return `${name}${code % 28 > 0 ? '이' : ''}가`;
}

/** '2026-12-05' → '12월 5일' */
function monthDay(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${month}월 ${day}일`;
}

/** 한국 시각의 오늘 'YYYY-MM-DD' */
function todayInKorea(now: number): string {
  return new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function pushText({ kind, actor_name, entry_id, entry_date }: PushTarget, now: number): PushText {
  const who = subject(actor_name);
  switch (kind) {
    case 'entry': {
      const day = !entry_date || entry_date === todayInKorea(now) ? '오늘' : monthDay(entry_date);
      return { title: `${who} ${day} 얘기를 남겼어요`, body: '기록 읽기', url: entry_id ? `/story/${entry_id}` : '/news' };
    }
    case 'heart':
      return { title: `${who} 하트를 눌렀어요`, body: entry_date ? `${monthDay(entry_date)}에 남긴 내 기록` : '내 기록', url: entry_date ? `/record/${entry_date}` : '/news' };
    case 'miss':
      // 알림함에서 누르면 답장을 물으므로 알림함을 연다
      return { title: `${who} 보고 싶대요`, body: '나도 보고 싶다고 전해볼까요?', url: '/news' };
    case 'disconnected':
      return { title: '커플 연결이 해제됐어요', body: '한 달 안에 다시 연결하면 기록이 돌아와요', url: '/connect/invite' };
  }
}
