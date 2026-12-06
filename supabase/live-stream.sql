alter table public.festival_settings
  add column if not exists youtube_live_url text;
