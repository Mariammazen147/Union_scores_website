import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireMe } from "@/lib/me";
import { fmtDateTime } from "@/lib/time";
import { Countdown } from "@/components/Countdown";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { createChallenge, respondChallenge, submitChallengeEntry, voteChallenge } from "@/app/actions";

const statusLabel = {
  pending: "⏳ Waiting for a reply", declined: "🙅 Declined", expired: "💤 Expired",
  answering: "✍️ Answering", voting: "🗳️ Voting", closed: "🏁 Done",
} as const;

async function Challenges() {
  const me = await requireMe();
  const supabase = await createClient();
  const [{ data: members }, { data: list }, { data: entries }, { data: myVotes }] = await Promise.all([
    supabase.from("profiles").select("id, username, nickname").order("username"),
    supabase.from("challenges").select("*").order("created_at", { ascending: false }).limit(50),
    supabase.from("challenge_entries").select("*"),
    supabase.from("challenge_votes").select("challenge_id, pick_id").eq("voter_id", me.id),
  ]);
  const name = (id: string | null) => {
    const m = members?.find((x) => x.id === id);
    return m ? m.nickname || m.username : "?";
  };
  const uname = (id: string) => members?.find((x) => x.id === id)?.username;

  return (
    <div className="stack">
      <div className="card">
        <h2>⚔️ Challenge someone</h2>
        <p className="small muted">You both answer the prompt, everyone else votes, and the winner takes the stake from the loser. They get 24h to accept, then you both get 24h to answer and the team gets 24h to vote. No answer = forfeit; a draw moves no points.</p>
        <ActionForm action={createChallenge} resetOnOk>
          <div className="row">
            <div className="grow">
              <label htmlFor="opponent">Opponent</label>
              <select id="opponent" name="opponent" required defaultValue="">
                <option value="" disabled>Pick your victim…</option>
                {members?.filter((m) => m.id !== me.id).map((m) => <option key={m.id} value={m.id}>{m.nickname || m.username}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="stake">Stake (1–5 pts)</label>
              <input id="stake" name="stake" type="number" min={1} max={5} defaultValue={2} required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="prompt">Prompt</label>
            <input id="prompt" name="prompt" dir="auto" required minLength={3} maxLength={1000} placeholder="e.g. Describe Monday mornings in one sentence" />
          </div>
          <SubmitButton>Send challenge</SubmitButton>
        </ActionForm>
      </div>

      {list?.map((c) => {
        const players = [c.challenger_id, c.opponent_id];
        const isPlayer = players.includes(me.id);
        const myEntry = entries?.find((e) => e.challenge_id === c.id && e.member_id === me.id);
        const shown = entries?.filter((e) => e.challenge_id === c.id && (c.status === "voting" || c.status === "closed"));
        const myVote = myVotes?.find((v) => v.challenge_id === c.id)?.pick_id;
        return (
          <article key={c.id} className="card">
            <p className="small muted">
              #{c.id} · <span className="pill">{statusLabel[c.status]}</span> · stake <b>{c.stake}</b> pts · {fmtDateTime(c.created_at)}
            </p>
            <h3 dir="auto">
              <Link href={`/members/${uname(c.challenger_id)}`}>{name(c.challenger_id)}</Link> vs{" "}
              <Link href={`/members/${uname(c.opponent_id)}`}>{name(c.opponent_id)}</Link>
              {c.status === "closed" && (c.winner_id ? <> · 🏆 {name(c.winner_id)}</> : <> · 🤝 draw</>)}
            </h3>
            <p dir="auto" style={{ fontWeight: 600 }}>“{c.prompt}”</p>

            {c.status === "pending" && c.opponent_id === me.id && (
              <ActionForm action={respondChallenge} className="row">
                <input type="hidden" name="challenge_id" value={c.id} />
                <SubmitButton name="accept" value="yes">Accept 🔥</SubmitButton>
                <SubmitButton name="accept" value="no" className="btn-ghost">Decline</SubmitButton>
                <span className="small muted"><Countdown to={c.respond_by} label="to reply" /></span>
              </ActionForm>
            )}
            {c.status === "answering" && (
              <p className="small"><Countdown to={c.answer_deadline!} label="to answer" /></p>
            )}
            {c.status === "answering" && isPlayer && (
              <ActionForm action={submitChallengeEntry}>
                <input type="hidden" name="challenge_id" value={c.id} />
                <textarea name="body" dir="auto" defaultValue={myEntry?.body ?? ""} required placeholder="Your entry (hidden until both answer)" />
                <SubmitButton>{myEntry ? "Update entry" : "Submit entry"}</SubmitButton>
              </ActionForm>
            )}
            {!!shown?.length && (
              <div className="grid grid-2">
                {shown.map((e) => (
                  <div key={e.member_id} className={`answer ${c.winner_id === e.member_id ? "best" : ""}`}>
                    <div className="body">{e.body}</div>
                    <div className="meta">
                      {name(e.member_id)}
                      {c.status === "voting" && !isPlayer && (
                        <ActionForm action={voteChallenge}>
                          <input type="hidden" name="challenge_id" value={c.id} />
                          <input type="hidden" name="pick" value={e.member_id} />
                          <SubmitButton className={`btn-ghost ${myVote === e.member_id ? "on" : ""}`}>
                            {myVote === e.member_id ? "✓ Your vote" : "Vote"}
                          </SubmitButton>
                        </ActionForm>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {c.status === "voting" && <p className="small"><Countdown to={c.voting_deadline!} label="of voting left" /></p>}
          </article>
        );
      })}
      {!list?.length && <p className="empty">No challenges yet. Be the first to start drama 🍿</p>}
    </div>
  );
}

export default function Page() {
  return (<><h1>⚔️ 1v1 challenges</h1><Suspense fallback={<p className="muted">Loading…</p>}><Challenges /></Suspense></>);
}
