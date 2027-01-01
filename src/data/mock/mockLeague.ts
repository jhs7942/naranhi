import type { LeagueRepository } from '../repositories';
import type { League, LeagueDivision, LeagueRow } from '../types';

/** 피그마 L4·L5의 순위. 7위가 나 */
const OTHERS: [string, number][] = [
  ['졸린 붕어빵', 60], ['새벽 세탁기', 58], ['느긋한 수달', 55], ['구운 고구마', 53], ['창가 선인장', 51], ['바쁜 다람쥐', 48],
  ['늦잠 펭귄', 43], ['우산 든 곰', 41], ['비 오는 날', 38], ['달밤 고양이', 36], ['식은 코코아', 35], ['짝짝이 양말', 33], ['골목 가로등', 30],
  ['낮잠 너구리', 28], ['첫눈 강아지', 25], ['조용한 오리', 23], ['새콤한 귤', 20], ['느린 거북이', 13], ['막차 승객', 10],
];
const MY_POINTS = 45;
const NICKNAMES = ['밤샘 라디오', '포근한 가로등', '산책하는 귤', '말랑한 펭귄'];

/** 목업 리그. 참가한 뒤 글을 하나 쓰면 순위가 보인다. 앱을 다시 켜면 처음으로 돌아간다 */
export function createMockLeague(hasWritten: () => Promise<boolean>): LeagueRepository {
  let joined: { division: LeagueDivision; nickname: string } | undefined;
  let resultSeen = false;
  let draws = 0;
  return {
    async getLeague() {
      if (!joined) return { status: 'notJoined' };
      const wrote = await hasWritten();
      const league: League = {
        ...joined,
        tier: 1,
        weekStart: '2026-11-30',
        settling: false,
        today: { wrote, withPhoto: false, hearted: false },
        rows: wrote ? rows(joined.nickname) : [],
        lastResult: { weekStart: '2026-11-23', outcome: 'up', tier: 0, place: 3, points: 61, days: 5, short: 0 },
      };
      return { status: 'joined', league, resultSeen };
    },
    drawNickname: async () => NICKNAMES[draws++ % NICKNAMES.length],
    join: async (division, nickname) => {
      joined = { division, nickname };
    },
    leave: async () => {
      joined = undefined;
    },
    markResultSeen: async () => {
      resultSeen = true;
    },
  };
}

function rows(nickname: string): LeagueRow[] {
  return [...OTHERS, [nickname, MY_POINTS] as const]
    .sort((a, b) => b[1] - a[1])
    .map(([name, points], i) => ({ place: i + 1, nickname: name, points, zone: i < 5 ? 'up' : i >= 15 ? 'down' : 'stay', isMe: name === nickname }));
}
