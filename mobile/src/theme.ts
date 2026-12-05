import { useColorScheme } from "react-native";

const light = {
  canvas: "#f5faf6",
  card: "#ffffff",
  raised: "#eef5f0",
  ink: "#0b1220",
  muted: "#526071",
  hairline: "rgba(15, 23, 42, 0.08)",
  accent: "#16a34a",
  accentPressed: "#15803d",
  accentInk: "#15803d",
  accentTint: "#dcfce7",
  onAccent: "#ffffff",
  button: "#16a34a",
  buttonPressed: "#15803d",
  onButton: "#ffffff",
  scrim: "rgba(11, 18, 32, 0.55)",
  ok: "#059669",
  warn: "#b45309",
  bad: "#dc2626",
  neutral: "#64748b",
};

const dark: typeof light = {
  canvas: "#0b1220",
  card: "#111a2e",
  raised: "#18233a",
  ink: "#e9f0f2",
  muted: "rgba(233, 240, 242, 0.7)",
  hairline: "rgba(255, 255, 255, 0.08)",
  accent: "#16a34a",
  accentPressed: "#15803d",
  accentInk: "#4ade80",
  accentTint: "rgba(34, 197, 94, 0.14)",
  onAccent: "#ffffff",
  button: "#4ade80",
  buttonPressed: "#22c55e",
  onButton: "#05130b",
  scrim: "rgba(4, 8, 16, 0.6)",
  ok: "#34d399",
  warn: "#fbbf24",
  bad: "#f87171",
  neutral: "#94a3b8",
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === "dark" ? dark : light;
}

export const fonts = {
  regular: "SpaceGrotesk_400Regular",
  medium: "SpaceGrotesk_500Medium",
  semibold: "SpaceGrotesk_600SemiBold",
  bold: "SpaceGrotesk_700Bold",
  display: "Anton_400Regular",
  heavy: "Inter_900Black",
};

export const radius = { chip: 10, media: 13, card: 18, pill: 999 };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

// Anton titles uppercase with the Turkish rule, so a lowercase i becomes a
// dotted İ the way the website's lang="tr" spans render it.
export function displayCase(text: string) {
  return text.toLocaleUpperCase("tr");
}
