import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireMe } from "@/lib/me";
import { fmtDate } from "@/lib/time";

async function Hall({ kind }: { kind: "fame" | "shame" }) {
  await requireMe();
  const supabase = await createClient();
  const { data } = await supabase.rpc("hall_rankings", { p_hall: kind, p_limit: 25 });
  return (
    <ol className="stack" style={{ paddingInlineStart: "1.2rem" }}>
      {data?.map((a) => (
        <li key={a.answer_id}>
          <div className="answer">
            <p className="small muted" dir="auto">{fmtDate(a.question_date)} · {a.prompt}</p>
            <div className="body">{a.body}</div>
            <div className="meta">
              <Link href={`/members/${a.author_username}`} dir="auto">{a.author_name}</Link> · {a.votes} {kind === "fame" ? "🏛️" : "🙈"}
            </div>
          </div>
        </li>
      ))}
      {!data?.length && <p className="empty">Empty for now. Vote answers in from any closed question.</p>}
    </ol>
  );
}

export default function Page() {
  return (
    <>
      <h1>🏛️ Hall of Fame &amp; 🙈 Hall of Shame</h1>
      <p className="muted">Vote any answer into a hall from its question page once voting closes. No voting for your own answers.</p>
      <div className="grid grid-2">
        <section className="card"><h2>🏛️ Hall of Fame</h2><Suspense fallback="…"><Hall kind="fame" /></Suspense></section>
        <section className="card"><h2>🙈 Hall of Shame</h2><Suspense fallback="…"><Hall kind="shame" /></Suspense></section>
      </div>
    </>
  );
}
