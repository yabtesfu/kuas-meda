/**
 * Country dial codes for the phone input. Ethiopia leads (home market), the
 * rest are alphabetical. Codes are digits only — the input renders the "+".
 */
export type PhoneCountry = { code: string; name: string; flag: string };

export const PHONE_COUNTRIES: PhoneCountry[] = [
  { code: "251", name: "Ethiopia", flag: "🇪🇹" },
  { code: "93", name: "Afghanistan", flag: "🇦🇫" },
  { code: "213", name: "Algeria", flag: "🇩🇿" },
  { code: "244", name: "Angola", flag: "🇦🇴" },
  { code: "54", name: "Argentina", flag: "🇦🇷" },
  { code: "61", name: "Australia", flag: "🇦🇺" },
  { code: "43", name: "Austria", flag: "🇦🇹" },
  { code: "973", name: "Bahrain", flag: "🇧🇭" },
  { code: "880", name: "Bangladesh", flag: "🇧🇩" },
  { code: "32", name: "Belgium", flag: "🇧🇪" },
  { code: "55", name: "Brazil", flag: "🇧🇷" },
  { code: "1", name: "Canada / USA", flag: "🇺🇸" },
  { code: "86", name: "China", flag: "🇨🇳" },
  { code: "243", name: "DR Congo", flag: "🇨🇩" },
  { code: "45", name: "Denmark", flag: "🇩🇰" },
  { code: "253", name: "Djibouti", flag: "🇩🇯" },
  { code: "20", name: "Egypt", flag: "🇪🇬" },
  { code: "291", name: "Eritrea", flag: "🇪🇷" },
  { code: "358", name: "Finland", flag: "🇫🇮" },
  { code: "33", name: "France", flag: "🇫🇷" },
  { code: "49", name: "Germany", flag: "🇩🇪" },
  { code: "233", name: "Ghana", flag: "🇬🇭" },
  { code: "30", name: "Greece", flag: "🇬🇷" },
  { code: "852", name: "Hong Kong", flag: "🇭🇰" },
  { code: "91", name: "India", flag: "🇮🇳" },
  { code: "62", name: "Indonesia", flag: "🇮🇩" },
  { code: "98", name: "Iran", flag: "🇮🇷" },
  { code: "964", name: "Iraq", flag: "🇮🇶" },
  { code: "353", name: "Ireland", flag: "🇮🇪" },
  { code: "972", name: "Israel", flag: "🇮🇱" },
  { code: "39", name: "Italy", flag: "🇮🇹" },
  { code: "81", name: "Japan", flag: "🇯🇵" },
  { code: "962", name: "Jordan", flag: "🇯🇴" },
  { code: "254", name: "Kenya", flag: "🇰🇪" },
  { code: "965", name: "Kuwait", flag: "🇰🇼" },
  { code: "961", name: "Lebanon", flag: "🇱🇧" },
  { code: "60", name: "Malaysia", flag: "🇲🇾" },
  { code: "52", name: "Mexico", flag: "🇲🇽" },
  { code: "212", name: "Morocco", flag: "🇲🇦" },
  { code: "31", name: "Netherlands", flag: "🇳🇱" },
  { code: "64", name: "New Zealand", flag: "🇳🇿" },
  { code: "234", name: "Nigeria", flag: "🇳🇬" },
  { code: "47", name: "Norway", flag: "🇳🇴" },
  { code: "968", name: "Oman", flag: "🇴🇲" },
  { code: "92", name: "Pakistan", flag: "🇵🇰" },
  { code: "63", name: "Philippines", flag: "🇵🇭" },
  { code: "48", name: "Poland", flag: "🇵🇱" },
  { code: "351", name: "Portugal", flag: "🇵🇹" },
  { code: "974", name: "Qatar", flag: "🇶🇦" },
  { code: "7", name: "Russia / Kazakhstan", flag: "🇷🇺" },
  { code: "250", name: "Rwanda", flag: "🇷🇼" },
  { code: "966", name: "Saudi Arabia", flag: "🇸🇦" },
  { code: "221", name: "Senegal", flag: "🇸🇳" },
  { code: "65", name: "Singapore", flag: "🇸🇬" },
  { code: "252", name: "Somalia", flag: "🇸🇴" },
  { code: "27", name: "South Africa", flag: "🇿🇦" },
  { code: "82", name: "South Korea", flag: "🇰🇷" },
  { code: "211", name: "South Sudan", flag: "🇸🇸" },
  { code: "34", name: "Spain", flag: "🇪🇸" },
  { code: "249", name: "Sudan", flag: "🇸🇩" },
  { code: "46", name: "Sweden", flag: "🇸🇪" },
  { code: "41", name: "Switzerland", flag: "🇨🇭" },
  { code: "255", name: "Tanzania", flag: "🇹🇿" },
  { code: "66", name: "Thailand", flag: "🇹🇭" },
  { code: "90", name: "Turkey", flag: "🇹🇷" },
  { code: "256", name: "Uganda", flag: "🇺🇬" },
  { code: "971", name: "UAE", flag: "🇦🇪" },
  { code: "44", name: "United Kingdom", flag: "🇬🇧" },
  { code: "84", name: "Vietnam", flag: "🇻🇳" },
  { code: "967", name: "Yemen", flag: "🇾🇪" },
  { code: "260", name: "Zambia", flag: "🇿🇲" },
  { code: "263", name: "Zimbabwe", flag: "🇿🇼" },
];

/** Digits only, local part: no spaces, dashes, or the trunk "0" prefix. */
export function normalizeLocalNumber(raw: string): string {
  return raw.replace(/\D/g, "").replace(/^0+/, "");
}

/**
 * Split a stored "+251966331110" back into dial code + local part, matching
 * the longest known code. Unknown code (or bare digits) falls back to
 * Ethiopia with the digits as the local part.
 */
export function splitPhone(stored: string | null | undefined): {
  code: string;
  local: string;
} {
  const digits = (stored ?? "").replace(/\D/g, "");
  if (!digits) return { code: "251", local: "" };
  if (!(stored ?? "").trim().startsWith("+")) {
    return { code: "251", local: normalizeLocalNumber(digits) };
  }
  const match = PHONE_COUNTRIES.map((c) => c.code)
    .filter((code) => digits.startsWith(code))
    .sort((a, b) => b.length - a.length)[0];
  if (!match) return { code: "251", local: normalizeLocalNumber(digits) };
  return { code: match, local: normalizeLocalNumber(digits.slice(match.length)) };
}
