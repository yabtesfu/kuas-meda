"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, AtSign, Check, Loader2, MailCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthStage } from "@/components/auth-stage";
import { GoogleSignIn } from "@/components/google-sign-in";
import { PasswordInput } from "@/components/password-input";
import { PhoneInput } from "@/components/phone-input";
import { createClient } from "@/lib/supabase/client";
import { dashboardPathForRole, PUBLIC_SIGNUP_ROLE } from "@/lib/auth/roles";
import { checkUsernameAvailable } from "@/lib/auth/username";
import {
  normalizeUsername,
  usernameFormatError,
  USERNAME_MAX,
} from "@/lib/auth/username-shared";
import { passwordPolicyOk } from "@/lib/auth/password-policy";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type UsernameState = "idle" | "checking" | "free" | "taken" | "invalid";

// The panel's slides: baked hero shots, so nothing is filtered live. The
// panel is twice as tall as it is wide, so each slide shows a vertical strip
// of its photo; position picks where that strip falls.
const PHOTOS = [
  { src: "/Images/hero/couch.webp", position: "50% bottom" },
  { src: "/Images/hero/friendship.webp", position: "62% bottom" },
  { src: "/Images/hero/team2.webp", position: "44% bottom" },
];
const SLIDE_MS = 6000;

/** E.164 overall; an Ethiopian mobile is 9 digits after +251 starting with 9 or 7. */
function phoneOk(full: string): boolean {
  if (full.startsWith("+251")) return /^\+251[79]\d{8}$/.test(full);
  return /^\+[1-9]\d{5,14}$/.test(full);
}

/**
 * Public signup: players only.
 *
 * Field operator and admin accounts are never self-served: an admin creates the
 * operator's login from the admin dashboard and approves it. The database
 * agrees (the profiles_enforce_role trigger forces any self-created profile to
 * 'player'), so there is nothing to hide-but-still-reachable here.
 */
export default function SignupPage() {
  const t = useT();
  const role = PUBLIC_SIGNUP_ROLE;
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameState, setUsernameState] = useState<UsernameState>("idle");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [slide, setSlide] = useState(0);
  const checkSeq = useRef(0);

  // Live availability: debounce while typing, then ask the server. A stale
  // response (user kept typing) is ignored via the sequence counter.
  useEffect(() => {
    const raw = username.trim();
    if (!raw) {
      setUsernameState("idle");
      return;
    }
    if (usernameFormatError(raw)) {
      setUsernameState("invalid");
      return;
    }
    setUsernameState("checking");
    const seq = ++checkSeq.current;
    const timer = setTimeout(async () => {
      const result = await checkUsernameAvailable(raw);
      if (checkSeq.current !== seq) return;
      setUsernameState(result.ok ? "free" : result.reason === "taken" ? "taken" : "invalid");
    }, 450);
    return () => clearTimeout(timer);
  }, [username]);

  // The panel advances on its own; the dots still work under reduced motion.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      setSlide((s) => (s + 1) % PHOTOS.length);
    }, SLIDE_MS);
    return () => clearInterval(timer);
  }, []);

  async function handleResend() {
    const supabase = createClient();
    if (!supabase || !submittedEmail) return;
    const next = dashboardPathForRole(role);
    await supabase.auth.resend({
      type: "signup",
      email: submittedEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setResent(true);
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanUsername = normalizeUsername(username);
    if (usernameFormatError(cleanUsername)) {
      setError(
        t(
          "Pick a username of 3-20 characters: letters, numbers, dots or underscores.",
          "ከ3-20 ቁምፊዎች ያለው የተጠቃሚ ስም ይምረጡ፦ ፊደላት፣ ቁጥሮች፣ ነጥቦች ወይም ከስር መስመሮች።",
        ),
      );
      return;
    }

    if (!phoneOk(phone)) {
      setError(
        t(
          "Enter a mobile number. Ethiopian numbers have 9 digits after +251 and start with 9 or 7.",
          "የሞባይል ቁጥር ያስገቡ። የኢትዮጵያ ቁጥሮች ከ +251 በኋላ 9 አሃዞች አሏቸው፣ በ9 ወይም በ7 ይጀምራሉ።",
        ),
      );
      return;
    }

    if (!passwordPolicyOk(password)) {
      setError(
        t(
          "Your password doesn't meet all the requirements below yet.",
          "የይለፍ ቃልዎ ከታች ያሉትን መስፈርቶች በሙሉ ገና አላሟላም።",
        ),
      );
      return;
    }

    if (!agreed) {
      setError(
        t(
          "Tick the box to agree to the Terms and the Privacy policy.",
          "በአገልግሎት ውሉ እና በግላዊነት መመሪያው ለመስማማት ሳጥኑን ምልክት ያድርጉ።",
        ),
      );
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setError(
        t(
          "Authentication isn't configured yet. Add your Supabase keys to continue.",
          "ማረጋገጫ ገና አልተዋቀረም። ለመቀጠል የ Supabase ቁልፎችዎን ያክሉ።",
        ),
      );
      return;
    }

    setLoading(true);

    // Final authoritative availability check right before creating the account.
    const availability = await checkUsernameAvailable(cleanUsername);
    if (!availability.ok) {
      setLoading(false);
      setUsernameState(availability.reason === "taken" ? "taken" : "invalid");
      setError(
        availability.reason === "taken"
          ? t("This username exists. Change it.", "ይህ የተጠቃሚ ስም አለ። ይቀይሩት።")
          : t("That username can't be used.", "ያ የተጠቃሚ ስም መጠቀም አይቻልም።"),
      );
      return;
    }

    const trimmedEmail = email.trim();
    const next = dashboardPathForRole(role);
    const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        emailRedirectTo,
        // Read back in /auth/callback to create the profile row (explicit
        // insert, see supabase/schema.sql; the DB trigger was removed).
        data: {
          full_name: fullName.trim(),
          username: cleanUsername,
          phone_number: phone,
          role,
          skill_level: "intermediate",
        },
      },
    });

    setLoading(false);

    if (signUpError) {
      setError(
        signUpError.message ||
          t("Could not create your account.", "መለያዎን መፍጠር አልተቻለም።"),
      );
      return;
    }

    // Already-registered email: Supabase returns an obfuscated user with no
    // identities and sends NO email. Say so instead of a false "check inbox".
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      setError(
        t(
          "This email already has an account. Try logging in, or reset your password.",
          "ይህ ኢሜይል አስቀድሞ መለያ አለው። ይግቡ ወይም የይለፍ ቃልዎን ዳግም ያስጀምሩ።",
        ),
      );
      return;
    }

    // A session here means Supabase's "Confirm email" setting is OFF, signUp
    // logged the user in WITHOUT verifying they own this address. Refuse it:
    // sign back out immediately so nobody gets into an account on an email that
    // may not be theirs. Fix: enable Authentication → Providers → Email →
    // "Confirm email" in the Supabase dashboard.
    if (data.session) {
      await supabase.auth.signOut();
      setError(
        t(
          "Email confirmation is turned off on the server, so we can't verify this address. Please contact the Kuas Meda team before continuing.",
          "በአገልጋዩ ላይ የኢሜይል ማረጋገጫ ጠፍቷል፣ ስለዚህ ይህን አድራሻ ማረጋገጥ አልቻልንም። ከመቀጠልዎ በፊት እባክዎ የ Kuas Meda ቡድንን ያነጋግሩ።",
        ),
      );
      return;
    }

    // Confirmation is on, the confirmation email/link is on its way.
    setSubmittedEmail(trimmedEmail);
  }

  if (submittedEmail) {
    return (
      <AuthStage>
        <div className="auth-card text-center">
          <span className="auth-card__icon">
            <MailCheck className="h-6 w-6" />
          </span>
          <h1 className="auth-card__title">{t("Check your email", "ኢሜይልዎን ያረጋግጡ")}</h1>
          <p className="auth-card__sub">
            {t(
              `We sent a confirmation link to ${submittedEmail}. Click it to activate your account and finish signing in.`,
              `የማረጋገጫ አገናኝ ወደ ${submittedEmail} ልከናል። መለያዎን ለማንቃት እና መግባትዎን ለማጠናቀቅ ይጫኑት።`,
            )}
          </p>
          <p className="mt-6 text-sm text-muted-foreground">
            {t("Didn't get it? Check spam, or", "አልደረሰዎትም? ስፓም ይመልከቱ ወይም")}{" "}
            <button
              type="button"
              onClick={handleResend}
              disabled={resent}
              className="font-semibold text-pitch hover:underline active:underline disabled:opacity-60 disabled:no-underline dark:text-pitch-light"
            >
              {resent
                ? t("email resent ✓", "ኢሜይል እንደገና ተልኳል ✓")
                : t("resend the email", "ኢሜይሉን እንደገና ላክ")}
            </button>
          </p>
          <p className="mt-5 text-sm text-muted-foreground">
            {t("Already confirmed?", "አረጋግጠዋል?")}{" "}
            <Link
              href="/login"
              className="font-semibold text-pitch hover:underline active:underline dark:text-pitch-light"
            >
              {t("Log in", "ይግቡ")}
            </Link>
          </p>
        </div>
      </AuthStage>
    );
  }

  return (
    <AuthStage wide>
      <div className="auth-card auth-split">
        <div className="auth-split__panel" aria-hidden>
          {PHOTOS.map((photo, i) => (
            <div key={photo.src} className="auth-split__slide" data-on={i === slide}>
              <Image
                src={photo.src}
                alt=""
                fill
                draggable={false}
                sizes="(max-width: 879px) 1px, 1800px"
                style={{ objectFit: "cover", objectPosition: photo.position }}
              />
            </div>
          ))}
          <div className="auth-split__scrim" />
          {/* lang="tr" uppercases i to İ (FİELDS); the sr-only twin is what a
              screen reader hears. */}
          <p className="auth-split__quote">
            <span aria-hidden lang="tr">
              <span>{t("Booking fields,", "ሜዳ ማስያዝ፣")}</span>
              <span>{t("building squads.", "ቡድን መገንባት።")}</span>
            </span>
            <span className="sr-only">
              {t("Booking fields, building squads.", "ሜዳ ማስያዝ፣ ቡድን መገንባት።")}
            </span>
          </p>
          <div className="auth-split__dots">
            {PHOTOS.map((photo, i) => (
              <button
                key={photo.src}
                type="button"
                tabIndex={-1}
                aria-current={i === slide}
                onClick={() => setSlide(i)}
              />
            ))}
          </div>
        </div>

        <div className="auth-split__form">
          <h1 className="auth-card__title">
            {t("Create your player account", "የተጫዋች መለያዎን ይፍጠሩ")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("Already have an account?", "መለያ አለዎት?")}{" "}
            <Link
              href="/login"
              className="font-semibold text-pitch hover:underline active:underline dark:text-pitch-light"
            >
              {t("Log in", "ይግቡ")}
            </Link>
          </p>

          <form onSubmit={handleSignup} className="mt-6 space-y-4" noValidate>
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="name">{t("Full name", "ሙሉ ስም")}</Label>
                <Input
                  id="name"
                  name="name"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t("e.g. Abel Tesfaye", "ለምሳሌ አቤል ተስፋዬ")}
                  required
                />
              </div>

              <div>
                <Label htmlFor="username">{t("Username", "የተጠቃሚ ስም")}</Label>
                <div className="relative">
                  <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="username"
                    name="username"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={USERNAME_MAX}
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase())}
                    placeholder={t("your unique handle", "የእርስዎ ልዩ መለያ ስም")}
                    required
                    className="pl-9 pr-9"
                    aria-describedby="username-status"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2">
                    {usernameState === "checking" && (
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    )}
                    {usernameState === "free" && <Check className="h-4 w-4 text-pitch" />}
                    {(usernameState === "taken" || usernameState === "invalid") && (
                      <X className="h-4 w-4 text-red-500" />
                    )}
                  </span>
                </div>
                <p
                  id="username-status"
                  aria-live="polite"
                  className={cn(
                    "mt-1.5 text-xs",
                    usernameState === "taken" || usernameState === "invalid"
                      ? "font-semibold text-red-600 dark:text-red-400"
                      : usernameState === "free"
                        ? "font-semibold text-pitch-dark dark:text-pitch-light"
                        : "text-muted-foreground",
                  )}
                >
                  {usernameState === "taken"
                    ? t("This username exists. Change it.", "ይህ የተጠቃሚ ስም አለ። ይቀይሩት።")
                    : usernameState === "invalid"
                      ? t(
                          "3-20 characters: letters, numbers, dots or underscores.",
                          "ከ3-20 ቁምፊዎች፦ ፊደላት፣ ቁጥሮች፣ ነጥቦች ወይም ከስር መስመሮች።",
                        )
                      : usernameState === "free"
                        ? t("This username is available.", "ይህ የተጠቃሚ ስም ክፍት ነው።")
                        : t("Yours alone. You can log in with it.", "የእርስዎ ብቻ። በእሱ መግባት ይችላሉ።")}
                </p>
              </div>
            </div>

            <div>
              <Label htmlFor="email">{t("Email", "ኢሜይል")}</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="username email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div>
              <Label htmlFor="phone">{t("Phone number", "ስልክ ቁጥር")}</Label>
              <PhoneInput id="phone" defaultValue={null} onChange={setPhone} />
            </div>

            <PasswordInput
              id="password"
              label={t("Password", "የይለፍ ቃል")}
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              placeholder={t("At least 8 characters", "ቢያንስ 8 ቁምፊዎች")}
              showPolicy
            />

            <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
              <input
                type="checkbox"
                name="agree"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-pitch"
              />
              <span>
                {t("I agree to the", "በዚህ እስማማለሁ፦")}{" "}
                <Link href="/terms" className="font-semibold text-pitch hover:underline active:underline dark:text-pitch-light">
                  {t("Terms", "የአገልግሎት ውል")}
                </Link>{" "}
                {t("and the", "እና")}{" "}
                <Link href="/privacy" className="font-semibold text-pitch hover:underline active:underline dark:text-pitch-light">
                  {t("Privacy policy", "የግላዊነት መመሪያ")}
                </Link>
                .
              </span>
            </label>

            <Button type="submit" size="lg" className="auth-card__submit w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading
                ? t("Creating account…", "መለያ በመፍጠር ላይ…")
                : t("Create account", "መለያ ይፍጠሩ")}
            </Button>

            <div className="auth-card__or">
              <span aria-hidden />
              {t("Or sign up with", "ወይም በዚህ ይመዝገቡ")}
              <span aria-hidden />
            </div>
            <GoogleSignIn disabled={loading} onError={setError} />
          </form>

          <p className="mt-5 text-xs leading-5 text-muted-foreground">
            {t(
              "Run a football field? Operator accounts are opened by the Kuas Meda team, not from this page.",
              "የእግር ኳስ ሜዳ ያንቀሳቅሳሉ? የአንቀሳቃሽ መለያዎች በ Kuas Meda ቡድን ይከፈታሉ እንጂ ከዚህ ገጽ አይደለም።",
            )}{" "}
            <Link
              href="/support"
              className="font-semibold text-pitch hover:underline active:underline dark:text-pitch-light"
            >
              {t("Talk to us", "ያነጋግሩን")}
            </Link>
          </p>
        </div>
      </div>
    </AuthStage>
  );
}
