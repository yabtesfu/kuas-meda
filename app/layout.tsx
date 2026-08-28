import type { Metadata } from "next";
import { Space_Grotesk, Anton } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { GlobalFooter } from "@/components/global-footer";
import { LogoIntro } from "@/components/logo-intro";
import { ThemeProvider, THEME_SCRIPT } from "@/components/theme-provider";
import { LanguageProvider } from "@/lib/i18n";
import { AuthProvider } from "@/lib/auth";
import { getLang } from "@/lib/i18n-server";

// The whole site runs on exactly two Latin faces now: Space Grotesk for every
// piece of running text (nav, body, cards, footer) and Anton for the seven
// editorial headings. No `weight` array on purpose, that makes next/font
// serve the variable file, so the full 300 to 700 range costs one download.
// Anything asking for 800/900 clamps to 700 rather than faux-bolding.
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});
// Bold condensed display, reserved for the .kx-editorial tier.
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-anton" });
// Balderas (SIL OFL) - the Amharic display face used for all Ethiopic text.
const ethiopic = localFont({
  src: "./fonts/Balderas-Regular.ttf",
  variable: "--font-ethiopic",
  display: "swap",
  weight: "400 700",
});

export const metadata: Metadata = {
  title: {
    // The landing tab is just the brand; inner pages read "Kuas Meda • <Page>".
    default: "Kuas Meda",
    template: "Kuas Meda • %s",
  },
  description:
    "Kuas Meda helps players in Addis Ababa find nearby football fields, see available time slots, join open groups, and lets field operators manage bookings fairly.",
  keywords: ["football", "Addis Ababa", "field booking", "soccer", "Ethiopia", "5v5", "matchmaking"],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const lang = await getLang();
  return (
    <html
      lang={lang}
      translate="no"
      className={`notranslate ${spaceGrotesk.variable} ${anton.variable} ${ethiopic.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="google" content="notranslate" />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "document.documentElement.classList.add('km-intro-pending');",
          }}
        />
      </head>
      <body className="flex min-h-screen flex-col">
        <ThemeProvider>
          <LanguageProvider initial={lang}>
            <AuthProvider>
              <LogoIntro />
              <SiteHeader />
              <div className="flex-1">{children}</div>
              <GlobalFooter />
            </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
