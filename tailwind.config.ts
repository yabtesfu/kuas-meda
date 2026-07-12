import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "1rem",
      screens: { "2xl": "1200px" },
    },
    extend: {
      colors: {
        // Kuas Meda brand palette
        pitch: {
          DEFAULT: "#16a34a", // primary green
          dark: "#15803d",
          light: "#22c55e",
          50: "#f0fdf4",
          100: "#dcfce7",
        },
        navy: {
          DEFAULT: "#0b1220", // near-black navy
          800: "#111a2e",
          700: "#1a2540",
        },
        border: "hsl(214 32% 91%)",
        input: "hsl(214 32% 91%)",
        ring: "#16a34a",
        background: "#ffffff",
        foreground: "#0b1220",
        muted: {
          DEFAULT: "#f4f5f7",
          foreground: "#64748b",
        },
      },
      borderRadius: {
        xl: "0.9rem",
        "2xl": "1.25rem",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.5s ease-out both",
      },
    },
  },
  plugins: [],
};

export default config;
