import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireMe, nameOf } from "@/lib/me";
import { cairoToday, weekStart, addDays, fmtDate, fmtDateTime } from "@/lib/time";
import { phaseOf, phaseLabel } from "@/lib/questions";
import { Countdown } from "@/components/Countdown";
import { LiveLeaderboard, type BoardRow } from "@/components/LiveLeaderboard";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { BadgeChip, type BadgeAward } from "@/components/Badges";
import { submitAnswer, predict } from "@/app/actions";

async function Dashboard() {
  const me = await requireMe();
  const supabase = await createClient();
  const today = cairoToday();
  const ws = weekStart(today);

  const [board, todayQ, best, streaks, badges, quote, members] = await Promise.all([
    supabase.rpc("leaderboard", { p_from: ws, p_to: addDays(ws, 6) }),
    supabase.from("questions").select("*").eq("question_date", today).maybeSingle(),
    supabase.rpc("best_answers", { p_limit: 1 }),
    supabase.rpc("current_streaks"),
    supabase.from("badge_awards").select("badge_code, week_start, value, member_id, badges(name_ar, emoji, description), profiles(username, nickname)")
      .order("week_start", { ascending: false }).order("badge_code").limit(24),
    supabase.from("quotes").select("quote_text, quote_date, answers(member_id, profiles!answers_member_id_fkey(username, nickname))")
      .order("quote_date", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("profiles").select("id, username, nickname").order("username"),
  ]);

  const q = todayQ.data;
  const [myAnswer, myPrediction, votingQ] = await Promise.all([
    q ? supabase.from("answers").select("body").eq("question_id", q.id).eq("member_id", me.id).maybeSingle() : null,
    q ? supabase.from("predictions").select("predicted_member_id").eq("question_id", q.id).eq("predictor_id", me.id).maybeSingle() : null,
    // The question currently in its voting window, if any
    supabase.from("questions").select("id, question_date, voting_deadline").is("finalized_at", null)
      .lt("answer_deadline", new Date().toISOString()).order("question_date", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const latestWeek = badges.data?.[0]?.week_start;
  const latestBadges = (badges.data ?? []).filter((b) => b.week_start === latestWeek);
  const b = best.data?.[0];
  const phase = q ? phaseOf(q) : null;

  return (
    <>
      <h1>Hey {nameOf(me)} 👋</h1>
      <div className="dash">
        <section className="card a-board">
          <h2>🏆 This week</h2>
          <LiveLeaderboard initial={(board.data ?? []) as BoardRow[]} from={ws} to={addDays(ws, 6)} meId={me.id} limit={10} />
          <p className="small"><Link href="/leaderboard">Full leaderboard: month, all-time, seasons →</Link></p>
        </section>

        <section className="card a-today">
          <h2>❓ Today&apos;s question</h2>
          {!q && <p className="empty">No question today. Enjoy the peace 🧘</p>}
          {q && (
            <div className="stack">
              <p className="rtl-ok" style={{ fontSize: "1.15rem", fontWeight: 700 }} dir="auto">{q.prompt}</p>
              <p className="small">
                <span className="pill">{phaseLabel[phase!]}</span>{" "}
                {phase === "answering" && <Countdown to={q.answer_deadline} label="to answer" />}
              </p>
              {phase === "answering" ? (
                <>
                  <ActionForm action={submitAnswer}>
                    <input type="hidden" name="question_id" value={q.id} />
                    <textarea name="body" dir="auto" defaultValue={myAnswer?.data?.body ?? ""} placeholder="Your answer (anonymous until voting closes)…" required />
                    <SubmitButton>{myAnswer?.data ? "Update answer" : "Submit answer"}</SubmitButton>
                  </ActionForm>
                  <ActionForm action={predict} className="row">
                    <input type="hidden" name="question_id" value={q.id} />
                    <div className="grow">
                      <label htmlFor="predict">🔮 Who&apos;ll win Best Answer? (5 correct = +1 point)</label>
                      <select id="predict" name="member_id" defaultValue={myPrediction?.data?.predicted_member_id ?? ""} required>
                        <option value="" disabled>Pick someone…</option>
                        {members.data?.map((m) => <option key={m.id} value={m.id}>{m.nickname || m.username}</option>)}
                      </select>
                    </div>
                    <SubmitButton className="btn-ghost">Predict</SubmitButton>
                  </ActionForm>
                </>
              ) : (
                <Link className="btn" href={`/questions/${q.id}`} style={{ display: "inline-block", textDecoration: "none" }}>See answers →</Link>
              )}
            </div>
          )}
          {votingQ.data && (
            <p className="small" style={{ marginTop: "1rem" }}>
              🗳️ Voting open for <Link href={`/questions/${votingQ.data.id}`}>{fmtDate(votingQ.data.question_date)}</Link>{" "}
              · <Countdown to={votingQ.data.voting_deadline} label="left" done="closing…" />
            </p>
          )}
        </section>

        <section className="card a-best">
          <h2>⭐ Latest Best Answer</h2>
          {b ? (
            <div className="answer best">
              <p className="muted small" dir="auto">{fmtDate(b.question_date)} · {b.prompt}</p>
              <div className="body">{b.body}</div>
              <div className="meta">
                <Link href={`/members/${b.author_username}`} dir="auto">by {b.author_name}</Link> · {b.votes} votes
              </div>
            </div>
          ) : <p className="empty">No winner yet. Go vote!</p>}
          <h2 style={{ marginTop: "1.2rem" }}>💬 Quote of the Day</h2>
          {quote.data ? (
            <>
              <blockquote className="quote" dir="auto">“{quote.data.quote_text}”</blockquote>
              <p className="small muted" dir="auto">
                — {quote.data.answers?.profiles?.nickname || quote.data.answers?.profiles?.username}, {fmtDate(quote.data.quote_date)}
              </p>
            </>
          ) : <p className="empty">HR hasn&apos;t picked one yet.</p>}
        </section>

        <section className="card a-streaks">
          <h2>🔥 Current streaks</h2>
          <ol className="board">
            {(streaks.data ?? []).filter((s) => s.streak > 0).slice(0, 8).map((s) => (
              <li key={s.member_id}>
                <Link className="name" href={`/members/${s.username}`} dir="auto">{s.nickname || s.username}</Link>
                <span className="pts">🔥 {s.streak}</span>
              </li>
            ))}
          </ol>
          {!(streaks.data ?? []).some((s) => s.streak > 0) && <p className="empty">Nobody&apos;s on fire yet.</p>}
        </section>

        <section className="card a-badges">
          <h2>🎖️ Latest badges</h2>
          {latestWeek && <p className="small muted">Week of {fmtDate(latestWeek)}</p>}
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }} className="stack">
            {latestBadges.map((a) => (
              <li key={a.badge_code + a.member_id}>
                <BadgeChip a={a as unknown as BadgeAward} />{" "}
                <Link href={`/members/${a.profiles?.username}`} dir="auto">{a.profiles?.nickname || a.profiles?.username}</Link>
              </li>
            ))}
          </ul>
          {!latestBadges.length && <p className="empty">Badges are handed out every Sunday.</p>}
        </section>
      </div>
      <p className="small muted" style={{ marginTop: "1rem" }}>All times are Cairo time · {fmtDateTime(new Date().toISOString())}</p>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p className="muted">Loading the scoreboard…</p>}>
      <Dashboard />
    </Suspense>
  );
}
