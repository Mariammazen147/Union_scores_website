// Creates (or resets) the bootstrap Admin account.
// Usage: ADMIN_PASSWORD='...' node --env-file=.env.local scripts/create-admin.mjs [username]
import { createClient } from "@supabase/supabase-js";

const username = (process.argv[2] ?? "admin").toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (!password) {
  console.error("Set ADMIN_PASSWORD in the environment (it is never stored in the repo).");
  process.exit(1);
}
// Must match lib/accounts.ts
const email = `${username}@users.union.invalid`;
const authPassword = `${password}::union`;

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});

const { data: existing } = await supabase.from("profiles").select("id").eq("username", username).maybeSingle();
if (existing) {
  const { error } = await supabase.auth.admin.updateUserById(existing.id, { password: authPassword });
  if (error) throw error;
  await supabase.from("profiles").update({ role: "admin", must_change_password: false }).eq("id", existing.id);
  console.log(`Updated ${username}: role admin, password reset.`);
} else {
  const { data, error } = await supabase.auth.admin.createUser({
    email, password: authPassword, email_confirm: true,
    user_metadata: { username },
  });
  if (error) throw error;
  const { error: roleErr } = await supabase.from("profiles")
    .update({ role: "admin", must_change_password: false }).eq("id", data.user.id);
  if (roleErr) throw roleErr;
  console.log(`Created admin account "${username}".`);
}
