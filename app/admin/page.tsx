import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireMe } from "@/lib/me";
import { cairoToday, addDays, cairoTime, fmtDate, fmtDateTime } from "@/lib/time";
import { phaseOf, phaseLabel } from "@/lib/questions";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import {
  saveQuestion, deleteQuestion, addPoints, saveInterviewQuestion, deleteInterviewQuestion, rateAttempt,
  saveSeason, deleteSeason, createMember, resetPassword, setRole,
} from "@/app/actions";

const TABS = [
  ["questions", "❓ Questions"], ["grading", "✅ Grading & ties"], ["points", "➕ Points"],
  ["interview", "🎤 Interview"], ["seasons", "🏁 Seasons"], ["members", "👥 Members"],
] as const;

async function Admin({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const me = await requireMe({ staff: true });
  const { tab = "questions" } = await searchParams;
  const supabase = await createClient();
  const { data: members } = await supabase.from("profiles").select("*").order("username");
  const memberOptions = members?.map((m) => <option key={m.id} value={m.id}>{m.nickname ? `${m.nickname} (@${m.username})` : m.username}</option>);

  return (
    <>
      <div className="tabs">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/admin?tab=${k}`} className={`btn-ghost ${tab === k ? "on" : ""}`}>{label}</Link>
        ))}
      </div>

      {tab === "questions" && <QuestionsTab />}
      {tab === "grading" && <GradingTab />}

      {tab === "points" && (
        <PointsTab memberOptions={memberOptions} />
      )}

      {tab === "interview" && <InterviewTab />}
      {tab === "seasons" && <SeasonsTab />}

      {tab === "members" && (
        <div className="stack">
          {me.role === "admin" && (
            <div className="card">
              <h2>Add a member</h2>
              <p className="small muted">They sign in with the username and password <b>123</b>, then have to pick their own password.</p>
              <ActionForm action={createMember} resetOnOk>
                <div className="row">
                  <div className="grow"><label>Username</label><input name="username" required pattern="[a-z0-9_.\-]{2,32}" placeholder="e.g. ahmed.s" /></div>
                  <div className="grow"><label>Nickname (optional)</label><input name="nickname" dir="auto" /></div>
                  <div><label>Role</label><select name="role" defaultValue="member"><option value="member">Member</option><option value="hr">HR</option><option value="admin">Admin</option></select></div>
                  <SubmitButton>Add</SubmitButton>
                </div>
              </ActionForm>
            </div>
          )}
          <div className="card">
            <h2>Members</h2>
            <table>
              <thead><tr><th>Username</th><th>Nickname</th><th>Role</th>{me.role === "admin" && <th>Password</th>}</tr></thead>
              <tbody>
                {members?.map((m) => (
                  <tr key={m.id}>
                    <td><Link href={`/members/${m.username}`}>{m.username}</Link></td>
                    <td dir="auto">{m.nickname}</td>
                    <td>
                      {me.role === "admin" && m.id !== me.id ? (
                        <ActionForm action={setRole} className="row">
                          <input type="hidden" name="member_id" value={m.id} />
                          <select name="role" defaultValue={m.role} style={{ width: "auto" }}>
                            <option value="member">Member</option><option value="hr">HR</option><option value="admin">Admin</option>
                          </select>
                          <SubmitButton className="btn-ghost">Save</SubmitButton>
                        </ActionForm>
                      ) : m.role}
                    </td>
                    {me.role === "admin" && (
                      <td>
                        {m.must_change_password && <span className="pill">still on 123</span>}{" "}
                        {m.id !== me.id && (
                          <ActionForm action={resetPassword} confirm={`Reset ${m.username}'s password to 123?`}>
                            <input type="hidden" name="member_id" value={m.id} />
                            <SubmitButton className="btn-link">Reset to 123</SubmitButton>
                          </ActionForm>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

async function QuestionsTab() {
  const supabase = await createClient();
  const { data: qs } = await supabase.from("questions").select("*").order("question_date", { ascending: false }).limit(40);
  const nextFree = (() => {
    let d = cairoToday();
    while (qs?.some((q) => q.question_date === d)) d = addDays(d, 1);
    return d;
  })();
  return (
    <div className="stack">
      <div className="card">
        <h2>Schedule a daily question</h2>
        <p className="small muted">One per day. Members see it from 00:00 Cairo time on its date. Voting on it closes when the next question&apos;s answering closes (or 24h later if there&apos;s no next question yet).</p>
        <ActionForm action={saveQuestion} resetOnOk>
          <div className="row">
            <div><label>Date</label><input type="date" name="question_date" defaultValue={nextFree} required /></div>
            <div><label>Answers close (Cairo)</label><input type="time" name="deadline_time" defaultValue="18:00" required /></div>
          </div>
          <div className="field"><label>Question</label><textarea name="prompt" dir="auto" required minLength={3} /></div>
          <SubmitButton>Add question</SubmitButton>
        </ActionForm>
      </div>
      {qs?.map((q) => {
        const phase = phaseOf(q);
        return (
          <div key={q.id} className="card">
            <p className="small muted">
              {fmtDate(q.question_date)} · <span className="pill">{phaseLabel[phase]}</span> · voting closes {fmtDateTime(q.voting_deadline)} ·{" "}
              <Link href={`/questions/${q.id}`}>open</Link>
            </p>
            {q.finalized_at ? <p dir="auto">{q.prompt}</p> : (
              <>
                <ActionForm action={saveQuestion}>
                  <input type="hidden" name="id" value={q.id} />
                  <div className="row">
                    <div><label>Date</label><input type="date" name="question_date" defaultValue={q.question_date} required /></div>
                    <div><label>Answers close</label><input type="time" name="deadline_time" defaultValue={cairoTime(q.answer_deadline)} required /></div>
                  </div>
                  <div className="field"><textarea name="prompt" dir="auto" defaultValue={q.prompt} required /></div>
                  <SubmitButton className="btn-ghost">Save changes</SubmitButton>
                </ActionForm>
                <ActionForm action={deleteQuestion} confirm="Delete this question and all its answers?">
                  <input type="hidden" name="id" value={q.id} />
                  <SubmitButton className="btn-link btn-danger">Delete</SubmitButton>
                </ActionForm>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

async function GradingTab() {
  const supabase = await createClient();
  const now = new Date().toISOString();
  const [{ data: ties }, { data: qs }] = await Promise.all([
    supabase.from("questions").select("*").eq("needs_tiebreak", true),
    supabase.from("questions").select("*, answers!answers_question_id_fkey(id, graded_points)").lt("answer_deadline", now)
      .order("question_date", { ascending: false }).limit(20),
  ]);
  return (
    <div className="stack">
      {!!ties?.length && (
        <div className="card" style={{ borderColor: "var(--gold)" }}>
          <h2>⚖️ Ties waiting for you</h2>
          <p className="small">Later questions can&apos;t be finalized until these are decided.</p>
          {ties.map((q) => <p key={q.id}><Link href={`/questions/${q.id}`}>{fmtDate(q.question_date)}: {q.prompt}</Link></p>)}
        </div>
      )}
      <div className="card">
        <h2>Grade answers</h2>
        <p className="small muted">Open a question to grade answers, feature them, or pick the Quote of the Day. Grading awards points and is separate from team voting. You can&apos;t grade your own answer.</p>
        <table>
          <thead><tr><th>Date</th><th>Question</th><th>Answers</th><th>Ungraded</th></tr></thead>
          <tbody>
            {qs?.map((q) => (
              <tr key={q.id}>
                <td>{fmtDate(q.question_date)}</td>
                <td dir="auto"><Link href={`/questions/${q.id}`}>{q.prompt.slice(0, 80)}</Link></td>
                <td>{q.answers.length}</td>
                <td>{q.answers.filter((a) => a.graded_points === null).length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function PointsTab({ memberOptions }: { memberOptions: React.ReactNode }) {
  const supabase = await createClient();
  const { data: log } = await supabase.from("points_log")
    .select("*, member:profiles!points_log_member_id_fkey(username, nickname), by:profiles!points_log_created_by_fkey(username, nickname)")
    .order("created_at", { ascending: false }).limit(100);
  return (
    <div className="stack">
      <div className="card">
        <h2>Add or deduct points</h2>
        <p className="small muted">Use a negative number to deduct. A reason is required and the member will see it. You can&apos;t change your own points.</p>
        <ActionForm action={addPoints} resetOnOk>
          <div className="row">
            <div className="grow"><label>Member</label><select name="member_id" required defaultValue=""><option value="" disabled>Choose…</option>{memberOptions}</select></div>
            <div><label>Points</label><input type="number" name="amount" required defaultValue={1} /></div>
            <div className="grow"><label>Reason</label><input name="reason" dir="auto" required /></div>
            <SubmitButton>Apply</SubmitButton>
          </div>
        </ActionForm>
      </div>
      <div className="card">
        <h2>Points log (everyone)</h2>
        <table>
          <thead><tr><th>When</th><th>Member</th><th>Points</th><th>Reason</th><th>Source</th><th>By</th></tr></thead>
          <tbody>
            {log?.map((l) => (
              <tr key={l.id}>
                <td>{fmtDateTime(l.created_at)}</td>
                <td dir="auto">{l.member?.nickname || l.member?.username}</td>
                <td style={{ fontWeight: 800 }}>{l.amount > 0 ? `+${l.amount}` : l.amount}</td>
                <td dir="auto">{l.reason}</td>
                <td>{l.source.replace("_", " ")}</td>
                <td dir="auto">{l.by ? l.by.nickname || l.by.username : "automatic"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function InterviewTab() {
  const supabase = await createClient();
  const [{ data: qs }, { data: attempts }] = await Promise.all([
    supabase.from("interview_questions").select("*").order("created_at", { ascending: false }),
    supabase.from("interview_attempts")
      .select("*, interview_questions(prompt), profiles!interview_attempts_member_id_fkey(username, nickname)")
      .order("rated_at", { ascending: true, nullsFirst: true }).order("created_at", { ascending: false }).limit(50),
  ]);
  return (
    <div className="stack">
      <div className="card">
        <h2>Add an interview question</h2>
        <ActionForm action={saveInterviewQuestion} resetOnOk>
          <div className="row">
            <div className="grow"><label>Category</label><input name="category" dir="auto" required placeholder="e.g. Behavioral" /></div>
            <div><label>Difficulty</label><select name="difficulty" defaultValue="medium"><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></div>
          </div>
          <div className="field"><label>Question</label><textarea name="prompt" dir="auto" required /></div>
          <SubmitButton>Add</SubmitButton>
        </ActionForm>
      </div>
      <div className="card">
        <h2>Mock interview attempts</h2>
        <p className="small muted">Feedback is visible only to that member and staff.</p>
        <div className="stack">
          {attempts?.map((a) => (
            <div key={a.id} className="answer">
              <p className="small muted" dir="auto">
                <b>{a.profiles?.nickname || a.profiles?.username}</b> · {fmtDateTime(a.created_at)} · {a.interview_questions?.prompt}
              </p>
              <div className="body">{a.answer}</div>
              <ActionForm action={rateAttempt}>
                <input type="hidden" name="attempt_id" value={a.id} />
                <div className="row">
                  <div><label>Rating</label>
                    <select name="rating" defaultValue={a.rating ?? 3} style={{ width: "auto" }}>
                      {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}
                    </select>
                  </div>
                  <div className="grow"><label>Feedback</label><input name="feedback" dir="auto" defaultValue={a.feedback ?? ""} /></div>
                  <SubmitButton>{a.rating ? "Update" : "Rate"}</SubmitButton>
                </div>
              </ActionForm>
            </div>
          ))}
          {!attempts?.length && <p className="empty">No attempts yet.</p>}
        </div>
      </div>
      <div className="card">
        <h2>Questions</h2>
        <table>
          <tbody>
            {qs?.map((q) => (
              <tr key={q.id}>
                <td dir="auto">{q.category}</td><td>{q.difficulty}</td><td dir="auto">{q.prompt}</td>
                <td>
                  <ActionForm action={deleteInterviewQuestion} confirm="Delete this question and its attempts?">
                    <input type="hidden" name="id" value={q.id} />
                    <SubmitButton className="btn-link btn-danger">Delete</SubmitButton>
                  </ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function SeasonsTab() {
  const supabase = await createClient();
  const { data: seasons } = await supabase.from("seasons").select("*").order("starts_on", { ascending: false });
  return (
    <div className="stack">
      <div className="card">
        <h2>Create a season</h2>
        <p className="small muted">Weekly (from Sunday) and monthly boards are automatic. Seasons are extra named boards, e.g. &quot;Ramadan Cup&quot;. The ملك الكلام badge counts wins in the current season (or the current month if there&apos;s none).</p>
        <ActionForm action={saveSeason} resetOnOk>
          <div className="row">
            <div className="grow"><label>Name</label><input name="name" dir="auto" required /></div>
            <div><label>Starts</label><input type="date" name="starts_on" required /></div>
            <div><label>Ends</label><input type="date" name="ends_on" required /></div>
            <SubmitButton>Create</SubmitButton>
          </div>
        </ActionForm>
      </div>
      <div className="card">
        <table>
          <tbody>
            {seasons?.map((s) => (
              <tr key={s.id}>
                <td dir="auto"><Link href={`/leaderboard?board=season-${s.id}`}>{s.name}</Link></td>
                <td>{fmtDate(s.starts_on)} – {fmtDate(s.ends_on)}</td>
                <td>
                  <ActionForm action={deleteSeason} confirm="Delete this season? (points are not affected)">
                    <input type="hidden" name="id" value={s.id} />
                    <SubmitButton className="btn-link btn-danger">Delete</SubmitButton>
                  </ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!seasons?.length && <p className="empty">No custom seasons.</p>}
      </div>
    </div>
  );
}

export default function Page({ searchParams }: PageProps<"/admin">) {
  return (
    <>
      <h1>🛠️ Admin / HR</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Admin searchParams={searchParams as Promise<{ tab?: string }>} />
      </Suspense>
    </>
  );
}
