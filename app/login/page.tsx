import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { login } from "@/app/actions";

export default function LoginPage() {
  return (
    <div className="center-screen">
      <div className="card" style={{ width: "min(380px, 100%)" }}>
        <h1>🏆 Union Scores</h1>
        <p className="muted">Sign in with the username you got from the Admin. First time? Your password is <b>123</b>.</p>
        <ActionForm action={login}>
          <div className="field">
            <label htmlFor="username">Username</label>
            <input id="username" name="username" autoComplete="username" autoCapitalize="none" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required />
          </div>
          <SubmitButton>Let me in</SubmitButton>
        </ActionForm>
      </div>
    </div>
  );
}
