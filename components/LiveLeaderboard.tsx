"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type BoardRow = { member_id: string; username: string; nickname: string | null; role: string; points: number; rank: number };

const medal = (rank: number) => (rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `#${rank}`);

/** Leaderboard that refreshes itself whenever any score changes (Supabase Realtime). */
export function LiveLeaderboard({ initial, from, to, meId, limit }: {
  initial: BoardRow[]; from: string | null; to: string | null; meId: string; limit?: number;
}) {
  const [rows, setRows] = useState(initial);
  const [live, setLive] = useState(false);
  // When the server sends fresh rows (navigation / refresh), adopt them.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setRows(initial);
  }

  useEffect(() => {
    const supabase = createClient();
    const reload = async () => {
      const { data } = await supabase.rpc("leaderboard", { p_from: from ?? undefined, p_to: to ?? undefined });
      if (data) setRows(data as BoardRow[]);
    };
    const channel = supabase
      .channel(`scores-${from}-${to}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "scores" }, reload)
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => { supabase.removeChannel(channel); };
  }, [from, to]);

  const shown = limit ? rows.slice(0, limit) : rows;
  return (
    <div>
      <p className="muted small">{live ? "🟢 live" : "⚪ connecting…"}</p>
      <ol className="board">
        {shown.map((r) => (
          <li key={r.member_id} className={r.member_id === meId ? "me" : ""}>
            <span className="rank">{medal(Number(r.rank))}</span>
            <Link href={`/members/${r.username}`} className="name" dir="auto">{r.nickname || r.username}</Link>
            {r.role !== "member" && <span className="tag">{r.role === "admin" ? "Admin" : "HR"}</span>}
            <span className="pts">{r.points}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
