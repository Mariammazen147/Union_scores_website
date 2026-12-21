import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireMe, isStaff } from "@/lib/me";
import { fmtDate, fmtDateTime, cairoToday } from "@/lib/time";
import { phaseOf, phaseLabel } from "@/lib/questions";
import { Countdown } from "@/components/Countdown";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { submitAnswer, vote, hallVote, gradeAnswer, featureAnswer, pickQuote, breakTie } from "@/app/actions";

async function QuestionView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe();
  const staff = isStaff(me);
  const supabase = await createClient();
  const { data: q } = await supabase.from("questions").select("*").eq("id", Number(id)).maybeSingle();
  if (!q) notFound();

  const [{ data: answers }, { data: myVote }] = await Promise.all([
    supabase.rpc("question_answers", { p_question: q.id }),
    supabase.from("votes").select("answer_id").eq("question_id", q.id).eq("voter_id", me.id).maybeSingle(),
  ]);
  const phase = phaseOf(q);
  const mine = answers?.find((a) => a.is_mine);
  const topVotes = Math.max(0, ...(answers ?? []).map((a) => Number(a.votes ?? 0)));

  return (
    <div className="stack">
      <div className="card">
        <p className="small muted">{fmtDate(q.question_date)} · <span className="pill">{phaseLabel[phase]}</span></p>
        <h1 dir="auto">{q.prompt}</h1>
        <p className="small muted">
          Answers close {fmtDateTime(q.answer_deadline)} · Voting closes {fmtDateTime(q.voting_deadline)} (Cairo)
        </p>
        {phase === "answering" && <p><Countdown to={q.answer_deadline} label="to answer" /></p>}
        {phase === "voting" && <p><Countdown to={q.voting_deadline} label="of voting left" /></p>}
      </div>

      {phase === "answering" && (
        <div className="card">
          <h2>Your answer</h2>
          <ActionForm action={submitAnswer}>
            <input type="hidden" name="question_id" value={q.id} />
            <textarea name="body" dir="auto" defaultValue={mine?.body ?? ""} required placeholder="Answers stay anonymous until voting closes…" />
            <SubmitButton>{mine ? "Update answer" : "Submit answer"}</SubmitButton>
          </ActionForm>
          <p className="small muted">Everyone&apos;s answers show up here once answering closes.</p>
        </div>
      )}

      {phase === "tiebreak" && staff && (
        <div className="card" style={{ borderColor: "var(--gold)" }}>
          <h2>⚖️ Break the tie</h2>
          <p className="small">These answers tied with {topVotes} votes. Pick the Best Answer. Later questions wait until you do.</p>
          {answers?.filter((a) => Number(a.votes) === topVotes).map((a) => (
            <ActionForm key={a.id} action={breakTie} className="row">
              <input type="hidden" name="question_id" value={q.id} />
              <input type="hidden" name="answer_id" value={a.id} />
              <span className="grow" dir="auto">{a.author_name}: {a.body.slice(0, 80)}…</span>
              <SubmitButton className="btn-ghost">Pick this one</SubmitButton>
            </ActionForm>
          ))}
        </div>
      )}

      {phase !== "answering" && (
        <section className="stack">
          <h2>
            {answers?.length ?? 0} answers
            {phase === "voting" && <span className="small muted"> · names hidden until voting closes · no self-votes</span>}
          </h2>
          {answers?.map((a) => (
            <article key={a.id} className={`answer ${a.is_best ? "best" : ""}`}>
              {a.is_best && <p className="small" style={{ margin: "0 0 .4rem", fontWeight: 800 }}>⭐ Best Answer of the Day</p>}
              <div className="body">{a.body}</div>
              <div className="meta">
                {a.author_name
                  ? <Link href={`/members/${a.author_username}`} dir="auto">{a.is_mine ? "You" : a.author_name}</Link>
                  : <span>🕵️ Anonymous</span>}
                {a.votes !== null && <span>· {a.votes} votes</span>}
                {a.featured && <span className="tag">Featured by HR</span>}
                {a.graded_points !== null && <span className="tag">Graded: {a.graded_points} pts</span>}
              </div>

              {phase === "voting" && !a.is_mine && (
                <ActionForm action={vote}>
                  <input type="hidden" name="answer_id" value={a.id} />
                  <SubmitButton className={`btn-ghost ${myVote?.answer_id === a.id ? "on" : ""}`}>
                    {myVote?.answer_id === a.id ? "✓ Your vote" : "Vote best answer"}
                  </SubmitButton>
                </ActionForm>
              )}

              {phase === "closed" && !a.is_mine && (
                <ActionForm action={hallVote} className="row">
                  <input type="hidden" name="answer_id" value={a.id} />
                  <SubmitButton name="hall" value={a.my_hall === "fame" ? "none" : "fame"} className={`btn-ghost ${a.my_hall === "fame" ? "on" : ""}`}>🏛️ Hall of Fame</SubmitButton>
                  <SubmitButton name="hall" value={a.my_hall === "shame" ? "none" : "shame"} className={`btn-ghost ${a.my_hall === "shame" ? "on" : ""}`}>🙈 Hall of Shame</SubmitButton>
                </ActionForm>
              )}

              {staff && !a.is_mine && (
                <details style={{ marginTop: ".6rem" }}>
                  <summary className="small">Staff tools</summary>
                  <ActionForm action={gradeAnswer} className="row">
                    <input type="hidden" name="answer_id" value={a.id} />
                    <div><label>Points</label><input type="number" name="points" min={0} max={100} defaultValue={a.graded_points ?? 1} required /></div>
                    <div className="grow"><label>Note (optional)</label><input name="note" /></div>
                    <SubmitButton>Grade</SubmitButton>
                  </ActionForm>
                  <ActionForm action={featureAnswer}>
                    <input type="hidden" name="answer_id" value={a.id} />
                    <SubmitButton className="btn-ghost" name="featured" value={a.featured ? "no" : "yes"}>
                      {a.featured ? "Unfeature" : "⭐ Feature on profile"}
                    </SubmitButton>
                  </ActionForm>
                  {phase === "closed" && (
                    <ActionForm action={pickQuote} className="row">
                      <input type="hidden" name="answer_id" value={a.id} />
                      <div className="grow"><label>Quote of the Day (paste a line from the answer)</label><input name="quote" dir="auto" required /></div>
                      <div><label>For date</label><input type="date" name="date" defaultValue={cairoToday()} /></div>
                      <SubmitButton>Set quote</SubmitButton>
                    </ActionForm>
                  )}
                </details>
              )}
            </article>
          ))}
          {!answers?.length && <p className="empty">Nobody answered this one 🦗</p>}
        </section>
      )}
    </div>
  );
}

export default function Page({ params }: PageProps<"/questions/[id]">) {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <QuestionView params={params} />
    </Suspense>
  );
}
