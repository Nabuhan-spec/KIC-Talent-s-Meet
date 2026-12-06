alter table public.events
  add column if not exists duration_minutes integer not null default 60;

alter table public.events
  add column if not exists event_type text not null default 'stage';

alter table public.events
  drop constraint if exists events_duration_minutes_check;

alter table public.events
  add constraint events_duration_minutes_check
  check (duration_minutes > 0);

alter table public.events
  drop constraint if exists events_event_type_check;

alter table public.events
  add constraint events_event_type_check
  check (event_type in ('stage', 'off-stage'));
