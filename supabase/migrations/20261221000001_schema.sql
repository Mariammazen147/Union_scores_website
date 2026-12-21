-- Union scores: core schema + RLS
-- All dates/deadlines are interpreted in Africa/Cairo. Weeks start on Sunday.

create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'hr', 'member');
create type public.point_source as enum ('manual', 'streak_bonus', 'prediction', 'challenge');
create type public.hall_kind as enum ('fame', 'shame');
create type public.difficulty as enum ('easy', 'medium', 'hard');
create type public.challenge_status as enum ('pending', 'declined', 'expired', 'answering', 'voting', 'closed');

-- ---------------------------------------------------------------------------
-- Time helpers (Cairo)
-- ---------------------------------------------------------------------------
create or replace function public.cairo_today() returns date
language sql stable as $$ select (now() at time zone 'Africa/Cairo')::date $$;

-- Sunday on or before the given date
create or replace function public.week_start(d date) returns date
language sql immutable as $$ select d - extract(dow from d)::int $$;

-- Cairo-local midnight of a date, as timestamptz
create or replace function public.cairo_midnight(d date) returns timestamptz
language sql stable as $$ select (d::timestamp) at time zone 'Africa/Cairo' $$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_.-]{2,32}$'),
  nickname text check (nickname is null or char_length(nickname) between 1 and 40),
  role public.app_role not null default 'member',
  must_change_password boolean not null default true,
  best_run int not null default 0,              -- consecutive Best Answer wins over the member's own answers
  prediction_bonuses int not null default 0,    -- how many "5 correct predictions" bonuses already paid
  created_at timestamptz not null default now()
);

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'hr'))
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin')
$$;

-- Create the profile row when an auth user is created (username comes from user metadata).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Everyone starts as a member who must change their password. Roles are set
  -- afterwards by server code using the service-role key (never from metadata
  -- the person signing up could control).
  insert into profiles (id, username, nickname)
  values (
    new.id,
    lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1))),
    nullif(new.raw_user_meta_data ->> 'nickname', '')
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Seasons (custom, admin-made). Weekly/monthly boards are computed automatically.
-- ---------------------------------------------------------------------------
create table public.seasons (
  id bigint generated always as identity primary key,
  name text not null,
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Daily questions & answers
-- ---------------------------------------------------------------------------
create table public.questions (
  id bigint generated always as identity primary key,
  question_date date not null unique,
  prompt text not null check (char_length(prompt) between 3 and 2000),
  answer_deadline timestamptz not null,
  -- Voting closes when the next question's answering closes (or +24h if there is none yet).
  -- Maintained by trigger; do not set by hand.
  voting_deadline timestamptz not null,
  best_answer_id bigint,                 -- set at finalization (or by staff tie-break)
  needs_tiebreak boolean not null default false,
  finalized_at timestamptz,
  created_by uuid default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.answers (
  id bigint generated always as identity primary key,
  question_id bigint not null references public.questions (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  featured boolean not null default false,
  graded_points int,
  graded_by uuid references public.profiles (id),
  graded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (question_id, member_id)
);
create index on public.answers (member_id);

alter table public.questions
  add constraint questions_best_answer_fk foreign key (best_answer_id) references public.answers (id) on delete set null;

create table public.votes (
  question_id bigint not null references public.questions (id) on delete cascade,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  answer_id bigint not null references public.answers (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (question_id, voter_id)
);
create index on public.votes (answer_id);

create table public.predictions (
  question_id bigint not null references public.questions (id) on delete cascade,
  predictor_id uuid not null references public.profiles (id) on delete cascade,
  predicted_member_id uuid not null references public.profiles (id) on delete cascade,
  correct boolean,
  created_at timestamptz not null default now(),
  primary key (question_id, predictor_id)
);

-- ---------------------------------------------------------------------------
-- Points
-- ---------------------------------------------------------------------------
create table public.challenges (
  id bigint generated always as identity primary key,
  challenger_id uuid not null references public.profiles (id) on delete cascade,
  opponent_id uuid not null references public.profiles (id) on delete cascade,
  prompt text not null check (char_length(prompt) between 3 and 1000),
  stake int not null check (stake between 1 and 5),
  status public.challenge_status not null default 'pending',
  respond_by timestamptz not null default now() + interval '24 hours',
  answer_deadline timestamptz,
  voting_deadline timestamptz,
  winner_id uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  check (challenger_id <> opponent_id)
);

create table public.challenge_entries (
  challenge_id bigint not null references public.challenges (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  primary key (challenge_id, member_id)
);

create table public.challenge_votes (
  challenge_id bigint not null references public.challenges (id) on delete cascade,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  pick_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (challenge_id, voter_id)
);

create table public.points_log (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.profiles (id) on delete cascade,
  amount int not null check (amount <> 0),
  reason text not null check (char_length(trim(reason)) > 0),
  source public.point_source not null,
  created_by uuid references public.profiles (id),   -- null = automatic (system)
  question_id bigint references public.questions (id) on delete set null,
  challenge_id bigint references public.challenges (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.points_log (member_id, created_at);
create index on public.points_log (created_at);

-- Running totals, readable by everyone, published to Realtime so boards update live.
create table public.scores (
  member_id uuid primary key references public.profiles (id) on delete cascade,
  total int not null default 0,
  updated_at timestamptz not null default now()
);

create or replace function public.points_log_to_scores() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into scores (member_id, total, updated_at) values (new.member_id, new.amount, now())
  on conflict (member_id) do update set total = scores.total + excluded.total, updated_at = now();
  return new;
end $$;
create trigger points_log_scores after insert on public.points_log
for each row execute function public.points_log_to_scores();

create or replace function public.profile_score_row() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into scores (member_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger profiles_score_row after insert on public.profiles
for each row execute function public.profile_score_row();

-- Points log is append-only, even for staff.
create or replace function public.forbid_change() returns trigger
language plpgsql as $$ begin raise exception 'points_log is append-only'; end $$;
create trigger points_log_append_only before update or delete on public.points_log
for each row execute function public.forbid_change();

-- ---------------------------------------------------------------------------
-- Quote of the day, halls, badges
-- ---------------------------------------------------------------------------
create table public.quotes (
  quote_date date primary key,
  answer_id bigint not null references public.answers (id) on delete cascade,
  quote_text text not null check (char_length(quote_text) between 1 and 500),
  picked_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.hall_votes (
  answer_id bigint not null references public.answers (id) on delete cascade,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  hall public.hall_kind not null,
  created_at timestamptz not null default now(),
  primary key (answer_id, voter_id)
);

create table public.badges (
  code text primary key,
  name_ar text not null,
  description text not null,
  emoji text not null,
  sort int not null
);
insert into public.badges (code, name_ar, description, emoji, sort) values
  ('philosopher', 'فيلسوف الأسبوع', 'Most-voted answer of the week', '🧠', 1),
  ('comeback',    'رجعلنا تاني',    'Biggest leaderboard rank jump this week', '🚀', 2),
  ('chatterbox',  'الرغاي الرسمي',  'Longest answer of the week', '🗣️', 3),
  ('on_fire',     'مولع',           'Longest current streak', '🔥', 4),
  ('ghost',       'الشبح',          'Most answers in the last 10 minutes before the deadline', '👻', 5),
  ('king',        'ملك الكلام',     'Most Best Answer wins this season', '👑', 6),
  ('seer',        'شايف المستقبل',  'Most correct predictions this week', '🔮', 7),
  ('serious',     'قلبها جد',       'Most 1v1 challenge wins this week', '🥊', 8);

create table public.badge_awards (
  id bigint generated always as identity primary key,
  badge_code text not null references public.badges (code),
  member_id uuid not null references public.profiles (id) on delete cascade,
  week_start date not null,
  value numeric not null,
  created_at timestamptz not null default now(),
  unique (badge_code, member_id, week_start)
);

create table public.badge_runs (
  week_start date primary key,
  ran_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- HR interview practice
-- ---------------------------------------------------------------------------
create table public.interview_questions (
  id bigint generated always as identity primary key,
  prompt text not null check (char_length(prompt) between 3 and 2000),
  category text not null,
  difficulty public.difficulty not null,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.interview_attempts (
  id bigint generated always as identity primary key,
  question_id bigint not null references public.interview_questions (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  answer text not null check (char_length(answer) between 1 and 8000),
  rating int check (rating between 1 and 5),
  feedback text,
  rated_by uuid references public.profiles (id),
  rated_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Voting deadline maintenance: voting on a question closes when the next
-- question's answering closes; the latest question gets answer_deadline + 24h.
-- ---------------------------------------------------------------------------
create or replace function public.recompute_voting_deadlines() returns void
language sql security definer set search_path = public as $$
  update questions q set voting_deadline = coalesce(
    (select min(n.answer_deadline) from questions n where n.question_date > q.question_date),
    q.answer_deadline + interval '24 hours')
  where q.finalized_at is null;
$$;

create or replace function public.questions_set_voting() returns trigger
language plpgsql as $$
begin
  if new.voting_deadline is null then
    new.voting_deadline := new.answer_deadline + interval '24 hours';
  end if;
  return new;
end $$;
create trigger questions_default_voting before insert on public.questions
for each row execute function public.questions_set_voting();

create or replace function public.questions_after_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if pg_trigger_depth() = 1 then perform public.recompute_voting_deadlines(); end if;
  return null;
end $$;
create trigger questions_recompute_voting
after insert or delete or update of answer_deadline, question_date on public.questions
for each statement execute function public.questions_after_change();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- Members never write points or roles directly: those go through the
-- security-definer functions in the next migration, which check permissions.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.seasons enable row level security;
alter table public.questions enable row level security;
alter table public.answers enable row level security;
alter table public.votes enable row level security;
alter table public.predictions enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_entries enable row level security;
alter table public.challenge_votes enable row level security;
alter table public.points_log enable row level security;
alter table public.scores enable row level security;
alter table public.quotes enable row level security;
alter table public.hall_votes enable row level security;
alter table public.badges enable row level security;
alter table public.badge_awards enable row level security;
alter table public.badge_runs enable row level security;
alter table public.interview_questions enable row level security;
alter table public.interview_attempts enable row level security;

-- Lock down defaults: anon gets nothing, authenticated gets only what is granted below.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated, public;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated, public;
-- Helpers used inside RLS policies must stay callable.
grant execute on function public.is_staff(), public.is_admin(), public.cairo_today(),
  public.week_start(date), public.cairo_midnight(date) to authenticated;

-- Profiles: everyone signed in can read; members may change only their nickname.
grant select on public.profiles to authenticated;
grant update (nickname) on public.profiles to authenticated;
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Seasons
grant select, insert, update, delete on public.seasons to authenticated;
create policy seasons_read on public.seasons for select to authenticated using (true);
create policy seasons_admin_write on public.seasons for all to authenticated
  using (is_staff()) with check (is_staff());

-- Questions: members see today's and past questions; staff see and manage all.
grant select on public.questions to authenticated;
grant insert (question_date, prompt, answer_deadline, voting_deadline), update (question_date, prompt, answer_deadline), delete
  on public.questions to authenticated;
create policy questions_read on public.questions for select to authenticated
  using (question_date <= cairo_today() or is_staff());
create policy questions_staff_insert on public.questions for insert to authenticated with check (is_staff());
create policy questions_staff_update on public.questions for update to authenticated
  using (is_staff() and finalized_at is null) with check (is_staff());
create policy questions_staff_delete on public.questions for delete to authenticated using (is_staff() and finalized_at is null);

-- Answers: a member reads/writes only their own row directly. Others' answers are
-- served (anonymised until voting closes) by question_answers(). Staff read all.
grant select on public.answers to authenticated;
grant insert (question_id, member_id, body), update (body, updated_at) on public.answers to authenticated;
create policy answers_read on public.answers for select to authenticated
  using (member_id = auth.uid() or is_staff());
create policy answers_insert_own on public.answers for insert to authenticated with check (
  member_id = auth.uid()
  and exists (select 1 from questions q where q.id = question_id
              and q.question_date <= cairo_today() and now() < q.answer_deadline));
create policy answers_update_own on public.answers for update to authenticated
  using (member_id = auth.uid()
         and exists (select 1 from questions q where q.id = question_id and now() < q.answer_deadline))
  with check (member_id = auth.uid());

-- Votes / predictions: read own only; written through functions.
grant select on public.votes, public.predictions, public.hall_votes, public.challenge_votes to authenticated;
create policy votes_read_own on public.votes for select to authenticated using (voter_id = auth.uid() or is_staff());
create policy predictions_read_own on public.predictions for select to authenticated using (predictor_id = auth.uid() or is_staff());
create policy hall_votes_read_own on public.hall_votes for select to authenticated using (voter_id = auth.uid() or is_staff());
create policy challenge_votes_read_own on public.challenge_votes for select to authenticated using (voter_id = auth.uid() or is_staff());

-- Challenges are public to the team. Entries are hidden until answering ends.
grant select on public.challenges, public.challenge_entries to authenticated;
create policy challenges_read on public.challenges for select to authenticated using (true);
create policy challenge_entries_read on public.challenge_entries for select to authenticated using (
  member_id = auth.uid() or is_staff()
  or exists (select 1 from challenges c where c.id = challenge_id and c.status in ('voting', 'closed')));

-- Points log: own history (staff see all). Scores: everyone.
grant select on public.points_log, public.scores to authenticated;
create policy points_log_read on public.points_log for select to authenticated using (member_id = auth.uid() or is_staff());
create policy scores_read on public.scores for select to authenticated using (true);

-- Quotes, badges: everyone reads.
grant select on public.quotes, public.badges, public.badge_awards to authenticated;
create policy quotes_read on public.quotes for select to authenticated using (true);
create policy badges_read on public.badges for select to authenticated using (true);
create policy badge_awards_read on public.badge_awards for select to authenticated using (true);

-- Interview questions: everyone reads, staff manage.
grant select, insert, update, delete on public.interview_questions to authenticated;
create policy iq_read on public.interview_questions for select to authenticated using (true);
create policy iq_staff_write on public.interview_questions for all to authenticated
  using (is_staff()) with check (is_staff());

-- Interview attempts: visible only to the member and staff; members insert their own.
grant select, insert (question_id, member_id, answer) on public.interview_attempts to authenticated;
create policy ia_read on public.interview_attempts for select to authenticated using (member_id = auth.uid() or is_staff());
create policy ia_insert_own on public.interview_attempts for insert to authenticated with check (member_id = auth.uid());

-- Identity sequences for inserts that go through RLS
grant usage on all sequences in schema public to authenticated;

-- Realtime: live leaderboard and badge feed
alter publication supabase_realtime add table public.scores, public.badge_awards;
