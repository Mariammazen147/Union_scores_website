import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireMe, nameOf } from "@/lib/me";
import { fmtDate } from "@/lib/time";
import { BadgeChip, type BadgeAward } from "@/components/Badges";

async function Profile({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  await requireMe();
  const supabase = await createClient();
  const { data: p } = await supabase.from("profiles").select("*").eq("username", decodeURIComponent(username)).maybeSingle();
  if (!p) notFound();

  const [score, wins, winCount, featured, badges, streaks] = await Promise.all([
    supabase.from("scores").select("total").eq("member_id", p.id).maybeSingle(),
    supabase.rpc("best_answers", { p_member: p.id, p_limit: 20 }),
    supabase.rpc("best_answer_wins", { p_member: p.id }),
    supabase.rpc("featured_answers", { p_member: p.id }),
    supabase.from("badge_awards").select("badge_code, week_start, value, badges(name_ar, emoji, description)")
      .eq("member_id", p.id).order("week_start", { ascending: false }),
    supabase.rpc("current_streaks"),
  ]);
  const streak = streaks.data?.find((s) => s.member_id === p.id)?.streak ?? 0;

  return (
    <div className="stack">
      <div className="card">
        <h1 dir="auto">{nameOf(p)} {p.role !== "member" && <span className="tag">{p.role === "admin" ? "Admin" : "HR"}</span>}</h1>
        {p.nickname && <p className="muted small">@{p.username}</p>}
        <div className="row" style={{ gap: "1.5rem", fontSize: "1.1rem" }}>
          <span>🏆 <b>{score.data?.total ?? 0}</b> points</span>
          <span>🔥 <b>{streak}</b> streak</span>
          <span>⭐ <b>{winCount.data ?? 0}</b> Best Answers</span>
        </div>
      </div>

      <div className="card">
        <h2>🎖️ Badges</h2>
        <div className="row">{badges.data?.map((a) => <BadgeChip key={a.badge_code + a.week_start} a={a as unknown as BadgeAward} />)}</div>
        {!badges.data?.length && <p className="empty">No badges yet. Next Sunday, maybe? 👀</p>}
      </div>

      <div className="grid grid-2">
        <div className="card stack">
          <h2>⭐ Best Answer wins</h2>
          {wins.data?.map((w) => (
            <div key={w.answer_id} className="answer best">
              <p className="small muted" dir="auto">{fmtDate(w.question_date)} · {w.prompt}</p>
              <div className="body">{w.body}</div>
              <div className="meta">{w.votes} votes</div>
            </div>
          ))}
          {!wins.data?.length && <p className="empty">No wins yet.</p>}
        </div>
        <div className="card stack">
          <h2>📌 Featured by HR</h2>
          {featured.data?.map((f) => (
            <div key={f.answer_id} className="answer">
              <p className="small muted" dir="auto">{fmtDate(f.question_date)} · {f.prompt}</p>
              <div className="body">{f.body}</div>
            </div>
          ))}
          {!featured.data?.length && <p className="empty">Nothing featured yet.</p>}
        </div>
      </div>
    </div>
  );
}

export default function Page({ params }: PageProps<"/members/[username]">) {
  return <Suspense fallback={<p className="muted">Loading…</p>}><Profile params={params} /></Suspense>;
}
