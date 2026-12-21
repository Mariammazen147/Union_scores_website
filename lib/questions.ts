import type { Database } from "@/lib/database.types";

export type Question = Database["public"]["Tables"]["questions"]["Row"];
export type Phase = "answering" | "voting" | "tiebreak" | "finalizing" | "closed";

export function phaseOf(q: Question, now = Date.now()): Phase {
  if (now < Date.parse(q.answer_deadline)) return "answering";
  if (q.finalized_at) return "closed";
  if (q.needs_tiebreak) return "tiebreak";
  if (now < Date.parse(q.voting_deadline)) return "voting";
  return "finalizing";
}

export const phaseLabel: Record<Phase, string> = {
  answering: "✍️ Answering open",
  voting: "🗳️ Voting open (anonymous)",
  tiebreak: "⚖️ Tie, HR is deciding",
  finalizing: "⏳ Counting votes…",
  closed: "✅ Closed",
};
