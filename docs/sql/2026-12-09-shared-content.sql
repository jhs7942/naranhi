-- 4·5·7단계(사진 글귀, 일정, 위시리스트, 알림함) 서버 수정안. 2026-12-09 운영 서버에 적용함.
-- Supabase SQL Editor에서 실행했다 (은서 요청). 다시 실행해도 안전하다 (if not exists / or replace).
-- 기존 표에는 열만 더하고, 새 표는 notifications 하나다. 기존 데이터와 함수는 바꾸지 않는다.
-- 적용 전에는 글귀, 파랑·빨강·초록 색, 메모, 여러 날 일정, 하위 목표, 보고 싶어를 저장할 수 없다 (앱이 실패를 알린다).

begin;

-- ---------------------------------------------------------------- 1) 사진 글귀
alter table public.photos
  add column if not exists caption text check (char_length(caption) between 1 and 25),
  add column if not exists caption_by uuid references auth.users (id) on delete set null,
  add column if not exists wish_id uuid references public.wish_items (id) on delete set null;
create index if not exists photos_caption_by_idx on public.photos (caption_by);
create index if not exists photos_wish_idx on public.photos (wish_id);
comment on column public.photos.caption_by is '글귀를 쓴 사람. 연결된 동안에는 이 사람만 글귀를 고치고 사진을 지울 수 있다';
-- caption_by는 일부러 뺐다. 아래 트리거만 적는다
grant update (caption, wish_id) on public.photos to authenticated;

create or replace function private.guard_photo_caption()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.caption is not distinct from old.caption then
      return new;
    end if;
    -- 상대가 쓴 글귀는 고칠 수 없다. 커플을 떠난 사람의 글귀는 고칠 수 있다
    if old.caption is not null and private.is_partner(old.caption_by) and old.caption_by <> auth.uid() then
      raise exception 'caption_owned_by_partner' using errcode = '42501';
    end if;
  end if;
  new.caption_by := case when new.caption is null then null else auth.uid() end;
  return new;
end;
$$;
drop trigger if exists photos_guard_caption on public.photos;
create trigger photos_guard_caption
  before insert or update of caption on public.photos
  for each row execute function private.guard_photo_caption();

-- 지우기 제한. restrictive라서 기존 규칙에 "그리고"로 더해진다
create or replace function private.photo_locked_by_partner(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.photos p
    where p.storage_path = p_path
      and p.caption is not null
      and p.caption_by <> (select auth.uid())
      and private.is_partner(p.caption_by)
  );
$$;
drop policy if exists photos_delete_caption_owner on public.photos;
create policy photos_delete_caption_owner on public.photos
  as restrictive for delete to authenticated
  using (not private.photo_locked_by_partner(storage_path));
drop policy if exists photos_bucket_delete_caption_owner on storage.objects;
create policy photos_bucket_delete_caption_owner on storage.objects
  as restrictive for delete to authenticated
  using (bucket_id <> 'photos' or not private.photo_locked_by_partner(name));

-- ---------------------------------------------------------------- 2) 일정
alter table public.schedule_events
  add column if not exists color text check (color in ('black', 'blue', 'red', 'green')),
  add column if not exists memo text check (char_length(memo) <= 500),
  add column if not exists end_date date,
  add column if not exists wish_id uuid references public.wish_items (id) on delete set null;
alter table public.schedule_events drop constraint if exists schedule_events_end_date_chk;
alter table public.schedule_events
  add constraint schedule_events_end_date_chk check (end_date > date);
create index if not exists schedule_events_wish_idx on public.schedule_events (wish_id);
comment on column public.schedule_events.color is '검정 = 만나는 날. 나머지 색은 정해진 뜻이 없다';

-- ---------------------------------------------------------------- 3) 위시리스트
alter table public.wish_items
  add column if not exists link text check (char_length(link) <= 2000),
  add column if not exists sub_goals jsonb not null default '[]'::jsonb check (jsonb_typeof(sub_goals) = 'array'),
  add column if not exists done_at timestamptz;
comment on column public.wish_items.sub_goals is '[{ id, title, done, link? }]';

create or replace function private.set_wish_done_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.done is distinct from old.done then
    new.done_at := case when new.done then now() end;
  end if;
  return new;
end;
$$;
drop trigger if exists wish_items_set_done_at on public.wish_items;
create trigger wish_items_set_done_at
  before update of done on public.wish_items
  for each row execute function private.set_wish_done_at();

-- ---------------------------------------------------------------- 4) 알림함
-- 일정 알림은 앱이 일정에서 계산하므로 여기 넣지 않는다.
-- couple_id가 없어 커플이 바뀔 때 옮길 것이 없다 (private.move_couple_rows 수정 불필요)
create table if not exists public.notifications (
  id            uuid primary key default gen_random_uuid(),
  recipient_id  uuid not null references auth.users (id) on delete cascade,
  actor_id      uuid not null references auth.users (id) on delete cascade,
  kind          text not null check (kind in ('entry', 'heart', 'miss', 'photo_deleted', 'disconnected')),
  entry_id      uuid references public.diary_entries (id) on delete cascade,
  photo_date    date,
  created_at    timestamptz not null default now()
);
create index if not exists notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index if not exists notifications_actor_idx on public.notifications (actor_id);
create index if not exists notifications_entry_idx on public.notifications (entry_id);
alter table public.notifications enable row level security;
-- 만들기는 아래 함수들만 한다. 앱은 읽기만 한다
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
  for select to authenticated
  using (
    recipient_id = (select auth.uid())
    and (kind = 'disconnected' or private.is_partner(actor_id))
  );

-- 지금 연결된 상대. 없으면 null
create or replace function private.partner_of(p_user uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id from public.couple_members m
  where m.couple_id = private.active_couple_of(p_user)
    and m.left_at is null
    and m.user_id <> p_user
  limit 1;
$$;

create or replace function private.notify_new_entry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (recipient_id, actor_id, kind, entry_id)
  select p, new.author_id, 'entry', new.id
    from private.partner_of(new.author_id) p
   where p is not null and new.author_id = auth.uid();
  return null;
end;
$$;
drop trigger if exists diary_entries_notify on public.diary_entries;
create trigger diary_entries_notify
  after insert on public.diary_entries
  for each row execute function private.notify_new_entry();

-- 같은 글에 하트를 껐다 켜도 한 번만 알린다. 복원으로 되살아난 옛 하트는 알리지 않는다
create or replace function private.notify_heart()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (recipient_id, actor_id, kind, entry_id)
  select e.author_id, new.user_id, 'heart', e.id
    from public.diary_entries e
   where e.id = new.entry_id
     and e.author_id <> new.user_id
     and new.user_id = auth.uid()
     and new.created_at > now() - interval '1 minute'
     and not exists (
       select 1 from public.notifications n
        where n.kind = 'heart' and n.entry_id = e.id and n.actor_id = new.user_id
     );
  return null;
end;
$$;
drop trigger if exists diary_hearts_notify on public.diary_hearts;
create trigger diary_hearts_notify
  after insert on public.diary_hearts
  for each row execute function private.notify_heart();

-- 상대가 올린 사진을 지웠을 때만 알린다
create or replace function private.notify_photo_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and old.uploaded_by <> auth.uid() and private.is_partner(old.uploaded_by) then
    insert into public.notifications (recipient_id, actor_id, kind, photo_date)
    values (old.uploaded_by, auth.uid(), 'photo_deleted', old.taken_on);
  end if;
  return null;
end;
$$;
drop trigger if exists photos_notify_deleted on public.photos;
create trigger photos_notify_deleted
  after delete on public.photos
  for each row execute function private.notify_photo_deleted();

-- 연결을 끊으면 상대에게 알린다
create or replace function private.notify_disconnected()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (recipient_id, actor_id, kind)
  select m.user_id, new.disconnected_by, 'disconnected'
    from public.couple_members m
   where m.couple_id = new.id and m.user_id <> new.disconnected_by;
  return null;
end;
$$;
drop trigger if exists couples_notify_disconnected on public.couples;
create trigger couples_notify_disconnected
  after update of disconnected_at on public.couples
  for each row
  when (old.disconnected_at is null and new.disconnected_at is not null and new.disconnected_by is not null)
  execute function private.notify_disconnected();

-- '보고 싶어' 보내기. 연달아 눌러도 1분에 한 번만 쌓인다
create or replace function public.send_miss_you()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_partner uuid := private.partner_of(auth.uid());
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if v_partner is null then
    raise exception 'not_connected' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.notifications n
     where n.kind = 'miss' and n.actor_id = v_uid and n.created_at > now() - interval '1 minute'
  ) then
    insert into public.notifications (recipient_id, actor_id, kind) values (v_partner, v_uid, 'miss');
  end if;
end;
$$;

revoke execute on function private.guard_photo_caption() from public, anon, authenticated;
revoke execute on function private.set_wish_done_at() from public, anon, authenticated;
revoke execute on function private.partner_of(uuid) from public, anon, authenticated;
revoke execute on function private.notify_new_entry() from public, anon, authenticated;
revoke execute on function private.notify_heart() from public, anon, authenticated;
revoke execute on function private.notify_photo_deleted() from public, anon, authenticated;
revoke execute on function private.notify_disconnected() from public, anon, authenticated;
revoke execute on function private.photo_locked_by_partner(text) from public, anon;
grant execute on function private.photo_locked_by_partner(text) to authenticated;
revoke execute on function public.send_miss_you() from public, anon;
grant execute on function public.send_miss_you() to authenticated;

commit;

-- 앱(API)이 새 열과 표를 바로 알아보게 한다
notify pgrst, 'reload schema';

-- 되돌리기 (글귀·메모·하위 목표·알림이 지워지니 주의)
--   drop trigger couples_notify_disconnected on public.couples;
--   drop trigger photos_notify_deleted on public.photos;
--   drop trigger diary_hearts_notify on public.diary_hearts;
--   drop trigger diary_entries_notify on public.diary_entries;
--   drop trigger wish_items_set_done_at on public.wish_items;
--   drop trigger photos_guard_caption on public.photos;
--   drop policy photos_bucket_delete_caption_owner on storage.objects;
--   drop policy photos_delete_caption_owner on public.photos;
--   drop function public.send_miss_you();
--   drop table public.notifications;
--   alter table public.photos drop column caption, drop column caption_by, drop column wish_id;
--   alter table public.schedule_events drop column color, drop column memo, drop column end_date, drop column wish_id;
--   alter table public.wish_items drop column link, drop column sub_goals, drop column done_at;
