import type { Metadata } from "next";
import { Inter, Hanken_Grotesk, Instrument_Serif, Poppins, Anton, Nunito } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LogoIntro } from "@/components/logo-intro";
import { ThemeProvider, THEME_SCRIPT } from "@/components/theme-provider";
import { LanguageProvider } from "@/lib/i18n";
import { AuthProvider } from "@/lib/auth";
import { getLang } from "@/lib/i18n-server";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
// DESIGN-shopify display face: Neue Haas Grotesk Display is commercial, so we
// stand in Hanken Grotesk (a neo-grotesque with true thin weights).
const display = Hanken_Grotesk({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-display",
});
// Elegant italic serif used for the "Kuas Meda" wordmark.
const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-serif",
});
// Friendly geometric sans for the "How it works" timeline.
const hiwFont = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hiw",
});
// Bold condensed display for the "Built for everyone" heading.
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-anton" });
// Rounded sans used for the "Built for everyone" card copy.
const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800", "900"],
  variable: "--font-nunito",
});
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
      className={`notranslate ${inter.variable} ${display.variable} ${serif.variable} ${hiwFont.variable} ${anton.variable} ${nunito.variable} ${ethiopic.variable}`}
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
              <SiteFooter />
            </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
