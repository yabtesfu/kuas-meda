import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, LogIn, UserRoundPlus } from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import { getServerT } from "@/lib/i18n-server";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { dashboardPathForRole } from "@/lib/auth/roles";

export const metadata: Metadata = {
  title: "Join",
  description: "Log in to Kuas Meda or create a new account.",
};

/**
 * The one door behind the header's Join now: two cards side by side, log in
 * or get started, and the reader picks. A signed in visitor has no business
 * here and goes to their console.
 */
export default async function JoinPage() {
  const { user, profile } = await getUserWithProfile();
  if (user && profile) redirect(dashboardPathForRole(profile.role));
  const { t } = await getServerT();

  const doors = [
    {
      href: "/login",
      icon: LogIn,
      title: t("Log in", "ይግቡ"),
      body: t("Already playing with us? Pick up where you left off.", "ከእኛ ጋር እየተጫወቱ ነው? ካቆሙበት ይቀጥሉ።"),
      cta: t("Go to login", "ወደ መግቢያ"),
      primary: false,
    },
    {
      href: "/signup",
      icon: UserRoundPlus,
      title: t("Get started", "ይጀምሩ"),
      body: t("New here? Create a free account and find your next game.", "አዲስ ነዎት? ነጻ መለያ ይፍጠሩ እና ቀጣዩን ጨዋታዎን ያግኙ።"),
      cta: t("Create an account", "መለያ ይፍጠሩ"),
      primary: true,
    },
  ];

  return (
    <main className="kx-canvas-light join-page">
      <div className="container">
        <div className="join-head">
          <DisplayTitle
            as="h1"
            text={t("Join", "ይቀላቀሉ")}
            accent={t("Kuas Meda", "ኳስ ሜዳ")}
            accentClassName="text-pitch dark:text-pitch-light"
          />
          <p className="join-lead">
            {t("Log in or create an account, your call.", "ይግቡ ወይም መለያ ይፍጠሩ፣ ምርጫው የእርስዎ ነው።")}
          </p>
        </div>
        <div className="join-doors">
          {doors.map((door) => (
            <Link key={door.href} href={door.href} className={`join-door ${door.primary ? "join-door--primary" : ""}`}>
              <span className="join-door__icon">
                <door.icon className="h-5 w-5" />
              </span>
              <span className="join-door__title">{door.title}</span>
              <span className="join-door__body">{door.body}</span>
              <span className="join-door__cta">
                {door.cta}
                <ArrowRight className="h-4 w-4" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
