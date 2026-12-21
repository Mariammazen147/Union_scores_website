import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireMe } from "@/lib/me";
import { fmtDateTime } from "@/lib/time";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { submitAttempt } from "@/app/actions";

const diff = { easy: "🟢 Easy", medium: "🟡 Medium", hard: "🔴 Hard" } as const;

async function Interview({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const me = await requireMe();
  const { category } = await searchParams;
  const supabase = await createClient();
  const [{ data: qs }, { data: attempts }] = await Promise.all([
    supabase.from("interview_questions").select("*").order("category").order("difficulty"),
    supabase.from("interview_attempts").select("*").eq("member_id", me.id).order("created_at", { ascending: false }),
  ]);
  const categories = [...new Set(qs?.map((q) => q.category))];
  const shown = qs?.filter((q) => !category || q.category === category);

  return (
    <div className="stack">
      <div className="tabs">
        <a href="/interview" className={`btn-ghost ${!category ? "on" : ""}`}>All</a>
        {categories.map((c) => (
          <a key={c} href={`/interview?category=${encodeURIComponent(c)}`} className={`btn-ghost ${category === c ? "on" : ""}`} dir="auto">{c}</a>
        ))}
      </div>
      {shown?.map((q) => {
        const mine = attempts?.filter((a) => a.question_id === q.id) ?? [];
        return (
          <article key={q.id} className="card">
            <p className="small muted"><span className="pill" dir="auto">{q.category}</span> {diff[q.difficulty]}</p>
            <h3 dir="auto">{q.prompt}</h3>
            <details>
              <summary className="small">Practice this question</summary>
              <ActionForm action={submitAttempt} resetOnOk>
                <input type="hidden" name="question_id" value={q.id} />
                <textarea name="answer" dir="auto" required placeholder="Answer like it's the real interview. Only you and HR will see this." />
                <SubmitButton>Submit for feedback</SubmitButton>
              </ActionForm>
            </details>
            {mine.map((a) => (
              <div key={a.id} className="answer" style={{ marginTop: ".6rem" }}>
                <p className="small muted">Your attempt · {fmtDateTime(a.created_at)}</p>
                <div className="body">{a.answer}</div>
                <div className="meta">
                  {a.rating
                    ? <><span className="stars">{"★".repeat(a.rating)}{"☆".repeat(5 - a.rating)}</span><span dir="auto">{a.feedback}</span></>
                    : <span>⏳ Waiting for HR feedback</span>}
                </div>
              </div>
            ))}
          </article>
        );
      })}
      {!shown?.length && <p className="empty">HR hasn&apos;t added interview questions yet.</p>}
    </div>
  );
}

export default function Page({ searchParams }: PageProps<"/interview">) {
  return (
    <>
      <h1>🎤 Interview prep</h1>
      <p className="muted">Practice answers are private: only you and HR/Admin can see them and their feedback.</p>
      <Suspense fallback={<p className="muted">Loading…</p>}><Interview searchParams={searchParams as Promise<{ category?: string }>} /></Suspense>
    </>
  );
}
