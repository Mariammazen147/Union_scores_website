import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireMe } from "@/lib/me";
import { fmtDate } from "@/lib/time";
import { phaseOf, phaseLabel } from "@/lib/questions";

async function List() {
  await requireMe();
  const supabase = await createClient();
  const { data } = await supabase.from("questions").select("*").order("question_date", { ascending: false }).limit(60);
  return (
    <ul className="stack" style={{ listStyle: "none", padding: 0 }}>
      {data?.map((q) => (
        <li key={q.id} className="card">
          <Link href={`/questions/${q.id}`} style={{ textDecoration: "none" }}>
            <p className="small muted">{fmtDate(q.question_date)} · <span className="pill">{phaseLabel[phaseOf(q)]}</span></p>
            <p dir="auto" style={{ fontWeight: 700, margin: 0 }}>{q.prompt}</p>
          </Link>
        </li>
      ))}
      {!data?.length && <p className="empty">No questions yet.</p>}
    </ul>
  );
}

export default function Page() {
  return (
    <>
      <h1>❓ Daily questions</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}><List /></Suspense>
    </>
  );
}
