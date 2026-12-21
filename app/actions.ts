"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMe } from "@/lib/me";
import { DEFAULT_PASSWORD, USERNAME_RE, normalizeUsername, toAuthPassword, usernameToEmail } from "@/lib/accounts";
import { cairoToISO } from "@/lib/time";

export type ActionState = { error?: string; ok?: string } | null;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => Number(fd.get(k));

type RpcResult = { error: { message: string } | null };
async function done(p: PromiseLike<RpcResult>, ok = "Done ✅"): Promise<ActionState> {
  const { error } = await p;
  if (error) return { error: error.message };
  refresh();
  return { ok };
}

// ---------------------------------------------------------------- account
export async function login(_: ActionState, fd: FormData): Promise<ActionState> {
  const username = normalizeUsername(str(fd, "username"));
  const password = String(fd.get("password") ?? "");
  if (!username || !password) return { error: "Enter your username and password" };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(username),
    password: toAuthPassword(password),
  });
  if (error) return { error: "Wrong username or password 🙈" };
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function changePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const pw = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (pw.length < 3) return { error: "Use at least 3 characters" };
  if (pw === DEFAULT_PASSWORD) return { error: `Pick something other than ${DEFAULT_PASSWORD} 😅` };
  if (pw !== confirm) return { error: "The two passwords don't match" };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: toAuthPassword(pw) });
  if (error) return { error: error.message };
  await supabase.rpc("mark_password_changed");
  redirect("/");
}

export async function updateNickname(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getMe();
  if (!me) return { error: "Not signed in" };
  const nickname = str(fd, "nickname") || null;
  const supabase = await createClient();
  return done(supabase.from("profiles").update({ nickname }).eq("id", me.id), "Nickname saved");
}

// ---------------------------------------------------------------- daily question
export async function submitAnswer(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getMe();
  if (!me) return { error: "Not signed in" };
  const question_id = num(fd, "question_id");
  const body = str(fd, "body");
  if (!body) return { error: "Write something first ✍️" };
  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("answers")
    .update({ body, updated_at: new Date().toISOString() })
    .eq("question_id", question_id)
    .eq("member_id", me.id)
    .select("id");
  if (error) return { error: error.message };
  if (updated.length) {
    refresh();
    return { ok: "Answer updated" };
  }
  const { error: insErr } = await supabase.from("answers").insert({ question_id, member_id: me.id, body });
  if (insErr) return { error: insErr.code === "42501" ? "Answering is closed for this question" : insErr.message };
  refresh();
  return { ok: "Answer submitted 🎉" };
}

export async function vote(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(supabase.rpc("cast_vote", { p_answer: num(fd, "answer_id") }), "Vote counted 🗳️");
}

export async function predict(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(
    supabase.rpc("make_prediction", { p_question: num(fd, "question_id"), p_member: str(fd, "member_id") }),
    "Prediction locked in 🔮",
  );
}

export async function hallVote(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  const hall = str(fd, "hall");
  return done(
    supabase.rpc("hall_vote", {
      p_answer: num(fd, "answer_id"),
      p_hall: (hall === "none" ? null : hall) as "fame" | "shame",
    }),
    hall === "none" ? "Removed" : hall === "fame" ? "Into the Hall of Fame 🏛️" : "Into the Hall of Shame 🙈",
  );
}

// ---------------------------------------------------------------- challenges
export async function createChallenge(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(
    supabase.rpc("create_challenge", { p_opponent: str(fd, "opponent"), p_prompt: str(fd, "prompt"), p_stake: num(fd, "stake") }),
    "Challenge sent ⚔️",
  );
}

export async function respondChallenge(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  const accept = str(fd, "accept") === "yes";
  return done(
    supabase.rpc("respond_challenge", { p_challenge: num(fd, "challenge_id"), p_accept: accept }),
    accept ? "Challenge accepted 🔥" : "Declined",
  );
}

export async function submitChallengeEntry(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(
    supabase.rpc("submit_challenge_entry", { p_challenge: num(fd, "challenge_id"), p_body: str(fd, "body") }),
    "Entry saved",
  );
}

export async function voteChallenge(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(supabase.rpc("vote_challenge", { p_challenge: num(fd, "challenge_id"), p_pick: str(fd, "pick") }), "Vote counted");
}

// ---------------------------------------------------------------- interview practice
export async function submitAttempt(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getMe();
  if (!me) return { error: "Not signed in" };
  const supabase = await createClient();
  return done(
    supabase.from("interview_attempts").insert({ question_id: num(fd, "question_id"), member_id: me.id, answer: str(fd, "answer") }),
    "Submitted. HR will rate it soon",
  );
}

// ---------------------------------------------------------------- staff
export async function saveQuestion(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = num(fd, "id");
  const question_date = str(fd, "question_date");
  const prompt = str(fd, "prompt");
  const time = str(fd, "deadline_time") || "18:00";
  if (!question_date || !prompt) return { error: "Date and question are required" };
  const answer_deadline = cairoToISO(question_date, time);
  const supabase = await createClient();
  const row = { question_date, prompt, answer_deadline };
  // voting_deadline is recomputed by a DB trigger (closes when the next question's answering closes)
  const voting_deadline = new Date(Date.parse(answer_deadline) + 24 * 3600e3).toISOString();
  return done(
    id ? supabase.from("questions").update(row).eq("id", id) : supabase.from("questions").insert({ ...row, voting_deadline }),
    "Question saved",
  );
}

export async function deleteQuestion(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(supabase.from("questions").delete().eq("id", num(fd, "id")), "Deleted");
}

export async function gradeAnswer(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(
    supabase.rpc("grade_answer", { p_answer: num(fd, "answer_id"), p_points: num(fd, "points"), p_note: str(fd, "note") }),
    "Graded",
  );
}

export async function featureAnswer(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  const featured = str(fd, "featured") === "yes";
  return done(supabase.rpc("feature_answer", { p_answer: num(fd, "answer_id"), p_featured: featured }), featured ? "Featured ⭐" : "Unfeatured");
}

export async function pickQuote(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(
    supabase.rpc("pick_quote", { p_answer: num(fd, "answer_id"), p_text: str(fd, "quote"), p_date: str(fd, "date") || undefined }),
    "Quote of the Day set 💬",
  );
}

export async function breakTie(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(supabase.rpc("break_tie", { p_question: num(fd, "question_id"), p_answer: num(fd, "answer_id") }), "Tie broken 🏆");
}

export async function addPoints(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(
    supabase.rpc("add_points", { p_member: str(fd, "member_id"), p_amount: num(fd, "amount"), p_reason: str(fd, "reason") }),
    "Points updated",
  );
}

export async function saveInterviewQuestion(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(
    supabase.from("interview_questions").insert({
      prompt: str(fd, "prompt"),
      category: str(fd, "category"),
      difficulty: str(fd, "difficulty") as "easy" | "medium" | "hard",
    }),
    "Interview question added",
  );
}

export async function deleteInterviewQuestion(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(supabase.from("interview_questions").delete().eq("id", num(fd, "id")), "Deleted");
}

export async function rateAttempt(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(
    supabase.rpc("rate_interview", { p_attempt: num(fd, "attempt_id"), p_rating: num(fd, "rating"), p_feedback: str(fd, "feedback") }),
    "Feedback saved",
  );
}

export async function saveSeason(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(
    supabase.from("seasons").insert({ name: str(fd, "name"), starts_on: str(fd, "starts_on"), ends_on: str(fd, "ends_on") }),
    "Season created",
  );
}

export async function deleteSeason(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(supabase.from("seasons").delete().eq("id", num(fd, "id")), "Deleted");
}

// ---------------------------------------------------------------- admin: accounts
async function requireAdmin() {
  const me = await getMe();
  return me?.role === "admin" ? me : null;
}

export async function createMember(_: ActionState, fd: FormData): Promise<ActionState> {
  if (!(await requireAdmin())) return { error: "Only Admin can add members" };
  const username = normalizeUsername(str(fd, "username"));
  if (!USERNAME_RE.test(username)) return { error: "Username: 2–32 characters, lowercase letters, numbers, . _ -" };
  const role = (str(fd, "role") || "member") as "admin" | "hr" | "member";
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: usernameToEmail(username),
    password: toAuthPassword(DEFAULT_PASSWORD),
    email_confirm: true,
    user_metadata: { username, nickname: str(fd, "nickname") },
  });
  if (error) return { error: error.message.includes("already") ? "That username is taken" : error.message };
  if (role !== "member") {
    const { error: roleErr } = await admin.from("profiles").update({ role }).eq("id", data.user.id);
    if (roleErr) return { error: roleErr.message };
  }
  refresh();
  return { ok: `Added ${username}. Their password is ${DEFAULT_PASSWORD} until they change it.` };
}

export async function resetPassword(_: ActionState, fd: FormData): Promise<ActionState> {
  if (!(await requireAdmin())) return { error: "Only Admin can reset passwords" };
  const id = str(fd, "member_id");
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(id, { password: toAuthPassword(DEFAULT_PASSWORD) });
  if (error) return { error: error.message };
  await admin.from("profiles").update({ must_change_password: true }).eq("id", id);
  refresh();
  return { ok: `Password reset to ${DEFAULT_PASSWORD}` };
}

export async function setRole(_: ActionState, fd: FormData) {
  const supabase = await createClient();
  return done(
    supabase.rpc("set_role", { p_member: str(fd, "member_id"), p_role: str(fd, "role") as "admin" | "hr" | "member" }),
    "Role updated",
  );
}
