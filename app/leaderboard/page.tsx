import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireMe } from "@/lib/me";
import { cairoToday, weekStart, addDays, monthStart, monthEnd, fmtDate } from "@/lib/time";
import { LiveLeaderboard, type BoardRow } from "@/components/LiveLeaderboard";

async function Board({ searchParams }: { searchParams: Promise<{ board?: string }> }) {
  const me = await requireMe();
  const { board = "week" } = await searchParams;
  const supabase = await createClient();
  const today = cairoToday();
  const { data: seasons } = await supabase.from("seasons").select("*").order("starts_on", { ascending: false });

  let from: string | null = null, to: string | null = null, title = "All-time";
  if (board === "week") { from = weekStart(today); to = addDays(from, 6); title = `This week (from ${fmtDate(from)})`; }
  else if (board === "month") { from = monthStart(today); to = monthEnd(today); title = "This month"; }
  else if (board.startsWith("season-")) {
    const s = seasons?.find((x) => `season-${x.id}` === board);
    if (s) { from = s.starts_on; to = s.ends_on; title = `${s.name} (${fmtDate(s.starts_on)} – ${fmtDate(s.ends_on)})`; }
  }
  const { data } = await supabase.rpc("leaderboard", { p_from: from ?? undefined, p_to: to ?? undefined });

  const tab = (key: string, label: string) => (
    <Link key={key} href={`/leaderboard?board=${key}`} className={`btn-ghost ${board === key ? "on" : ""}`}>{label}</Link>
  );
  return (
    <>
      <div className="tabs">
        {tab("week", "Week")}{tab("month", "Month")}{tab("all", "All-time")}
        {seasons?.map((s) => tab(`season-${s.id}`, `🏁 ${s.name}`))}
      </div>
      <div className="card">
        <h2>{title}</h2>
        <LiveLeaderboard initial={(data ?? []) as BoardRow[]} from={from} to={to} meId={me.id} />
      </div>
    </>
  );
}

export default function Page({ searchParams }: PageProps<"/leaderboard">) {
  return (
    <>
      <h1>🏆 Leaderboard</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Board searchParams={searchParams as Promise<{ board?: string }>} />
      </Suspense>
    </>
  );
}
