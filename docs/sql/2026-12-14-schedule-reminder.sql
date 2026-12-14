-- 기존 remind_days_before 값은 이전 버전에서 만든 일정에만 사용한다.
alter table public.schedule_events
  add column if not exists reminder_at timestamptz;
comment on column public.schedule_events.reminder_at is '사용자가 직접 지정한 일회성 알림 시각';
