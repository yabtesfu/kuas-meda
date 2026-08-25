/**
 * The password policy, in one place: at least 8 characters with an uppercase
 * letter, a lowercase letter, a digit, and a special character. The signup
 * and reset forms render these as a live checklist; `passwordPolicyOk` is the
 * submit gate.
 */
export type PolicyRule = {
  key: string;
  en: string;
  am: string;
  test: (password: string) => boolean;
};

export const PASSWORD_RULES: PolicyRule[] = [
  {
    key: "length",
    en: "At least 8 characters",
    am: "ቢያንስ 8 ቁምፊዎች",
    test: (p) => p.length >= 8,
  },
  {
    key: "upper",
    en: "An uppercase letter (A-Z)",
    am: "አንድ አቢይ ፊደል (A-Z)",
    test: (p) => /[A-Z]/.test(p),
  },
  {
    key: "lower",
    en: "A lowercase letter (a-z)",
    am: "አንድ ንዑስ ፊደል (a-z)",
    test: (p) => /[a-z]/.test(p),
  },
  {
    key: "digit",
    en: "A number (0-9)",
    am: "አንድ ቁጥር (0-9)",
    test: (p) => /[0-9]/.test(p),
  },
  {
    key: "special",
    en: "A special character (!@#$...)",
    am: "አንድ ልዩ ምልክት (!@#$...)",
    test: (p) => /[^A-Za-z0-9]/.test(p),
  },
];

export function passwordPolicyOk(password: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(password));
}
