-- Union scores: RPC functions, finalization, badges, cron
-- Every function that changes points or protected state is SECURITY DEFINER and
-- checks the caller's role itself. Nobody can give points to themselves.

alter table public.challenges add column closed_at timestamptz;

-- ---------------------------------------------------------------------------
-- Small internal helpers
-- ---------------------------------------------------------------------------
create or replace function public._require_staff() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Only Admin/HR can do that' using errcode = '42501'; end if;
end $$;

create or replace function public._log_points(
  p_member uuid, p_amount int, p_reason text, p_source point_source,
  p_by uuid default null, p_question bigint default null, p_challenge bigint default null)
returns void language sql security definer set search_path = public as $$
  insert into points_log (member_id, amount, reason, source, created_by, question_id, challenge_id)
  values (p_member, p_amount, p_reason, p_source, p_by, p_question, p_challenge);
$$;

-- ---------------------------------------------------------------------------
-- Account
-- ---------------------------------------------------------------------------
create or replace function public.mark_password_changed() returns void
language sql security definer set search_path = public as $$
  update profiles set must_change_password = false where id = auth.uid();
$$;

create or replace function public.set_role(p_member uuid, p_role app_role) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Only Admin can change roles' using errcode = '42501'; end if;
  if p_member = auth.uid() then raise exception 'You cannot change your own role'; end if;
  update profiles set role = p_role where id = p_member;
end $$;

-- ---------------------------------------------------------------------------
-- Staff: points, grading, featuring, quotes, tie-breaks, interviews
-- ---------------------------------------------------------------------------
create or replace function public.add_points(p_member uuid, p_amount int, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _require_staff();
  if p_member = auth.uid() then raise exception 'You cannot change your own points'; end if;
  if p_amount = 0 then raise exception 'Amount cannot be zero'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'A reason is required'; end if;
  perform _log_points(p_member, p_amount, trim(p_reason), 'manual', auth.uid());
end $$;

create or replace function public.grade_answer(p_answer bigint, p_points int, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare a answers; q questions; delta int;
begin
  perform _require_staff();
  select * into a from answers where id = p_answer for update;
  if not found then raise exception 'Answer not found'; end if;
  if a.member_id = auth.uid() then raise exception 'You cannot grade your own answer'; end if;
  select * into q from questions where id = a.question_id;
  if now() < q.answer_deadline then raise exception 'Answering is still open'; end if;
  if p_points < 0 or p_points > 100 then raise exception 'Points must be between 0 and 100'; end if;

  delta := p_points - coalesce(a.graded_points, 0);
  update answers set graded_points = p_points, graded_by = auth.uid(), graded_at = now() where id = p_answer;
  if delta <> 0 then
    perform _log_points(a.member_id, delta,
      format('Graded answer (%s)%s', to_char(q.question_date, 'YYYY-MM-DD'),
             case when coalesce(trim(p_note), '') <> '' then ': ' || trim(p_note) else '' end),
      'manual', auth.uid(), q.id);
  end if;
end $$;

create or replace function public.feature_answer(p_answer bigint, p_featured boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _require_staff();
  update answers set featured = p_featured where id = p_answer;
end $$;

create or replace function public.pick_quote(p_answer bigint, p_text text, p_date date default null) returns void
language plpgsql security definer set search_path = public as $$
declare a answers; q questions;
begin
  perform _require_staff();
  select * into a from answers where id = p_answer;
  if not found then raise exception 'Answer not found'; end if;
  select * into q from questions where id = a.question_id;
  if q.finalized_at is null then raise exception 'Pick quotes only after voting closes (answers are anonymous until then)'; end if;
  if position(trim(p_text) in a.body) = 0 then raise exception 'The quote must be text from the answer'; end if;
  insert into quotes (quote_date, answer_id, quote_text, picked_by)
  values (coalesce(p_date, cairo_today()), p_answer, trim(p_text), auth.uid())
  on conflict (quote_date) do update set answer_id = excluded.answer_id, quote_text = excluded.quote_text,
    picked_by = excluded.picked_by, created_at = now();
end $$;

create or replace function public.rate_interview(p_attempt bigint, p_rating int, p_feedback text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _require_staff();
  if p_rating not between 1 and 5 then raise exception 'Rating must be 1-5'; end if;
  update interview_attempts set rating = p_rating, feedback = nullif(trim(p_feedback), ''),
    rated_by = auth.uid(), rated_at = now()
  where id = p_attempt and member_id <> auth.uid();
  if not found then raise exception 'Attempt not found (or it is your own)'; end if;
end $$;

-- ---------------------------------------------------------------------------
-- Member actions: votes, predictions, halls
-- ---------------------------------------------------------------------------
create or replace function public.cast_vote(p_answer bigint) returns void
language plpgsql security definer set search_path = public as $$
declare a answers; q questions;
begin
  select * into a from answers where id = p_answer;
  if not found then raise exception 'Answer not found'; end if;
  select * into q from questions where id = a.question_id;
  if now() < q.answer_deadline then raise exception 'Voting has not started yet'; end if;
  if now() >= q.voting_deadline or q.finalized_at is not null then raise exception 'Voting is closed'; end if;
  if a.member_id = auth.uid() then raise exception 'No voting for yourself 😄'; end if;
  insert into votes (question_id, voter_id, answer_id) values (q.id, auth.uid(), p_answer)
  on conflict (question_id, voter_id) do update set answer_id = excluded.answer_id, created_at = now();
end $$;

create or replace function public.make_prediction(p_question bigint, p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare q questions;
begin
  select * into q from questions where id = p_question;
  if not found or q.question_date > cairo_today() then raise exception 'Question not found'; end if;
  if now() >= q.answer_deadline then raise exception 'Predictions close when answering closes'; end if;
  if not exists (select 1 from profiles where id = p_member) then raise exception 'Member not found'; end if;
  insert into predictions (question_id, predictor_id, predicted_member_id) values (p_question, auth.uid(), p_member)
  on conflict (question_id, predictor_id) do update set predicted_member_id = excluded.predicted_member_id, created_at = now();
end $$;

create or replace function public.hall_vote(p_answer bigint, p_hall hall_kind) returns void
language plpgsql security definer set search_path = public as $$
declare a answers;
begin
  select * into a from answers where id = p_answer;
  if not found then raise exception 'Answer not found'; end if;
  if a.member_id = auth.uid() then raise exception 'No self-votes'; end if;
  if not exists (select 1 from questions where id = a.question_id and finalized_at is not null) then
    raise exception 'Hall votes open after the daily vote closes';
  end if;
  if p_hall is null then
    delete from hall_votes where answer_id = p_answer and voter_id = auth.uid();
  else
    insert into hall_votes (answer_id, voter_id, hall) values (p_answer, auth.uid(), p_hall)
    on conflict (answer_id, voter_id) do update set hall = excluded.hall, created_at = now();
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 1v1 challenges
-- ---------------------------------------------------------------------------
create or replace function public.create_challenge(p_opponent uuid, p_prompt text, p_stake int) returns bigint
language plpgsql security definer set search_path = public as $$
declare new_id bigint;
begin
  if p_opponent = auth.uid() then raise exception 'You cannot challenge yourself'; end if;
  if p_stake not between 1 and 5 then raise exception 'Stake must be 1-5 points'; end if;
  if not exists (select 1 from profiles where id = p_opponent) then raise exception 'Member not found'; end if;
  insert into challenges (challenger_id, opponent_id, prompt, stake)
  values (auth.uid(), p_opponent, trim(p_prompt), p_stake) returning id into new_id;
  return new_id;
end $$;

create or replace function public.respond_challenge(p_challenge bigint, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare c challenges;
begin
  select * into c from challenges where id = p_challenge for update;
  if not found or c.opponent_id <> auth.uid() then raise exception 'Challenge not found'; end if;
  if c.status <> 'pending' or now() >= c.respond_by then raise exception 'This challenge is no longer waiting for you'; end if;
  if p_accept then
    update challenges set status = 'answering', answer_deadline = now() + interval '24 hours' where id = c.id;
  else
    update challenges set status = 'declined', closed_at = now() where id = c.id;
  end if;
end $$;

create or replace function public.submit_challenge_entry(p_challenge bigint, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare c challenges;
begin
  select * into c from challenges where id = p_challenge for update;
  if not found or auth.uid() not in (c.challenger_id, c.opponent_id) then raise exception 'Challenge not found'; end if;
  if c.status <> 'answering' or now() >= c.answer_deadline then raise exception 'Answering is closed'; end if;
  insert into challenge_entries (challenge_id, member_id, body) values (c.id, auth.uid(), trim(p_body))
  on conflict (challenge_id, member_id) do update set body = excluded.body, created_at = now();
  if (select count(*) from challenge_entries where challenge_id = c.id) = 2 then
    update challenges set status = 'voting', voting_deadline = now() + interval '24 hours' where id = c.id;
  end if;
end $$;

create or replace function public.vote_challenge(p_challenge bigint, p_pick uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c challenges;
begin
  select * into c from challenges where id = p_challenge;
  if not found then raise exception 'Challenge not found'; end if;
  if auth.uid() in (c.challenger_id, c.opponent_id) then raise exception 'Players cannot vote in their own challenge'; end if;
  if c.status <> 'voting' or now() >= c.voting_deadline then raise exception 'Voting is closed'; end if;
  if p_pick not in (c.challenger_id, c.opponent_id) then raise exception 'Pick one of the two players'; end if;
  insert into challenge_votes (challenge_id, voter_id, pick_id) values (c.id, auth.uid(), p_pick)
  on conflict (challenge_id, voter_id) do update set pick_id = excluded.pick_id, created_at = now();
end $$;

create or replace function public._settle_challenge(p_challenge bigint, p_winner uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare c challenges; loser uuid;
begin
  select * into c from challenges where id = p_challenge;
  update challenges set status = 'closed', winner_id = p_winner, closed_at = now() where id = c.id;
  if p_winner is null then return; end if;  -- draw / nobody answered: no points move
  loser := case when p_winner = c.challenger_id then c.opponent_id else c.challenger_id end;
  perform _log_points(p_winner, c.stake, format('Won 1v1 challenge #%s%s', c.id, p_note), 'challenge', null, null, c.id);
  perform _log_points(loser, -c.stake, format('Lost 1v1 challenge #%s%s', c.id, p_note), 'challenge', null, null, c.id);
end $$;

create or replace function public.tick_challenges() returns void
language plpgsql security definer set search_path = public as $$
declare c challenges; entries uuid[]; a int; b int;
begin
  update challenges set status = 'expired', closed_at = now() where status = 'pending' and now() >= respond_by;

  for c in select * from challenges where status = 'answering' and now() >= answer_deadline for update loop
    select array_agg(member_id) into entries from challenge_entries where challenge_id = c.id;
    if entries is null then
      perform _settle_challenge(c.id, null, '');
    else  -- only one side answered: forfeit
      perform _settle_challenge(c.id, entries[1], ' (forfeit)');
    end if;
  end loop;

  for c in select * from challenges where status = 'voting' and now() >= voting_deadline for update loop
    select count(*) filter (where pick_id = c.challenger_id), count(*) filter (where pick_id = c.opponent_id)
      into a, b from challenge_votes where challenge_id = c.id;
    perform _settle_challenge(c.id,
      case when a > b then c.challenger_id when b > a then c.opponent_id end, '');
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Daily question finalization
-- ---------------------------------------------------------------------------
-- Finalizes one question whose best answer (if any) is settled:
--  * best-answer runs: a member's run counts their own answers in order; a win
--    extends it, an answer that doesn't win resets it, skipped questions don't
--    matter. 2 in a row = +1 point, max once per (Sunday) week. A bonus uses the run.
--  * predictions: every 5 correct predictions (all-time) = +1 point.
-- A question with no votes at all is "void": no winner, runs unchanged.
create or replace function public._finalize_question(p_question bigint) returns void
language plpgsql security definer set search_path = public as $$
declare q questions; winner uuid; wk date; p record; due int;
begin
  select * into q from questions where id = p_question for update;
  if q.finalized_at is not null then return; end if;
  select member_id into winner from answers where id = q.best_answer_id;
  update questions set finalized_at = now(), needs_tiebreak = false where id = q.id;
  if winner is null then return; end if;

  update profiles pr set best_run = case when pr.id = winner then pr.best_run + 1 else 0 end
  where pr.id in (select member_id from answers where question_id = q.id);

  wk := week_start(q.question_date);
  if (select best_run from profiles where id = winner) >= 2
     and not exists (select 1 from points_log where member_id = winner and source = 'streak_bonus'
                     and created_at >= cairo_midnight(wk) and created_at < cairo_midnight(wk + 7)) then
    perform _log_points(winner, 1, 'Best Answer 2 in a row 🏆', 'streak_bonus', null, q.id);
    update profiles set best_run = 0 where id = winner;
  end if;

  update predictions set correct = (predicted_member_id = winner) where question_id = q.id;
  for p in
    select pr.id, pr.prediction_bonuses,
           (select count(*) from predictions x where x.predictor_id = pr.id and x.correct) as correct_total
    from profiles pr
    where pr.id in (select predictor_id from predictions where question_id = q.id and correct)
  loop
    due := (p.correct_total / 5)::int - p.prediction_bonuses;
    if due > 0 then
      perform _log_points(p.id, due, format('%s correct predictions 🔮', p.correct_total), 'prediction', null, q.id);
      update profiles set prediction_bonuses = prediction_bonuses + due where id = p.id;
    end if;
  end loop;
end $$;

-- Walks due questions in date order. A tie stops the walk until Admin/HR break it,
-- so best-answer runs are always applied in order.
create or replace function public.finalize_due_questions() returns void
language plpgsql security definer set search_path = public as $$
declare q questions; top_votes int; top_count int; top_answer bigint;
begin
  for q in select * from questions where finalized_at is null and voting_deadline <= now()
           order by question_date loop
    if q.best_answer_id is null then
      with c as (select answer_id, count(*) n from votes where question_id = q.id group by answer_id)
      select (select max(n) from c), (select count(*) from c where n = (select max(n) from c))
        into top_votes, top_count;
      if top_votes is not null and top_count > 1 then
        update questions set needs_tiebreak = true where id = q.id;
        exit;
      end if;
      if top_votes is not null then
        select answer_id into top_answer from votes where question_id = q.id
          group by answer_id order by count(*) desc limit 1;
        update questions set best_answer_id = top_answer where id = q.id;
      end if;
    end if;
    perform _finalize_question(q.id);
  end loop;
end $$;

create or replace function public.break_tie(p_question bigint, p_answer bigint) returns void
language plpgsql security definer set search_path = public as $$
declare q questions; top int;
begin
  perform _require_staff();
  select * into q from questions where id = p_question for update;
  if not found or not q.needs_tiebreak or q.finalized_at is not null then raise exception 'No tie to break'; end if;
  select max(n) into top from (select count(*) n from votes where question_id = q.id group by answer_id) s;
  if (select count(*) from votes where question_id = q.id and answer_id = p_answer) <> top then
    raise exception 'Pick one of the tied answers';
  end if;
  update questions set best_answer_id = p_answer where id = q.id;
  perform finalize_due_questions();
end $$;

-- ---------------------------------------------------------------------------
-- Read functions (security definer so they can aggregate across members
-- while hiding what members must not see)
-- ---------------------------------------------------------------------------
-- Leaderboard over a Cairo date range (inclusive). Nulls = all-time.
create or replace function public.leaderboard(p_from date default null, p_to date default null)
returns table (member_id uuid, username text, nickname text, role app_role, points bigint, rank bigint)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.nickname, p.role, coalesce(sum(l.amount), 0)::bigint,
         rank() over (order by coalesce(sum(l.amount), 0) desc)
  from profiles p
  left join points_log l on l.member_id = p.id
    and (p_from is null or l.created_at >= cairo_midnight(p_from))
    and (p_to is null or l.created_at < cairo_midnight(p_to + 1))
  group by p.id
  order by 5 desc, p.username;
$$;

-- Answers to a question, as the caller may see them:
--  * before the answer deadline: only your own
--  * until voting closes: everyone's text, no names, no vote counts (staff see names)
--  * after: names, vote counts, best answer
create or replace function public.question_answers(p_question bigint)
returns table (id bigint, body text, author_id uuid, author_name text, author_username text, votes bigint,
               is_mine boolean, is_best boolean, featured boolean, graded_points int, my_hall hall_kind)
language plpgsql stable security definer set search_path = public as $$
declare q questions; staff boolean := is_staff(); revealed boolean;
begin
  select * into q from questions where questions.id = p_question;
  if not found or (q.question_date > cairo_today() and not staff) then return; end if;
  revealed := q.finalized_at is not null or now() >= q.voting_deadline;
  return query
    select a.id, a.body,
           case when revealed or staff or a.member_id = auth.uid() then a.member_id end,
           case when revealed or staff or a.member_id = auth.uid() then coalesce(p.nickname, p.username) end,
           case when revealed or staff or a.member_id = auth.uid() then p.username end,
           case when revealed or staff then (select count(*) from votes v where v.answer_id = a.id) end,
           a.member_id = auth.uid(),
           a.id = q.best_answer_id,
           a.featured,
           case when staff or a.member_id = auth.uid() then a.graded_points end,
           (select h.hall from hall_votes h where h.answer_id = a.id and h.voter_id = auth.uid())
    from answers a join profiles p on p.id = a.member_id
    where a.question_id = q.id
      and (now() >= q.answer_deadline or staff or a.member_id = auth.uid())
    order by case when revealed then (select count(*) from votes v where v.answer_id = a.id) end desc nulls last,
             md5(a.id::text || q.id::text);  -- stable shuffle while anonymous
end $$;

-- Best answers (finalized), newest first; optionally for one member.
create or replace function public.best_answers(p_member uuid default null, p_limit int default 10)
returns table (question_id bigint, question_date date, prompt text, answer_id bigint, body text,
               author_id uuid, author_name text, author_username text, votes bigint)
language sql stable security definer set search_path = public as $$
  select q.id, q.question_date, q.prompt, a.id, a.body, a.member_id, coalesce(p.nickname, p.username), p.username,
         (select count(*) from votes v where v.answer_id = a.id)
  from questions q join answers a on a.id = q.best_answer_id join profiles p on p.id = a.member_id
  where q.finalized_at is not null and (p_member is null or a.member_id = p_member)
  order by q.question_date desc limit p_limit;
$$;

-- Featured answers for a profile (only once their question is revealed).
create or replace function public.featured_answers(p_member uuid)
returns table (question_date date, prompt text, answer_id bigint, body text)
language sql stable security definer set search_path = public as $$
  select q.question_date, q.prompt, a.id, a.body
  from answers a join questions q on q.id = a.question_id
  where a.member_id = p_member and a.featured and q.finalized_at is not null
  order by q.question_date desc;
$$;

-- Answer streak: consecutive daily questions answered. Today's open question
-- doesn't break a streak until its deadline passes.
create or replace function public.current_streaks()
returns table (member_id uuid, username text, nickname text, streak bigint)
language sql stable security definer set search_path = public as $$
  with qs as (
    select id, answer_deadline, row_number() over (order by question_date desc) rn
    from questions where question_date <= cairo_today()
  ), per as (
    select p.id member_id, qs.rn,
           exists (select 1 from answers a where a.question_id = qs.id and a.member_id = p.id) answered,
           now() < qs.answer_deadline as still_open
    from profiles p cross join qs
  ), brk as (
    select member_id, min(rn) first_break from per where not answered and not still_open group by member_id
  )
  select p.id, p.username, p.nickname,
         (select count(*) from per x where x.member_id = p.id and x.answered
            and x.rn < coalesce((select first_break from brk where brk.member_id = p.id), 2147483647))
  from profiles p
  order by 4 desc, p.username;
$$;

create or replace function public.hall_rankings(p_hall hall_kind, p_limit int default 20)
returns table (answer_id bigint, body text, author_id uuid, author_name text, author_username text,
               question_date date, prompt text, votes bigint, my_hall hall_kind)
language sql stable security definer set search_path = public as $$
  select a.id, a.body, a.member_id, coalesce(p.nickname, p.username), p.username, q.question_date, q.prompt, count(*),
         (select h2.hall from hall_votes h2 where h2.answer_id = a.id and h2.voter_id = auth.uid())
  from hall_votes h join answers a on a.id = h.answer_id
  join questions q on q.id = a.question_id join profiles p on p.id = a.member_id
  where h.hall = p_hall and q.finalized_at is not null
  group by a.id, p.id, q.id
  order by count(*) desc, q.question_date desc limit p_limit;
$$;

create or replace function public.best_answer_wins(p_member uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select count(*) from questions q join answers a on a.id = q.best_answer_id
  where a.member_id = p_member and q.finalized_at is not null;
$$;

-- ---------------------------------------------------------------------------
-- Weekly badges (ties: everyone tied gets it). Runs for a finished week.
-- ---------------------------------------------------------------------------
create or replace function public.compute_badges(p_week date) returns void
language plpgsql security definer set search_path = public as $$
declare ws date := week_start(p_week); we date := week_start(p_week) + 7;
        t0 timestamptz := cairo_midnight(week_start(p_week)); t1 timestamptz := cairo_midnight(week_start(p_week) + 7);
        s_from date; s_to date;
begin
  -- فيلسوف الأسبوع: most-voted single answer of the week
  insert into badge_awards (badge_code, member_id, week_start, value)
  select 'philosopher', member_id, ws, v from (
    select member_id, v, max(v) over () mx from (
      select a.member_id, max(c.n) v from answers a
      join questions q on q.id = a.question_id and q.question_date >= ws and q.question_date < we
      join (select answer_id, count(*) n from votes group by answer_id) c on c.answer_id = a.id
      group by a.member_id) s) t
  where v = mx and v > 0 on conflict do nothing;

  -- رجعلنا تاني: biggest all-time rank jump (end of last week -> end of this week)
  insert into badge_awards (badge_code, member_id, week_start, value)
  select 'comeback', id, ws, v from (
    select id, v, max(v) over () mx from (
      select p.id,
        (select r from (select p2.id, rank() over (order by coalesce(sum(l.amount), 0) desc) r
                        from profiles p2 left join points_log l on l.member_id = p2.id and l.created_at < t0
                        where p2.created_at < t1 group by p2.id) x where x.id = p.id)
      - (select r from (select p2.id, rank() over (order by coalesce(sum(l.amount), 0) desc) r
                        from profiles p2 left join points_log l on l.member_id = p2.id and l.created_at < t1
                        where p2.created_at < t1 group by p2.id) y where y.id = p.id) as v
      from profiles p where p.created_at < t1) s) t
  where v = mx and v > 0 on conflict do nothing;

  -- الرغاي الرسمي: longest answer of the week
  insert into badge_awards (badge_code, member_id, week_start, value)
  select 'chatterbox', member_id, ws, v from (
    select member_id, v, max(v) over () mx from (
      select a.member_id, max(char_length(a.body)) v from answers a
      join questions q on q.id = a.question_id and q.question_date >= ws and q.question_date < we
      group by a.member_id) s) t
  where v = mx and v > 0 on conflict do nothing;

  -- مولع: longest current answer streak
  insert into badge_awards (badge_code, member_id, week_start, value)
  select 'on_fire', member_id, ws, v from (
    select member_id, streak v, max(streak) over () mx from current_streaks()) t
  where v = mx and v > 0 on conflict do nothing;

  -- الشبح: most answers submitted in the last 10 minutes before the deadline
  insert into badge_awards (badge_code, member_id, week_start, value)
  select 'ghost', member_id, ws, v from (
    select member_id, v, max(v) over () mx from (
      select a.member_id, count(*) v from answers a
      join questions q on q.id = a.question_id and q.question_date >= ws and q.question_date < we
      where a.created_at >= q.answer_deadline - interval '10 minutes' and a.created_at < q.answer_deadline
      group by a.member_id) s) t
  where v = mx and v > 0 on conflict do nothing;

  -- ملك الكلام: most Best Answer wins this season (custom season covering the
  -- week's last day, otherwise its calendar month), up to the end of the week
  select starts_on, ends_on into s_from, s_to from seasons
    where starts_on <= we - 1 and ends_on >= we - 1 order by starts_on desc limit 1;
  if s_from is null then
    s_from := date_trunc('month', (we - 1)::timestamp)::date;
  end if;
  insert into badge_awards (badge_code, member_id, week_start, value)
  select 'king', member_id, ws, v from (
    select member_id, v, max(v) over () mx from (
      select a.member_id, count(*) v from questions q join answers a on a.id = q.best_answer_id
      where q.finalized_at is not null and q.question_date >= s_from and q.question_date < we
      group by a.member_id) s) t
  where v = mx and v > 0 on conflict do nothing;

  -- شايف المستقبل: most correct predictions this week
  insert into badge_awards (badge_code, member_id, week_start, value)
  select 'seer', predictor_id, ws, v from (
    select predictor_id, v, max(v) over () mx from (
      select pr.predictor_id, count(*) v from predictions pr
      join questions q on q.id = pr.question_id and q.question_date >= ws and q.question_date < we
      where pr.correct group by pr.predictor_id) s) t
  where v = mx and v > 0 on conflict do nothing;

  -- قلبها جد: most 1v1 challenge wins this week
  insert into badge_awards (badge_code, member_id, week_start, value)
  select 'serious', winner_id, ws, v from (
    select winner_id, v, max(v) over () mx from (
      select winner_id, count(*) v from challenges
      where winner_id is not null and closed_at >= t0 and closed_at < t1 group by winner_id) s) t
  where v = mx and v > 0 on conflict do nothing;

  insert into badge_runs (week_start) values (ws) on conflict do nothing;
end $$;

-- ---------------------------------------------------------------------------
-- Cron: one tick a minute does everything time-based.
-- ---------------------------------------------------------------------------
create or replace function public.tick() returns void
language plpgsql security definer set search_path = public as $$
declare last_week date := week_start(cairo_today()) - 7;
begin
  perform finalize_due_questions();
  perform tick_challenges();
  if not exists (select 1 from badge_runs where week_start = last_week) then
    perform compute_badges(last_week);
  end if;
end $$;

select cron.schedule('union-tick', '* * * * *', $$select public.tick()$$);

-- ---------------------------------------------------------------------------
-- Grants: only these RPCs are callable by signed-in users. Internal helpers
-- (_*), finalize/tick/compute_badges stay private (cron runs as postgres).
-- ---------------------------------------------------------------------------
grant execute on function
  public.mark_password_changed(),
  public.set_role(uuid, app_role),
  public.add_points(uuid, int, text),
  public.grade_answer(bigint, int, text),
  public.feature_answer(bigint, boolean),
  public.pick_quote(bigint, text, date),
  public.rate_interview(bigint, int, text),
  public.cast_vote(bigint),
  public.make_prediction(bigint, uuid),
  public.hall_vote(bigint, hall_kind),
  public.create_challenge(uuid, text, int),
  public.respond_challenge(bigint, boolean),
  public.submit_challenge_entry(bigint, text),
  public.vote_challenge(bigint, uuid),
  public.break_tie(bigint, bigint),
  public.leaderboard(date, date),
  public.question_answers(bigint),
  public.best_answers(uuid, int),
  public.featured_answers(uuid),
  public.current_streaks(),
  public.hall_rankings(hall_kind, int),
  public.best_answer_wins(uuid)
to authenticated;
