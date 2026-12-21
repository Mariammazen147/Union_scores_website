import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireMe } from "@/lib/me";
import { fmtDateTime } from "@/lib/time";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { updateNickname } from "@/app/actions";

const sourceLabel = { manual: "✍️ HR/Admin", streak_bonus: "🏆 Best Answer streak", prediction: "🔮 Predictions", challenge: "⚔️ 1v1" } as const;

async function Me() {
  const me = await requireMe();
  const supabase = await createClient();
  const [{ data: log }, { data: score }] = await Promise.all([
    supabase.from("points_log").select("*, by:profiles!points_log_created_by_fkey(username, nickname)")
      .eq("member_id", me.id).order("created_at", { ascending: false }).limit(200),
    supabase.from("scores").select("total").eq("member_id", me.id).maybeSingle(),
  ]);
  return (
    <div className="stack">
      <div className="grid grid-2">
        <div className="card">
          <h2>Your account</h2>
          <p>Username: <b>{me.username}</b> · <Link href={`/members/${me.username}`}>View my profile</Link></p>
          <ActionForm action={updateNickname} className="row">
            <div className="grow">
              <label htmlFor="nickname">Nickname (shown instead of your username)</label>
              <input id="nickname" name="nickname" dir="auto" maxLength={40} defaultValue={me.nickname ?? ""} placeholder="e.g. أبو الأفكار" />
            </div>
            <SubmitButton>Save</SubmitButton>
          </ActionForm>
          <p style={{ marginTop: "1rem" }}><Link href="/change-password">Change password</Link></p>
        </div>
        <div className="card">
          <h2>Total</h2>
          <p style={{ fontSize: "2.4rem", fontWeight: 800, margin: 0 }}>{score?.total ?? 0} <span className="muted small">points</span></p>
        </div>
      </div>
      <div className="card">
        <h2>📜 Your points history</h2>
        <table>
          <thead><tr><th>When</th><th>Points</th><th>Reason</th><th>Source</th><th>By</th></tr></thead>
          <tbody>
            {log?.map((l) => (
              <tr key={l.id}>
                <td>{fmtDateTime(l.created_at)}</td>
                <td style={{ fontWeight: 800, color: l.amount > 0 ? "var(--good)" : "var(--bad)" }}>{l.amount > 0 ? `+${l.amount}` : l.amount}</td>
                <td dir="auto">{l.reason}</td>
                <td>{sourceLabel[l.source]}</td>
                <td dir="auto">{l.by ? l.by.nickname || l.by.username : "automatic"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!log?.length && <p className="empty">No points yet. Answer today&apos;s question!</p>}
      </div>
    </div>
  );
}

export default function Page() {
  return (<><h1>🙋 Me</h1><Suspense fallback={<p className="muted">Loading…</p>}><Me /></Suspense></>);
}
