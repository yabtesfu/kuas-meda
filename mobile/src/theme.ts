import { useColorScheme } from "react-native";

// The Kuas Meda design system: one accent, pitch green, on navy or the light canvas.
const dark = {
  canvas: "#0b1220",
  card: "#111a2e",
  raised: "#18233a",
  // The selected surface: a chosen day, hour or filter.
  olive: "#0f2e22",
  ink: "#e9f0f2",
  muted: "#a9b4bf",
  hairline: "rgba(255, 255, 255, 0.08)",
  outline: "#5a6b82",
  accent: "#16a34a",
  accentPressed: "#15803d",
  accentInk: "#4ade80",
  accentTint: "rgba(34, 197, 94, 0.14)",
  onAccent: "#ffffff",
  button: "#4ade80",
  buttonPressed: "#22c55e",
  onButton: "#05130b",
  buttonEdge: "transparent",
  disabled: "#2a3548",
  scrim: "rgba(4, 8, 16, 0.6)",
  ok: "#34d399",
  warn: "#fbbf24",
  bad: "#f87171",
  neutral: "#94a3b8",
  info: "#38bdf8",
};

const light: typeof dark = {
  canvas: "#f5faf6",
  card: "#ffffff",
  raised: "#eef5f0",
  olive: "#dcfce7",
  ink: "#0b1220",
  muted: "#526071",
  hairline: "rgba(15, 23, 42, 0.08)",
  outline: "#7d8b9b",
  accent: "#16a34a",
  accentPressed: "#15803d",
  accentInk: "#15803d",
  accentTint: "#dcfce7",
  onAccent: "#ffffff",
  // White on #16a34a is 3.3:1, so the light pill takes the deeper pitch green.
  button: "#15803d",
  buttonPressed: "#166534",
  onButton: "#ffffff",
  buttonEdge: "transparent",
  disabled: "#cfd8d3",
  scrim: "rgba(11, 18, 32, 0.55)",
  ok: "#059669",
  warn: "#b45309",
  bad: "#dc2626",
  neutral: "#64748b",
  info: "#0369a1",
};

export type Colors = typeof dark;

export function useColors(): Colors {
  return useColorScheme() === "dark" ? dark : light;
}

// Type and scrims laid over photographs, the same in both themes.
export const photo = {
  ink: "#ffffff",
  soft: "rgba(255, 255, 255, 0.86)",
  night: "#04080f",
  glass: "rgba(4, 8, 16, 0.55)",
  edge: "rgba(255, 255, 255, 0.7)",
  glow: "#4ade80",
  deep: "#15803d",
};

export const fonts = {
  regular: "Montserrat_400Regular",
  medium: "Montserrat_500Medium",
  semibold: "Montserrat_600SemiBold",
  bold: "Montserrat_700Bold",
  display: "Anton_400Regular",
  // The website's face, used only for the KuasMeda name so the logo matches it.
  brand: "SpaceGrotesk_700Bold",
  // The website's landing cards: Space Grotesk text, Archivo block capitals, Walpay's digits.
  grotesk: "SpaceGrotesk_400Regular",
  groteskSemibold: "SpaceGrotesk_600SemiBold",
  archivo: "Archivo_800ExtraBold",
  // 0 to 9, comma, period and space only; letters need another face.
  numerals: "KuasNumerals",
  // A to Z only: set it in capitals.
  walpay: "WalpayTight",
};

// Anton keeps its line height above its size, or iOS clips the capitals and the dot on İ.
export const type = {
  hero: { fontFamily: fonts.display, fontSize: 46, lineHeight: 56, paddingTop: 4 },
  display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 44, paddingTop: 2 },
  figure: { fontFamily: fonts.display, fontSize: 30, lineHeight: 38, paddingTop: 2 },
  title: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  headline: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21 },
  callout: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19 },
  caption: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 16 },
  label: { fontFamily: fonts.semibold, fontSize: 16, letterSpacing: -0.1 },
} as const;

export const radius = { slot: 10, chip: 12, tile: 18, media: 20, card: 28, sheet: 32, pill: 999 };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const size = { button: 52, buttonSmall: 40, slot: 46, icon: 20, iconSmall: 16, touch: 44 };

// Anton titles uppercase with the Turkish rule, so a lowercase i becomes a
// dotted İ the way the website's lang="tr" spans render it.
export function displayCase(text: string) {
  return text.toLocaleUpperCase("tr");
}
