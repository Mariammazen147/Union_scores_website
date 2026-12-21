import { Suspense } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { changePassword } from "@/app/actions";
import { requireMe } from "@/lib/me";

async function Form() {
  const me = await requireMe({ allowPasswordChange: true });
  return (
    <div className="card" style={{ width: "min(420px, 100%)" }}>
      <h1>{me.must_change_password ? "Welcome! 👋 Pick your own password" : "Change password"}</h1>
      {me.must_change_password && (
        <p className="muted">Everyone starts with 123, so choose something only you know before you continue.</p>
      )}
      <ActionForm action={changePassword}>
        <div className="field">
          <label htmlFor="password">New password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" required minLength={3} />
        </div>
        <div className="field">
          <label htmlFor="confirm">Type it again</label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
        </div>
        <SubmitButton>Save password</SubmitButton>
      </ActionForm>
    </div>
  );
}

export default function Page() {
  return (
    <div className="center-screen">
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Form />
      </Suspense>
    </div>
  );
}
