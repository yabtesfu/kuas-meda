import { SITE_URL, supabase } from "@/lib/supabase";

// The same rules as the website's sign up (lib/auth/password-policy.ts,
// lib/auth/username-shared.ts and app/signup/page.tsx).

export const MIN_AGE = 16;

export const PASSWORD_RULES = [
  { label: "At least 8 characters", test: (p: string) => p.length >= 8 },
  { label: "An uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { label: "A lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { label: "A number", test: (p: string) => /[0-9]/.test(p) },
  { label: "A special character", test: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

export function usernameOk(raw: string) {
  const u = raw.trim().toLowerCase();
  return u.length >= 3 && u.length <= 20 && /^[a-z0-9][a-z0-9._]*$/.test(u) && !u.includes("..") && !u.endsWith(".");
}

/** An Ethiopian mobile is 9 digits starting with 9 or 7, written after +251. */
export function phoneOk(digits: string) {
  return /^[79]\d{8}$/.test(digits);
}

export type SignupForm = {
  fullName: string;
  username: string;
  email: string;
  phone: string;
  password: string;
  age: number;
};

const redirectTo = `${SITE_URL}/auth/callback?next=${encodeURIComponent("/dashboard/player")}`;

/** Creates the account and mails the confirmation link. Returns an error sentence, or null. */
export async function signUp(form: SignupForm) {
  const { data, error } = await supabase.auth.signUp({
    email: form.email.trim(),
    password: form.password,
    options: {
      emailRedirectTo: redirectTo,
      // The website's /auth/callback builds the profile from these.
      data: {
        full_name: form.fullName.trim(),
        username: form.username.trim().toLowerCase(),
        phone_number: `+251${form.phone}`,
        role: "player",
        skill_level: "intermediate",
        age: form.age,
        age_confirmed_at: new Date().toISOString(),
      },
    },
  });
  if (error) {
    if (/rate limit|too many/i.test(error.message)) return "Too many sign ups from this phone. Wait a few minutes and try again.";
    if (/password/i.test(error.message)) return "Pick a stronger password.";
    return "We couldn't create your account. Check your connection and try again.";
  }
  // An address that already has an account comes back with no identities, and no mail goes out.
  if (data.user && data.user.identities?.length === 0) {
    return "This email already has an account. Log in, or reset your password on the website.";
  }
  // A session here means the server skipped email confirmation, so the address is unproven.
  if (data.session) {
    await supabase.auth.signOut();
    return "We can't confirm email addresses right now. Message us before you continue.";
  }
  return null;
}

export async function resendConfirmation(email: string) {
  const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: redirectTo } });
  return !error;
}
