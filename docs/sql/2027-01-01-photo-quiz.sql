-- 사진 퀴즈 '언제의 우리일까?'의 답. 2027-01-01 운영 서버에 적용함 (마이그레이션 이름 photo_quiz).
-- 다시 실행해도 안전하다. 기존 표와 함수는 바꾸지 않는다.
-- 이 함수가 없는 서버에서는 앱이 내 답만 기기에 저장하고 상대의 답 칸을 숨긴다.
-- 개인정보 처리방침의 '받는 개인정보'에 퀴즈에서 고른 달을 적어 두었다.
-- 문제(사진과 네 달)는 앱이 날짜로 정하므로 서버에는 사진 id와 고른 달만 둔다.
-- 문제 사진이 지워져 바뀌면 새 사진의 답을 따로 받는다.

begin;

create table if not exists public.photo_quiz_answers (
  couple_id   uuid not null references public.couples (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  day         date not null,
  photo_id    uuid not null,
  month       text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  created_at  timestamptz not null default now(),
  primary key (couple_id, user_id, day, photo_id)
);

-- 앱은 표를 직접 읽거나 쓸 수 없다. 내가 고르기 전에 상대의 답을 볼 수 없게 아래 함수로만 쓴다
alter table public.photo_quiz_answers enable row level security;
revoke all on public.photo_quiz_answers from anon, authenticated;

-- 그날 둘이 고른 달. 상대의 답은 내가 고른 뒤에만 준다
create or replace function public.get_photo_quiz(p_day date, p_photo_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with answers as (
    select a.user_id, a.month
      from public.photo_quiz_answers a
     where a.couple_id = private.active_couple_of(auth.uid()) and a.day = p_day and a.photo_id = p_photo_id
  ), mine as (
    select month from answers where user_id = auth.uid()
  )
  select jsonb_build_object(
    'mine', (select month from mine),
    'partner', (select a.month from answers a where a.user_id = private.partner_of(auth.uid()) and exists (select 1 from mine))
  );
$$;

-- 답을 고른다. 한 번 고르면 바꿀 수 없다
create or replace function public.answer_photo_quiz(p_day date, p_photo_id uuid, p_month text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_couple uuid := private.active_couple_of(auth.uid());
begin
  if auth.uid() is null or v_couple is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  -- 폰의 시간대 차이만큼만 봐준다
  if abs(p_day - (now() at time zone 'Asia/Seoul')::date) > 1 then
    raise exception 'invalid_day' using errcode = '22023';
  end if;
  insert into public.photo_quiz_answers (couple_id, user_id, day, photo_id, month)
  values (v_couple, auth.uid(), p_day, p_photo_id, p_month)
  on conflict do nothing;
end;
$$;

revoke all on function public.get_photo_quiz(date, uuid) from public, anon;
revoke all on function public.answer_photo_quiz(date, uuid, text) from public, anon;
grant execute on function public.get_photo_quiz(date, uuid) to authenticated;
grant execute on function public.answer_photo_quiz(date, uuid, text) to authenticated;

commit;

-- 되돌리기
--   drop function public.answer_photo_quiz(date, uuid, text);
--   drop function public.get_photo_quiz(date, uuid);
--   drop table public.photo_quiz_answers;
