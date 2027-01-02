/**
 * 이름 뒤에 조사를 붙인다. 받침이 있으면 '이'를 넣어 부른다.
 * 현승 → 현승이가 / 현승이와, 지수 → 지수가 / 지수와
 * 한글로 끝나지 않는 이름은 받침을 알 수 없어 '님'을 붙인다. Alex → Alex님이 / Alex님과
 */
export function withParticle(name: string, particle: '가' | '와' | '에게' | '도' | '는'): string {
  const code = name.charCodeAt(name.length - 1) - 0xac00; // 0xac00 = '가'
  if (!(code >= 0 && code < 11172)) return `${name}님${{ 가: '이', 와: '과', 에게: '에게', 도: '도', 는: '은' }[particle]}`;
  return `${name}${code % 28 > 0 ? '이' : ''}${particle}`;
}
