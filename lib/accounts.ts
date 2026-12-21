// People sign in with a username, not an email. Supabase Auth needs an email,
// so each username maps to a placeholder address that never receives mail.
export const EMAIL_DOMAIN = "users.union.invalid";
export const DEFAULT_PASSWORD = "123";

export function usernameToEmail(username: string) {
  return `${normalizeUsername(username)}@${EMAIL_DOMAIN}`;
}

export function normalizeUsername(username: string) {
  return username.trim().toLowerCase();
}

// Supabase requires passwords of 6+ characters. To allow short team passwords
// like the default "123", every password gets the same suffix before it is sent
// to Supabase Auth (it is still hashed there like any password).
export function toAuthPassword(password: string) {
  return `${password}::union`;
}

export const USERNAME_RE = /^[a-z0-9_.-]{2,32}$/;
