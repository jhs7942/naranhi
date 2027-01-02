-- 주간 리그. 2027-01-01 운영 서버에 적용함 (SQL Editor에서 실행해 마이그레이션 목록에는 없다).
-- 다시 실행해도 안전하다 (if not exists / or replace). 기존 표와 함수는 바꾸지 않고, 일기·사진·하트 표에 트리거만 더한다.
-- 이 함수들이 없는 서버에서는 앱이 리그를 숨긴다.
--
-- 규칙 (피그마 'L6 리그 · 규칙')
--   하루 점수: 첫 기록 +10, 글과 사진을 함께 +3, 상대 기록에 하트 +2. 종류마다 하루 한 번이라 최대 15점
--   인정 시간: 그날 기록은 다음 날 오전 9시(한국 시간)까지 서버에 올라와야 한다
--   한 주: 월요일~일요일. 결과는 인정 시간이 끝나는 월요일 오전 9시 뒤에 정한다
--   승급: 상위 25%(올림). 강등: 하위 25%(내림). 경계에서 점수가 같으면 유리한 쪽
--   한 주를 쉬면 한 등급 내려간다. 브론즈 아래와 챌린저 위는 없다
-- 점수는 서버가 일기·하트 표를 보고 매긴다. 앱은 점수를 보낼 수 없다.
-- 남에게는 별명, 점수, 등급만 보인다. 사용자 id도 내려 주지 않는다.

begin;

-- ---------------------------------------------------------------- 1) 표
create table if not exists public.league_members (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  division   text not null check (division in ('girlfriend', 'boyfriend')),
  nickname   text not null,
  tier       smallint not null default 0 check (tier between 0 and 7), -- 0 브론즈 … 7 챌린저
  joined_at  timestamptz not null default now()
);

-- 하루에 받은 점수의 근거
create table if not exists public.league_days (
  user_id     uuid not null references public.league_members (user_id) on delete cascade,
  day         date not null,
  wrote       boolean not null default false,
  with_photo  boolean not null default false,
  hearted     boolean not null default false,
  primary key (user_id, day)
);

-- 같은 주, 같은 리그, 같은 등급끼리 최대 20명
create table if not exists public.league_groups (
  id          uuid primary key default gen_random_uuid(),
  week_start  date not null,
  division    text not null,
  tier        smallint not null
);
create index if not exists league_groups_find_idx on public.league_groups (week_start, division, tier);

-- 누가 어느 조에서 겨뤘는지. outcome부터 아래 칸은 결과를 정할 때 채운다
create table if not exists public.league_standings (
  user_id       uuid not null references public.league_members (user_id) on delete cascade,
  week_start    date not null,
  group_id      uuid not null references public.league_groups (id) on delete cascade,
  outcome       text check (outcome in ('up', 'stay', 'down')),
  final_place   smallint,
  final_points  smallint,
  final_days    smallint,
  final_short   smallint, -- 승급까지 모자란 점수
  primary key (user_id, week_start)
);
create index if not exists league_standings_group_idx on public.league_standings (group_id);

-- 결과를 정한 주
create table if not exists public.league_weeks (
  week_start  date primary key,
  settled_at  timestamptz not null default now()
);

-- 앱은 표를 직접 읽거나 쓸 수 없다 (정책 없음 + 권한 없음). 아래 함수로만 쓴다
alter table public.league_members   enable row level security;
alter table public.league_days      enable row level security;
alter table public.league_groups    enable row level security;
alter table public.league_standings enable row level security;
alter table public.league_weeks     enable row level security;
revoke all on public.league_members, public.league_days, public.league_groups, public.league_standings, public.league_weeks from anon, authenticated;

-- ---------------------------------------------------------------- 2) 시간
-- 지금 시각. 시험할 때 이 함수만 바꾸면 한 주를 통째로 돌려 볼 수 있다
create or replace function private.league_now()
returns timestamptz language sql stable set search_path = ''
as $$ select now(); $$;

-- 한국 시간으로 그 시각이 속한 주의 월요일
create or replace function private.league_week(p_at timestamptz)
returns date language sql immutable set search_path = ''
as $$ select date_trunc('week', p_at at time zone 'Asia/Seoul')::date; $$;

-- 그날 기록을 더 받지 않는 시각 (다음 날 오전 9시)
create or replace function private.league_day_closes(p_day date)
returns timestamptz language sql immutable set search_path = ''
as $$ select ((p_day + 1) + time '09:00') at time zone 'Asia/Seoul'; $$;

-- 조를 짤 수 있는 주인지. 지난주 등급이 정해져야 같은 등급끼리 묶을 수 있다
create or replace function private.league_ready(p_week date)
returns boolean language sql stable set search_path = ''
as $$
  select exists (select 1 from public.league_weeks w where w.week_start = p_week - 7)
      or not exists (select 1 from public.league_members m where private.league_week(m.joined_at) < p_week);
$$;

-- ---------------------------------------------------------------- 3) 순위
-- 조의 순위와 승급·강등 구역. 화면과 결과 정하기가 같은 계산을 쓴다
create or replace function private.league_table(p_group uuid)
returns table (user_id uuid, points int, days int, place int, zone text)
language sql
stable
set search_path = ''
as $$
  with scored as (
    select s.user_id, g.tier,
           coalesce(sum(d.wrote::int * 10 + d.with_photo::int * 3 + d.hearted::int * 2), 0)::int as points,
           count(d.day) filter (where d.wrote)::int as days
      from public.league_standings s
      join public.league_groups g on g.id = s.group_id
      left join public.league_days d on d.user_id = s.user_id and d.day between g.week_start and g.week_start + 6
     where s.group_id = p_group
     group by s.user_id, g.tier
  ), ranked as (
    select scored.*,
           rank() over (order by scored.points desc)::int as place,
           -- 나와 같거나 낮은 사람 수. 경계에서 점수가 같으면 모두 강등을 면한다
           count(*) over (order by scored.points range between unbounded preceding and current row)::int as at_or_below,
           count(*) over ()::int as total
      from scored
  )
  select r.user_id, r.points, r.days, r.place,
         case when r.tier < 7 and r.points > 0 and r.place <= ceil(r.total * 0.25) then 'up'
              when r.tier > 0 and (r.points = 0 or r.at_or_below <= floor(r.total * 0.25)) then 'down'
              else 'stay' end
    from ranked r;
$$;

-- ---------------------------------------------------------------- 4) 조 넣기, 결과 정하기
create or replace function private.league_place(p_user uuid, p_week date)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_member public.league_members;
  v_group uuid;
begin
  -- 이미 조가 있으면 잠그지 않고 끝낸다. 일기 저장이 리그 때문에 줄 서지 않게 한다
  if exists (select 1 from public.league_standings s where s.user_id = p_user and s.week_start = p_week) then
    return;
  end if;
  -- 동시에 들어와도 한 조가 20명을 넘지 않게 한 명씩 넣는다
  perform pg_advisory_xact_lock(hashtext('naranhi_league'));
  select * into v_member from public.league_members m where m.user_id = p_user;
  if not found or exists (select 1 from public.league_standings s where s.user_id = p_user and s.week_start = p_week) then
    return;
  end if;
  select g.id into v_group
    from public.league_groups g
    left join public.league_standings s on s.group_id = g.id
   where g.week_start = p_week and g.division = v_member.division and g.tier = v_member.tier
   group by g.id
  having count(s.user_id) < 20
   order by count(s.user_id) desc
   limit 1;
  if v_group is null then
    insert into public.league_groups (week_start, division, tier)
    values (p_week, v_member.division, v_member.tier) returning id into v_group;
  end if;
  insert into public.league_standings (user_id, week_start, group_id) values (p_user, p_week, v_group);
end;
$$;

-- 그 주에 점수가 있는데 아직 조가 없는 사람을 모두 넣는다
create or replace function private.league_place_all(p_week date)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_user uuid;
begin
  for v_user in
    select distinct d.user_id from public.league_days d
     where d.day between p_week and p_week + 6
       and not exists (select 1 from public.league_standings s where s.user_id = d.user_id and s.week_start = p_week)
  loop
    perform private.league_place(v_user, p_week);
  end loop;
end;
$$;

-- 끝난 주의 결과를 정한다. 여러 번 불러도 한 주는 한 번만 정한다
create or replace function private.league_settle()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_week date;
  v_group uuid;
begin
  perform pg_advisory_xact_lock(hashtext('naranhi_league'));
  loop
    select coalesce((select max(w.week_start) + 7 from public.league_weeks w),
                    (select private.league_week(min(m.joined_at)) from public.league_members m))
      into v_week;
    exit when v_week is null or private.league_now() < private.league_day_closes(v_week + 6);

    perform private.league_place_all(v_week);

    for v_group in select g.id from public.league_groups g where g.week_start = v_week loop
      update public.league_standings s
         set outcome = t.zone, final_place = t.place, final_points = t.points, final_days = t.days,
             final_short = greatest(0, t.up_cut - t.points)
        from (select lt.*, min(lt.points) filter (where lt.zone = 'up') over () as up_cut
                from private.league_table(v_group) lt) t
       where s.group_id = v_group and s.user_id = t.user_id;
    end loop;

    update public.league_members m
       set tier = m.tier + case s.outcome when 'up' then 1 when 'down' then -1 else 0 end
      from public.league_standings s
     where s.user_id = m.user_id and s.week_start = v_week;

    -- 한 주를 통째로 쉰 사람. 그 주에 새로 들어온 사람은 빼 준다
    update public.league_members m
       set tier = m.tier - 1
     where m.tier > 0
       and private.league_week(m.joined_at) < v_week
       and not exists (select 1 from public.league_standings s where s.user_id = m.user_id and s.week_start = v_week);

    insert into public.league_weeks (week_start) values (v_week);
  end loop;

  v_week := private.league_week(private.league_now());
  if private.league_ready(v_week) then
    perform private.league_place_all(v_week);
  end if;
end;
$$;

-- ---------------------------------------------------------------- 5) 점수 매기기
create or replace function private.league_award(p_user uuid, p_day date, p_wrote boolean, p_photo boolean, p_hearted boolean)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_week date := date_trunc('week', p_day)::date;
begin
  if not exists (select 1 from public.league_members m where m.user_id = p_user)
     or p_day > (private.league_now() at time zone 'Asia/Seoul')::date
     or private.league_now() >= private.league_day_closes(p_day) then
    return;
  end if;
  insert into public.league_days as d (user_id, day, wrote, with_photo, hearted)
  values (p_user, p_day, p_wrote, p_photo, p_hearted)
  on conflict (user_id, day) do update
    set wrote = d.wrote or excluded.wrote,
        with_photo = d.with_photo or excluded.with_photo,
        hearted = d.hearted or excluded.hearted;
  if private.league_ready(v_week) then
    perform private.league_place(p_user, v_week);
  end if;
end;
$$;

create or replace function private.league_award_entry(p_entry uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_entry record;
begin
  select e.author_id, e.date, btrim(e.body) <> '' as has_body,
         exists (select 1 from public.diary_entry_photos p where p.entry_id = e.id) as has_photo
    into v_entry
    from public.diary_entries e where e.id = p_entry;
  if found and (v_entry.has_body or v_entry.has_photo) then
    perform private.league_award(v_entry.author_id, v_entry.date, true, v_entry.has_body and v_entry.has_photo, false);
  end if;
end;
$$;

-- 리그에서 문제가 생겨도 일기 저장은 막지 않는다
create or replace function private.league_on_record()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    if tg_table_name = 'diary_hearts' then
      if exists (select 1 from public.diary_entries e where e.id = new.entry_id and e.author_id <> new.user_id) then
        perform private.league_award(new.user_id, (private.league_now() at time zone 'Asia/Seoul')::date, false, false, true);
      end if;
    elsif tg_table_name = 'diary_entry_photos' then
      perform private.league_award_entry(new.entry_id);
    else
      perform private.league_award_entry(new.id);
    end if;
  exception when others then
    raise warning 'league: %', sqlerrm;
  end;
  return null;
end;
$$;

drop trigger if exists diary_entries_league on public.diary_entries;
-- 사진만 올린 기록에 나중에 글을 더해도 +3을 받는다
create trigger diary_entries_league after insert or update of body on public.diary_entries
  for each row execute function private.league_on_record();
drop trigger if exists diary_entry_photos_league on public.diary_entry_photos;
create trigger diary_entry_photos_league after insert on public.diary_entry_photos
  for each row execute function private.league_on_record();
drop trigger if exists diary_hearts_league on public.diary_hearts;
create trigger diary_hearts_league after insert on public.diary_hearts
  for each row execute function private.league_on_record();

-- ---------------------------------------------------------------- 6) 앱이 부르는 함수
-- 별명은 정해진 낱말끼리만 묶는다. 모르는 사람에게 보이는 글이라 직접 쓸 수 없게 한다
create or replace function private.league_nicknames()
returns setof text language sql immutable set search_path = ''
as $$
  select a || ' ' || b
    from unnest(array['졸린', '느긋한', '바쁜', '조용한', '새콤한', '포근한', '말랑한', '씩씩한', '엉뚱한', '수줍은', '반짝이는', '산책하는', '노래하는', '꿈꾸는', '배부른', '밤샘']) a,
         unnest(array['붕어빵', '세탁기', '수달', '고구마', '선인장', '다람쥐', '라디오', '펭귄', '너구리', '고양이', '강아지', '거북이', '오리', '코코아', '귤', '가로등']) b;
$$;

create or replace function public.draw_league_nickname()
returns text language sql volatile security definer set search_path = ''
as $$ select n from private.league_nicknames() n order by random() limit 1; $$;

create or replace function public.join_league(p_division text, p_nickname text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_entry uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not exists (select 1 from private.league_nicknames() n where n = p_nickname) then
    raise exception 'invalid_nickname' using errcode = '22023';
  end if;
  insert into public.league_members (user_id, division, nickname, joined_at)
  values (v_uid, p_division, p_nickname, private.league_now())
  on conflict (user_id) do nothing;
  -- 오늘 이미 쓴 기록도 쳐 준다. 인정 시간은 league_award가 본다
  for v_entry in
    select e.id from public.diary_entries e
     where e.author_id = v_uid and e.date = (private.league_now() at time zone 'Asia/Seoul')::date
  loop
    perform private.league_award_entry(v_entry);
  end loop;
end;
$$;

-- 그만두면 별명, 점수, 지난 결과를 모두 지운다. 다시 들어오면 브론즈부터다
create or replace function public.leave_league()
returns void language sql volatile security definer set search_path = ''
as $$ delete from public.league_members where user_id = auth.uid(); $$;

-- 리그 화면에 필요한 것 전부. 참가하지 않았으면 null
create or replace function public.get_league()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_week date := private.league_week(private.league_now());
  v_member public.league_members;
  v_today jsonb;
  v_rows jsonb;
  v_last jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  -- 예약 작업이 늦었으면 여기서 정한다
  if not private.league_ready(v_week) and private.league_now() >= private.league_day_closes(v_week - 1) then
    perform private.league_settle();
  end if;
  select * into v_member from public.league_members m where m.user_id = v_uid;
  if not found then
    return null;
  end if;
  select jsonb_build_object('wrote', d.wrote, 'withPhoto', d.with_photo, 'hearted', d.hearted) into v_today
    from public.league_days d
   where d.user_id = v_uid and d.day = (private.league_now() at time zone 'Asia/Seoul')::date;
  select jsonb_agg(jsonb_build_object('place', t.place, 'nickname', m.nickname, 'points', t.points, 'zone', t.zone, 'isMe', t.user_id = v_uid)
                   order by t.points desc, m.nickname)
    into v_rows
    from public.league_standings mine
    cross join lateral private.league_table(mine.group_id) t
    join public.league_members m on m.user_id = t.user_id
   where mine.user_id = v_uid and mine.week_start = v_week;
  select jsonb_build_object('weekStart', s.week_start, 'outcome', s.outcome, 'tier', g.tier, 'place', s.final_place,
                            'points', s.final_points, 'days', s.final_days, 'short', s.final_short)
    into v_last
    from public.league_standings s join public.league_groups g on g.id = s.group_id
   where s.user_id = v_uid and s.week_start = v_week - 7 and s.outcome is not null;
  return jsonb_build_object(
    'division', v_member.division, 'nickname', v_member.nickname, 'tier', v_member.tier, 'weekStart', v_week,
    'settling', not private.league_ready(v_week),
    'today', coalesce(v_today, '{"wrote": false, "withPhoto": false, "hearted": false}'::jsonb),
    'rows', coalesce(v_rows, '[]'::jsonb),
    'lastResult', v_last);
end;
$$;

-- ---------------------------------------------------------------- 7) 권한과 예약
-- 이 서버는 새 함수의 실행 권한을 기본으로 열어 주므로 하나씩 닫는다
revoke execute on function
  private.league_now(), private.league_week(timestamptz), private.league_day_closes(date), private.league_ready(date),
  private.league_table(uuid), private.league_place(uuid, date), private.league_place_all(date), private.league_settle(),
  private.league_award(uuid, date, boolean, boolean, boolean), private.league_award_entry(uuid), private.league_on_record(),
  private.league_nicknames()
  from public, anon, authenticated;
revoke execute on function public.draw_league_nickname(), public.join_league(text, text), public.leave_league(), public.get_league() from public, anon;
grant execute on function public.draw_league_nickname(), public.join_league(text, text), public.leave_league(), public.get_league() to authenticated;

-- 월요일 오전 9시 5분(한국 시간 = UTC 0시 5분)에 결과를 정한다. 같은 이름이면 덮어쓴다
select cron.schedule('naranhi-league-settle', '5 0 * * 1', $$select private.league_settle();$$);

commit;
