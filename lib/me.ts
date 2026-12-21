import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export const getMe = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", data.user.id).single();
  return profile;
});

export async function requireMe(opts: { staff?: boolean; admin?: boolean; allowPasswordChange?: boolean } = {}) {
  const me = await getMe();
  if (!me) redirect("/login");
  if (me.must_change_password && !opts.allowPasswordChange) redirect("/change-password");
  if (opts.admin && me.role !== "admin") redirect("/");
  if (opts.staff && me.role === "member") redirect("/");
  return me;
}

export const isStaff = (p: Pick<Profile, "role">) => p.role === "admin" || p.role === "hr";
export const nameOf = (p: { username: string | null; nickname: string | null }) => p.nickname || p.username || "?";
