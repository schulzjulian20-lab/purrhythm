-- Datenbankschema für eine NEUE Installation (Supabase Postgres + Row Level Security).
-- Einmal komplett im SQL-Editor eines leeren Projekts ausführen.

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avg_cycle_length int not null default 28 check (avg_cycle_length between 15 and 90),
  avg_period_length int not null default 5 check (avg_period_length between 1 and 14),
  luteal_phase_length int not null default 13 check (luteal_phase_length between 8 and 20),
  show_fertile boolean not null default true,
  theme_mode text not null default 'auto' check (theme_mode in ('auto', 'dark', 'light')),
  day_start time not null default '07:00',
  night_start time not null default '20:00',
  onboarding_completed boolean not null default false,
  reminder_prefs jsonb not null default
    '{"enabled": false, "time": "09:00", "daysBeforePeriod": 2, "onPeriodStart": true, "fertileWindow": false, "pmsHint": true}'::jsonb,
  pill_prefs jsonb not null default
    '{"enabled": false, "regimen": "21+7", "packStart": null, "reminderEnabled": true, "reminderTime": "21:00"}'::jsonb,
  -- IANA-Zeitzone, z. B. 'Europe/Berlin'; danach richten sich die Erinnerungen
  time_zone text,
  -- Sprache für Oberfläche und Push; leer = noch nicht festgelegt
  language text check (language in ('de', 'en')),
  -- Eintragen anpassen: Reihenfolge und ausgeblendete Angaben; leer = Standard
  view_prefs jsonb,
  updated_at timestamptz not null default now()
);

create table public.period_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  flow_intensity text not null default 'medium'
    check (flow_intensity in ('spotting', 'light', 'medium', 'heavy')),
  long_cycle_ok boolean,
  counts_as_period boolean,
  created_at timestamptz not null default now(),
  unique (user_id, date)
);
create index period_days_user_date_idx on public.period_days (user_id, date desc);

create table public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  symptoms text[] not null default '{}',
  moods text[] not null default '{}',
  discharge text,
  note text,
  energy_level smallint check (energy_level between 1 and 5),
  pain_level smallint check (pain_level between 1 and 5),
  pill_status text check (pill_status in ('taken', 'late', 'missed')),
  sex_activities text[] not null default '{}',
  libido text check (libido in ('low', 'normal', 'high')),
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);
create index daily_logs_user_date_idx on public.daily_logs (user_id, date desc);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- Dedupliziert Erinnerungen: pro Konto, Tag und Art höchstens einmal.
create table public.reminder_deliveries (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  kind text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, date, kind)
);

-- Partner-Funktion (optional): Zettel und Push-Anmeldungen der Partner-Person.
create table public.love_notes (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references auth.users (id) on delete cascade,
  message text not null check (char_length(message) between 1 and 600),
  sticker text,
  is_read boolean not null default false,
  read_at timestamptz,
  reacted boolean not null default false,
  created_at timestamptz not null default now()
);
create index love_notes_recipient_idx on public.love_notes (recipient_user_id, created_at desc);

create table public.partner_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  language text check (language in ('de', 'en')),
  created_at timestamptz not null default now()
);

-- updated_at automatisch pflegen
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger daily_logs_touch before update on public.daily_logs
  for each row execute function public.touch_updated_at();

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.period_days enable row level security;
alter table public.daily_logs enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.reminder_deliveries enable row level security;
alter table public.love_notes enable row level security;
alter table public.partner_push_subscriptions enable row level security;

create policy "profiles: eigene Zeile" on public.profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "period_days: eigene Zeilen" on public.period_days
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "daily_logs: eigene Zeilen" on public.daily_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "push_subscriptions: eigene Zeilen" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Neue Supabase-Projekte geben Tabellen nicht mehr von selbst für die API frei (seit Mai 2026).
-- Ohne diese Rechte scheitern Abgleich und Server mit "permission denied" (42501).
grant select, insert, update, delete on public.profiles, public.period_days, public.daily_logs to authenticated;
grant select, insert, update, delete on public.profiles, public.period_days, public.daily_logs,
  public.push_subscriptions, public.reminder_deliveries, public.love_notes, public.partner_push_subscriptions to service_role;

-- Zettel: nur lesen und Lese-/Reaktionsmarken setzen. Anlegen läuft serverseitig (Service Role).
create policy "love_notes: eigene lesen" on public.love_notes
  for select using (auth.uid() = recipient_user_id);
create policy "love_notes: eigene Marken setzen" on public.love_notes
  for update using (auth.uid() = recipient_user_id) with check (auth.uid() = recipient_user_id);
revoke insert, update, delete on public.love_notes from anon, authenticated;
grant select on public.love_notes to authenticated;
grant update (is_read, read_at, reacted) on public.love_notes to authenticated;

-- Bewusst ohne Policies: nur die Service Role (Server) darf zugreifen.
revoke all on public.reminder_deliveries from anon, authenticated;
revoke all on public.partner_push_subscriptions from anon, authenticated;

-- Profil automatisch bei der Registrierung anlegen
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
