-- 서버 푸시 1단계: 푸시를 받을 폰 등록. 2026-12-27 운영 서버에 적용함 (마이그레이션 이름 push_devices).
-- 다시 실행해도 안전하다 (if not exists / or replace). 기존 표와 함수는 바꾸지 않는다.
-- 이 파일만 적용해서는 푸시가 가지 않는다. 앱의 토큰 등록, send-push 함수, 웹훅이 더 필요하다.
--
-- 보내는 소식: 새 기록(entry), 하트(heart), 보고 싶어(miss), 연결 해제(disconnected)
-- 보내지 않는 소식: 사진 삭제(photo_deleted). 지금처럼 알림함에만 남는다
-- 푸시에는 일기 내용을 넣지 않는다

begin;

-- ---------------------------------------------------------------- 1) 푸시를 받을 폰
-- 알림 설정은 폰마다 따로라서 켬/끔도 폰 단위로 둔다.
-- 연결 해제는 끄는 설정이 없어 등록된 폰에 항상 보낸다. 일정·기념일은 폰이 스스로 울리므로 여기 없다.
create table if not exists public.push_devices (
  token         text primary key check (char_length(token) <= 200 and token ~ '^Expo(nent)?PushToken\[.+\]$'),
  user_id       uuid not null references auth.users (id) on delete cascade,
  platform      text not null check (platform in ('ios', 'android')),
  notify_miss   boolean not null default true,
  notify_entry  boolean not null default true,
  notify_heart  boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists push_devices_user_idx on public.push_devices (user_id);
comment on table public.push_devices is '푸시를 받을 폰. 앱은 아래 함수로만 쓰고, 읽기는 서버(service_role)만 한다';

-- ---------------------------------------------------------------- 2) 전달 결과를 확인할 접수 번호
-- 보낸 뒤 15분쯤 지나 결과를 확인하고 지운다. 앱을 지운 폰이면 push_devices에서도 지운다.
create table if not exists public.push_tickets (
  id          text primary key,
  token       text not null references public.push_devices (token) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists push_tickets_token_idx on public.push_tickets (token);
create index if not exists push_tickets_created_idx on public.push_tickets (created_at);

-- 앱에서는 두 표를 직접 읽거나 쓸 수 없다 (정책 없음 + 권한 없음)
alter table public.push_devices enable row level security;
alter table public.push_tickets enable row level security;
revoke all on public.push_devices, public.push_tickets from anon, authenticated;
grant select, insert, update, delete on public.push_devices, public.push_tickets to service_role;

-- ---------------------------------------------------------------- 3) 앱이 부르는 함수
-- 폰 등록과 알림 설정 저장. 앱을 켤 때와 설정을 바꿀 때 부른다.
-- 같은 폰에 다른 계정이 로그인하면 주인을 바꿔, 전 사용자의 소식이 가지 않게 한다.
create or replace function public.register_push_device(
  p_token text, p_platform text, p_miss boolean, p_entry boolean, p_heart boolean
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  insert into public.push_devices as d (token, user_id, platform, notify_miss, notify_entry, notify_heart)
  values (p_token, v_uid, p_platform, p_miss, p_entry, p_heart)
  on conflict (token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        notify_miss = excluded.notify_miss,
        notify_entry = excluded.notify_entry,
        notify_heart = excluded.notify_heart,
        updated_at = now();
end;
$$;

-- 폰 등록 해제. 로그아웃하기 전에 부른다. 내 폰만 지울 수 있다.
create or replace function public.unregister_push_device(p_token text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  delete from public.push_devices where token = p_token and user_id = auth.uid();
end;
$$;

revoke execute on function public.register_push_device(text, text, boolean, boolean, boolean) from public, anon;
revoke execute on function public.unregister_push_device(text) from public, anon;
grant execute on function public.register_push_device(text, text, boolean, boolean, boolean) to authenticated;
grant execute on function public.unregister_push_device(text) to authenticated;

commit;

-- 앱(API)이 새 함수를 바로 알아보게 한다
notify pgrst, 'reload schema';

-- 되돌리기 (등록된 폰이 지워진다. 앱을 다시 켜면 다시 등록된다)
--   drop function public.unregister_push_device(text);
--   drop function public.register_push_device(text, text, boolean, boolean, boolean);
--   drop table public.push_tickets;
--   drop table public.push_devices;
