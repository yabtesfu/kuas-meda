import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Anton, Inter, Archivo } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { GuestTabBar } from "@/components/guest-tab-bar";
import { GlobalFooter } from "@/components/global-footer";
import { LogoIntro } from "@/components/logo-intro";
import { ThemeProvider, THEME_SCRIPT } from "@/components/theme-provider";
import { AuthProvider } from "@/lib/auth";

// Three Latin faces, each with one job. Space Grotesk carries every piece of
// running text (nav, body, cards, footer). Anton is the uppercase editorial
// tier. Inter exists for one reason: the brand sets every button in weight 900,
// and Space Grotesk stops at 700, so asking it for 900 clamps rather than
// getting heavier. No `weight` array on the two variable faces, on purpose,
// which is what makes next/font serve the variable file and buy the whole
// range for one download.
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});
// Bold condensed display, reserved for the .kx-editorial tier.
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-anton" });
// The marketing CTAs and the header speak Archivo, tracked uppercase, per the
// button and nav templates in .claude/Buttons. See .km-btn in globals.css.
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", display: "swap" });
// Button text, and nothing else. See --font-stack-heavy in globals.css.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-heavy",
  display: "swap",
});
// The page runs under the home indicator, so docked bars reach the screen's
// edge and pad themselves with env(safe-area-inset-bottom).
export const viewport: Viewport = { viewportFit: "cover" };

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
  return (
    <html
      lang="en"
      translate="no"
      className={`notranslate ${spaceGrotesk.variable} ${anton.variable} ${inter.variable} ${archivo.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="google" content="notranslate" />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {/* The intro plays once per browser session; repeat loads skip it. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(sessionStorage.getItem('km-intro-seen')!=='1')document.documentElement.classList.add('km-intro-pending')}catch(e){document.documentElement.classList.add('km-intro-pending')}",
          }}
        />
        {/* The player rail opens already pinned where the player left it pinned. */}
        <script
          dangerouslySetInnerHTML={{
            __html: "try{if(localStorage.getItem('km-rail')==='open')document.documentElement.classList.add('km-rail-open')}catch(e){}",
          }}
        />
      </head>
      <body className="flex min-h-screen flex-col">
        <ThemeProvider>
          <AuthProvider>
            <LogoIntro />
            <SiteHeader />
            <div className="flex-1">{children}</div>
            <GlobalFooter />
            <GuestTabBar />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
