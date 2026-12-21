# 🏆 Union Scores

A playful internal scoreboard for the team: daily questions, anonymous voting, Best Answer of the Day, streaks, 1v1 challenges, predictions, Hall of Fame/Shame, weekly badges and HR interview practice.

**Stack:** Next.js 16 (App Router, TypeScript) · Supabase (Postgres, Auth, Realtime, pg_cron) · Tailwind 4. All dates and deadlines use **Africa/Cairo**; weeks start on **Sunday**.

## Run it locally

Requires Node 20+ and Docker.

```bash
npm install
npx supabase start                          # local Postgres/Auth/Realtime; applies supabase/migrations
ADMIN_PASSWORD='choose-one' npm run create-admin   # creates the "admin" account
npm run dev                                 # http://localhost:3000
```

`.env.local` holds the local Supabase keys (see `.env.example`). After changing SQL, run `npx supabase db reset` and then `npm run db:types`.

## Deploy (free tiers)

1. **Supabase**: create a free project at supabase.com.
   - In **Authentication → Sign In / Providers → Email**, turn **off "Allow new users to sign up"**. Accounts are created only by the Admin.
   - Push the schema: `npx supabase login`, then `npx supabase link --project-ref <ref>`, then `npx supabase db push`.
   - Under **Project Settings → API Keys**, copy the URL, the publishable key and the secret key.
2. **Create the admin** against the hosted project: put the hosted values in `.env.local` (or a separate env file) and run `ADMIN_PASSWORD='...' npm run create-admin`.
3. **Host the Next.js app** on Netlify or Vercel. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` as environment variables.
   Note: Vercel's free Hobby plan is for non-commercial use only, so a company tool may need Netlify's free plan or a paid Vercel plan.

Free Supabase projects pause after a week with no activity. Daily use keeps it awake.

## Accounts and roles

- People sign in with a **username**. New accounts start with password `123`, and the app makes them choose a new password on first sign-in. Members can set a nickname.
- **Admin**: everything, plus adding members, resetting passwords to `123`, and changing roles.
- **HR**: points, grading, questions, Quote of the Day, featured answers, interview questions, seasons, tie-breaks.
- **Member**: answer, vote, predict, challenge, practise interviews. Cannot change points or roles.
- Admin and HR appear on the leaderboard like everyone else. **Nobody can grade their own answer or change their own points.**

Supabase Auth needs an email and 6+ character passwords. Each username therefore maps to `username@users.union.invalid`, and passwords get a fixed suffix before going to Supabase (`lib/accounts.ts`). Users never see either.

## Game rules (as implemented)

| Thing | Rule |
|---|---|
| Daily question | One per date. Visible from 00:00 Cairo time on its date. Answers close at the time HR sets (default 18:00). |
| Voting | Opens when answering closes. Closes when the **next** question's answering closes, or 24h later if no next question exists. One vote per person, which can be changed until close. No self-votes. Vote counts are hidden until close. |
| Anonymity | Members can't see other answers until answering closes. Names stay hidden until voting closes. Staff see names (needed for grading). |
| Best Answer | Most votes wins. **Ties go to Admin/HR**: later questions wait until the tie is broken, so streaks stay in order. A question with no votes has no winner. |
| Best Answer bonus | Counted over a member's **own** answers in order. Skipping a day doesn't break the run, but answering without winning does. **2 wins in a row = +1 point**, at most once per Sunday–Saturday week. The bonus uses up the run. |
| Grading | Separate from voting. Staff award 0–100 points per answer. Regrading logs only the difference. |
| Predictions | Pick who will win before answering closes. **Every 5 correct predictions = +1 point.** |
| 1v1 | Stake 1–5 points, set by the challenger. 24h to accept, 24h to answer, 24h for everyone else to vote. Not answering = forfeit. Draw = no points. Scores can go negative. |
| Answer streak 🔥 | Consecutive daily questions answered. No points. Today's question only breaks a streak after its deadline. |
| Hall of Fame / Shame | After voting closes, anyone can put an answer in one hall (not their own). |
| Badges | Computed every Sunday for the week before. Everyone tied for a badge gets it. ملك الكلام counts the current custom season, or the calendar month if there is none. |
| Points log | Append-only. Every change stores member, amount, reason, source, who made it, and when. |

## Where things live

- `supabase/migrations/…_schema.sql`: tables, RLS policies, grants, triggers
- `supabase/migrations/…_functions.sql`: all point-changing logic as role-checked `SECURITY DEFINER` functions, finalization, badges, and the `pg_cron` job (`tick()` every minute)
- `app/actions.ts`: server actions (thin wrappers around the DB functions)
- `app/*`: pages. Dashboard is `app/page.tsx`. Admin/HR console is `app/admin/page.tsx`
- `scripts/create-admin.mjs`: bootstrap the Admin account
