import type { Metadata } from "next";
import { Inter } from "next/font/google";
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
// Balderas (SIL OFL) - the Amharic display face used for all Ethiopic text.
const ethiopic = localFont({
  src: "./fonts/Balderas-Regular.ttf",
  variable: "--font-ethiopic",
  display: "swap",
  weight: "400 700",
});

export const metadata: Metadata = {
  title: {
    default: "Kuas Meda · Book fields & find your football game in Addis Ababa",
    template: "%s · Kuas Meda",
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
      className={`notranslate ${inter.variable} ${ethiopic.variable}`}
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
