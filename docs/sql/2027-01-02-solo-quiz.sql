-- 오늘의 퀴즈를 혼자 푸는 문제 은행으로 바꿈. 2027-01-02 운영 서버에 적용함 (마이그레이션 이름 solo_quiz).
-- docs/sql/2027-01-01-weekly-league.sql 다음에 실행한다. 다시 실행해도 안전하다.
-- 이 함수가 없는 서버에서는 앱이 퀴즈를 숨긴다.
--
-- 규칙
--   하루 다섯 문제까지, 각자 푼다. 내 답은 상대에게도 보이지 않는다
--   문제는 앱이 둘의 기록에서 고르고, 정답은 서버가 기록을 보고 정한다. 앱은 맞았다고 말할 수 없다
--   맞힌 문제마다 리그 점수 +1 (하루 최대 5)
--   날짜는 한국 시간이다. 자정을 넘겨도 다음 날 오전 9시까지는 풀던 날의 문제를 이어 풀 수 있다 (일기 인정 시간과 같다)
--   서버는 그 문제가 오늘 나온 문제인지까지는 보지 않는다. 앱을 고쳐 쉬운 문제를 골라도 하루 5점이 한도다
-- 문제 이름: photoMonth:<사진> / entryAuthor:<일기> / photoFirst:<사진>:<사진> / eventFirst:<일정>:<일정> / wishFirst:<위시>:<위시>
-- 예전 사진 퀴즈의 표와 함수(photo_quiz_answers 등)는 아직 업데이트하지 않은 앱이 쓰므로 그대로 둔다.

begin;

-- ---------------------------------------------------------------- 1) 표
create table if not exists public.quiz_answers (
  user_id     uuid not null references auth.users (id) on delete cascade,
  day         date not null,
  question    text not null,
  pick        text not null check (length(pick) <= 40),
  answer      text not null,
  correct     boolean not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, day, question)
);
-- 앱은 표를 직접 읽거나 쓸 수 없다. 아래 함수로만 쓴다
alter table public.quiz_answers enable row level security;
revoke all on public.quiz_answers from anon, authenticated;

alter table public.league_days add column if not exists quiz smallint not null default 0 check (quiz between 0 and 5);

-- ---------------------------------------------------------------- 2) 리그 점수
-- 그날 맞힌 수를 리그에 옮긴다. 참가하지 않았거나 인정 시간이 지났으면 아무 일도 하지 않는다
create or replace function private.league_award_quiz(p_user uuid, p_day date)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_correct int := (select count(*) from public.quiz_answers q where q.user_id = p_user and q.day = p_day and q.correct);
begin
  if v_correct = 0 or private.league_now() >= private.league_day_closes(p_day) then
    return;
  end if;
  perform private.league_award(p_user, p_day, false, false, false);
  update public.league_days d set quiz = greatest(d.quiz, least(v_correct, 5)) where d.user_id = p_user and d.day = p_day;
end;
$$;

-- 아래 세 함수는 퀴즈 점수만 더하고 나머지는 2027-01-01과 같다
create or replace function private.league_table(p_group uuid)
returns table (user_id uuid, points int, days int, place int, zone text)
language sql
stable
set search_path = ''
as $$
  with scored as (
    select s.user_id, g.tier,
           coalesce(sum(d.wrote::int * 10 + d.with_photo::int * 3 + d.hearted::int * 2 + d.quiz), 0)::int as points,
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

create or replace function public.join_league(p_division text, p_nickname text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (private.league_now() at time zone 'Asia/Seoul')::date;
  v_entry uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not exists (select 1 from private.league_nicknames() n where n = p_nickname) then
    raise exception 'invalid_nickname' using errcode = '22023';
  end if;
  -- 다른 기기에서 퀴즈를 푸는 중이면 끝나기를 기다린다. answer_quiz와 같은 잠금이다
  perform pg_advisory_xact_lock(hashtextextended('quiz:' || v_uid, 0));
  insert into public.league_members (user_id, division, nickname, joined_at)
  values (v_uid, p_division, p_nickname, private.league_now())
  on conflict (user_id) do nothing;
  -- 오늘 이미 쓴 기록과 맞힌 퀴즈도 쳐 준다. 인정 시간은 league_award가 본다
  for v_entry in
    select e.id from public.diary_entries e where e.author_id = v_uid and e.date = v_today
  loop
    perform private.league_award_entry(v_entry);
  end loop;
  perform private.league_award_quiz(v_uid, v_today);
end;
$$;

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
  select jsonb_build_object('wrote', d.wrote, 'withPhoto', d.with_photo, 'hearted', d.hearted, 'quiz', d.quiz) into v_today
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
    'today', coalesce(v_today, '{"wrote": false, "withPhoto": false, "hearted": false, "quiz": 0}'::jsonb),
    'rows', coalesce(v_rows, '[]'::jsonb),
    'lastResult', v_last);
end;
$$;

-- ---------------------------------------------------------------- 3) 퀴즈
-- 정답. 내 커플의 기록이 아니거나 답을 정할 수 없으면 null
create or replace function private.quiz_answer_of(p_user uuid, p_kind text, p_a uuid, p_b uuid)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_couple uuid := private.active_couple_of(p_user);
begin
  if p_kind = 'photoMonth' then
    return (select to_char(p.taken_on, 'YYYY-MM') from public.photos p where p.id = p_a and p.couple_id = v_couple);
  elsif p_kind = 'entryAuthor' then
    return (select case when e.author_id = p_user then 'me' else 'partner' end
              from public.diary_entries e where e.id = p_a and e.couple_id = v_couple);
  elsif p_kind in ('photoFirst', 'eventFirst', 'wishFirst') then
    return (
      with dated as (
        select p.id, p.taken_on as d from public.photos p
         where p_kind = 'photoFirst' and p.couple_id = v_couple and p.id in (p_a, p_b)
        union all
        select e.id, e.date from public.schedule_events e
         where p_kind = 'eventFirst' and e.couple_id = v_couple and e.id in (p_a, p_b)
        union all
        select w.id, (w.done_at at time zone 'Asia/Seoul')::date from public.wish_items w
         where p_kind = 'wishFirst' and w.couple_id = v_couple and w.done and w.id in (p_a, p_b)
      )
      select x.id::text from dated x join dated y on y.id <> x.id where x.d < y.d
    );
  end if;
  return null;
end;
$$;

-- 그날 푼 문제와, 되도록 다시 내지 않을 최근 30일의 문제
create or replace function public.get_quiz(p_day date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'answers', coalesce((select jsonb_agg(jsonb_build_object('question', q.question, 'pick', q.pick, 'answer', q.answer, 'correct', q.correct) order by q.created_at)
                           from public.quiz_answers q where q.user_id = auth.uid() and q.day = p_day), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(distinct q.question)
                          from public.quiz_answers q where q.user_id = auth.uid() and q.day >= p_day - 30 and q.day < p_day), '[]'::jsonb));
$$;

-- 답을 고른다. 한 번 고르면 바꿀 수 없고, 다시 보내면 처음 답의 결과를 돌려준다
create or replace function public.answer_quiz(p_day date, p_question text, p_pick text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_kind text := split_part(p_question, ':', 1);
  v_a uuid := nullif(split_part(p_question, ':', 2), '')::uuid;
  v_b uuid := nullif(split_part(p_question, ':', 3), '')::uuid;
  v_answer text;
  v_row public.quiz_answers;
begin
  if v_uid is null or private.active_couple_of(v_uid) is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_day is null or p_day > (private.league_now() at time zone 'Asia/Seoul')::date or private.league_now() >= private.league_day_closes(p_day) then
    raise exception 'invalid_day' using errcode = '22023';
  end if;
  -- 같은 문제를 다른 이름으로 두 번 풀 수 없게 이름을 한 가지로만 받는다.
  -- 기록 하나로 내는 문제는 id가 하나, 둘을 견주는 문제는 작은 id가 앞인 둘이다
  if v_a is null or p_question <> concat_ws(':', v_kind, v_a, v_b)
     or (v_kind in ('photoMonth', 'entryAuthor')) <> (v_b is null)
     or v_b <= v_a then
    raise exception 'invalid_question' using errcode = '22023';
  end if;
  -- 두 기기에서 동시에 풀어도 다섯 문제를 넘지 않게 한 사람씩 줄을 세운다
  perform pg_advisory_xact_lock(hashtextextended('quiz:' || v_uid, 0));
  select * into v_row from public.quiz_answers q where q.user_id = v_uid and q.day = p_day and q.question = p_question;
  if not found then
    if (select count(*) from public.quiz_answers q where q.user_id = v_uid and q.day = p_day) >= 5 then
      raise exception 'quiz_done' using errcode = '22023';
    end if;
    v_answer := private.quiz_answer_of(v_uid, v_kind, v_a, v_b);
    if v_answer is null then
      raise exception 'invalid_question' using errcode = '22023';
    end if;
    insert into public.quiz_answers (user_id, day, question, pick, answer, correct)
    values (v_uid, p_day, p_question, p_pick, v_answer, p_pick = v_answer)
    returning * into v_row;
    -- 점수를 못 올리면 답도 저장하지 않는다. 앱에서 같은 문제를 다시 풀면 된다
    perform private.league_award_quiz(v_uid, p_day);
  end if;
  return jsonb_build_object('question', v_row.question, 'pick', v_row.pick, 'answer', v_row.answer, 'correct', v_row.correct);
end;
$$;

-- ---------------------------------------------------------------- 4) 권한
revoke execute on function private.league_award_quiz(uuid, date), private.quiz_answer_of(uuid, text, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.get_quiz(date), public.answer_quiz(date, text, text) from public, anon;
grant execute on function public.get_quiz(date), public.answer_quiz(date, text, text) to authenticated;

commit;
