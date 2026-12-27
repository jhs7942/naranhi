-- 서버 푸시 2단계: 소식이 생기면 send-push 함수를 부르고, 전달 결과를 확인한다. 2026-12-27 운영 서버에 적용함 (마이그레이션 이름 send_push).
-- 다시 실행해도 안전하다 (if not exists / or replace). 1단계(2026-12-27-push-devices.sql)가 먼저 있어야 한다.
-- 순서: send-push 함수를 먼저 배포하고 이 파일을 적용한다. 적용하는 순간부터 등록된 폰에 푸시가 간다.
--
-- 흐름: notifications에 행이 생김 → 트리거 → pg_net → send-push 함수 → Expo → FCM·APNs → 폰
-- 열쇠는 DB(Vault)에만 있고, 맞는지도 DB 함수가 확인한다 (purge-photo-files와 같은 방식)

begin;

-- ---------------------------------------------------------------- 1) 함수를 부를 때 쓰는 열쇠
-- 값은 DB가 만들어 Vault에만 둔다. 이 파일이나 저장소에는 적지 않는다
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'push_send_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'push_send_key', 'send-push 함수를 부를 때 쓰는 열쇠');
  end if;
end;
$$;

create or replace function private.assert_push_key(p_key text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from vault.decrypted_secrets s
     where s.name = 'push_send_key' and s.decrypted_secret = p_key
  ) then
    raise exception 'invalid_key' using errcode = '42501';
  end if;
end;
$$;

-- ---------------------------------------------------------------- 2) send-push 함수가 부르는 함수
-- 소식 하나를 받을 폰과 문구에 필요한 것. 그 소식을 끈 폰은 뺀다. 일기 내용은 넘기지 않는다.
-- 그사이 연결이 끊겼으면 보내지 않는다 (알림함의 notifications_select 정책과 같은 기준)
create or replace function public.push_targets(p_key text, p_notification_id uuid)
returns table (token text, kind text, actor_name text, entry_id uuid, entry_date date)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_push_key(p_key);
  return query
    select d.token, n.kind, p.name, n.entry_id, e.date
      from public.notifications n
      join public.push_devices d on d.user_id = n.recipient_id
      left join public.profiles p on p.id = n.actor_id
      left join public.diary_entries e on e.id = n.entry_id
     where n.id = p_notification_id
       and case n.kind
             when 'miss' then d.notify_miss
             when 'entry' then d.notify_entry
             when 'heart' then d.notify_heart
             when 'disconnected' then true
             else false
           end
       and (n.kind = 'disconnected' or private.partner_of(n.recipient_id) = n.actor_id)
     order by d.updated_at desc
     limit 100; -- Expo는 한 번에 100개까지만 받는다
end;
$$;

-- 전달 결과를 확인할 때가 된 접수 번호. Expo가 결과를 24시간만 보관하므로 그보다 오래된 것은 먼저 지운다
create or replace function public.take_due_push_tickets(p_key text)
returns table (id text, token text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.assert_push_key(p_key);
  delete from public.push_tickets t where t.created_at < now() - interval '24 hours';
  return query
    select t.id, t.token
      from public.push_tickets t
     where t.created_at < now() - interval '15 minutes'
     order by t.created_at
     limit 100; -- 나머지는 다음 차례에 확인한다. 많으면 지울 때 주소(URL)가 너무 길어진다
end;
$$;

-- ---------------------------------------------------------------- 3) send-push 부르기
create or replace function private.call_send_push(p_body jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform net.http_post(
    url := 'https://moulaqnzweufpguqtqtc.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-push-key', (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'push_send_key')
    ),
    body := p_body,
    timeout_milliseconds := 60000
  );
end;
$$;

-- 푸시를 부르지 못해도 일기·하트 저장은 그대로 되어야 한다. 그래서 오류는 경고로만 남긴다
create or replace function private.push_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.call_send_push(jsonb_build_object('notification_id', new.id));
  return null;
exception when others then
  raise warning 'send-push를 부르지 못함: %', sqlerrm;
  return null;
end;
$$;
drop trigger if exists notifications_push on public.notifications;
-- 사진 삭제(photo_deleted)는 알림함에만 남긴다
create trigger notifications_push
  after insert on public.notifications
  for each row
  when (new.kind in ('entry', 'heart', 'miss', 'disconnected'))
  execute function private.push_notification();

revoke execute on function private.assert_push_key(text) from public, anon, authenticated;
revoke execute on function private.call_send_push(jsonb) from public, anon, authenticated;
revoke execute on function private.push_notification() from public, anon, authenticated;
revoke execute on function public.push_targets(text, uuid) from public, anon, authenticated;
revoke execute on function public.take_due_push_tickets(text) from public, anon, authenticated;
grant execute on function public.push_targets(text, uuid) to service_role;
grant execute on function public.take_due_push_tickets(text) to service_role;

-- ---------------------------------------------------------------- 4) 15분마다 전달 결과 확인
-- 확인할 것이 없으면 함수를 부르지 않는다
select cron.schedule('naranhi-push-receipts', '*/15 * * * *', $cron$
  select private.call_send_push('{"receipts": true}'::jsonb)
   where exists (select 1 from public.push_tickets where created_at < now() - interval '15 minutes')
$cron$);

commit;

-- 앱(API)이 새 함수를 바로 알아보게 한다
notify pgrst, 'reload schema';

-- 푸시만 급히 멈추기
--   alter table public.notifications disable trigger notifications_push;
--
-- 되돌리기
--   select cron.unschedule('naranhi-push-receipts');
--   drop trigger notifications_push on public.notifications;
--   drop function private.push_notification();
--   drop function private.call_send_push(jsonb);
--   drop function public.take_due_push_tickets(text);
--   drop function public.push_targets(text, uuid);
--   drop function private.assert_push_key(text);
--   delete from vault.secrets where name = 'push_send_key';
