/**
 * 네이버 로그인용 사용자 정보 변환 함수 (Supabase Edge Function, Deno에서 돈다).
 *
 * Supabase의 사용자 지정 OAuth 로그인은 사용자 정보 주소(UserInfo URL)가
 * { sub, email, name } 같은 평평한 모양을 돌려준다고 기대한다.
 * 그런데 네이버 프로필 API는 { resultcode, message, response: { id, email, ... } }처럼
 * response 안에 한 번 감싸서 돌려준다. 이 함수가 그 사이에서 모양만 바꿔 준다.
 *
 * 흐름: Supabase → (네이버 접근 토큰을 Bearer로 붙여) 이 함수 → 네이버 프로필 API → 평평하게 바꿔 돌려줌
 * Supabase가 네이버 토큰으로 부르므로, 이 함수는 'JWT 검증'을 꺼서 배포해야 한다.
 */

const NAVER_PROFILE_URL = 'https://openapi.naver.com/v1/nid/me';

/** 네이버 프로필 응답 중 쓰는 부분 */
interface NaverProfile {
  resultcode?: string;
  response?: {
    id?: string;
    email?: string;
    name?: string;
    nickname?: string;
    profile_image?: string;
  };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  // Supabase가 붙여 준 네이버 접근 토큰을 그대로 네이버에 넘긴다. 토큰은 어디에도 저장하지 않는다
  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'missing_token' }, 401);

  const res = await fetch(NAVER_PROFILE_URL, { headers: { Authorization: authorization } });
  const body = (await res.json().catch(() => undefined)) as NaverProfile | undefined;
  const profile = body?.response;
  // resultcode '00'이 성공. 토큰이 틀렸거나 만료되면 다른 값이 온다
  if (!res.ok || body?.resultcode !== '00' || !profile?.id) return json({ error: 'naver_profile_failed' }, 401);

  return json({
    // sub: 네이버가 이 앱에 대해 사용자마다 고정으로 주는 번호. Supabase가 계정을 구분하는 값
    sub: profile.id,
    email: profile.email,
    // 네이버 계정에 등록된 이메일이라 확인된 이메일로 본다.
    // false로 두면 Supabase가 확인 메일을 보내며 로그인을 막는다
    email_verified: Boolean(profile.email),
    name: profile.name ?? profile.nickname,
    nickname: profile.nickname,
    picture: profile.profile_image,
  });
});
