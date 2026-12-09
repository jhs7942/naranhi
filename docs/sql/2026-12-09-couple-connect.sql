-- 2단계(커플 연결) 서버 수정안. 2026-12-09 운영 서버에 적용함.
-- Supabase SQL Editor에서 실행했다 (은서 요청). 다시 실행해도 안전하다 (if not exists / or replace).
-- 새 열과 새 함수만 더한다. 기존 표의 데이터와 기존 함수는 바꾸지 않는다.
-- 적용 전에도 앱은 동작한다 (생일은 기기에만 저장되고, 초대 화면에 처음 만난 날이 안 보인다).

begin;

-- 1) 생일 (양력). 읽기·쓰기는 profiles의 기존 권한 규칙을 따른다: 나와 상대만 읽고, 내 것만 고친다
alter table public.profiles
  add column if not exists birthday date check (birthday >= date '1900-01-01');
comment on column public.profiles.birthday is '생일 (양력). null = 아직 입력 안 함';
grant update (birthday) on public.profiles to authenticated;

-- 2) 초대받은 사람이 수락하기 전에 "우리가 처음 만난 날"을 볼 수 있게 한다.
--    코드 확인과 시도 횟수 제한은 기존 preview_invite에 그대로 맡기고,
--    쓸 수 있는 코드(status = 'ok')일 때만 초대한 사람이 정한 날짜를 붙인다
create or replace function public.preview_invite_with_date(p_code text)
returns table (status text, inviter_name text, start_date date)
language sql
volatile
security definer
set search_path = ''
as $$
  select p.status, p.inviter_name, c.start_date
    from public.preview_invite(p_code) p
    left join public.couple_invites i
      on p.status = 'ok' and i.code = p.code and i.closed_at is null
    left join public.couples c
      on c.id = private.active_couple_of(i.inviter_id);
$$;

-- 로그인한 사람만 부를 수 있다
revoke execute on function public.preview_invite_with_date(text) from public, anon;
grant execute on function public.preview_invite_with_date(text) to authenticated;

commit;

-- 앱(API)이 새 열과 함수를 바로 알아보게 한다
notify pgrst, 'reload schema';

-- 되돌리기 (생일 데이터가 지워지니 주의)
--   drop function public.preview_invite_with_date(text);
--   alter table public.profiles drop column birthday;
