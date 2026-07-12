import Link from "next/link";
import { Logo } from "@/components/logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-navy text-white">
      <div className="container grid gap-8 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo className="text-white" />
          <p className="mt-3 max-w-sm text-sm text-white/70">
            Find nearby football fields, join open groups, and book fair time
            slots across Addis Ababa. Built for players, organizers, and field
            operators.
          </p>
        </div>

        <div>
          <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white/60">
            Product
          </h4>
          <ul className="space-y-2 text-sm text-white/80">
            <li><Link href="/fields" className="hover:text-pitch-light">Browse fields</Link></li>
            <li><Link href="/groups" className="hover:text-pitch-light">Open groups</Link></li>
            <li><Link href="/groups/create" className="hover:text-pitch-light">Create a group</Link></li>
            <li><Link href="/about" className="hover:text-pitch-light">How it works</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white/60">
            Get started
          </h4>
          <ul className="space-y-2 text-sm text-white/80">
            <li><Link href="/signup" className="hover:text-pitch-light">Sign up</Link></li>
            <li><Link href="/login" className="hover:text-pitch-light">Log in</Link></li>
            <li><Link href="/dashboard/operator" className="hover:text-pitch-light">For field operators</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container flex flex-col items-center justify-between gap-2 py-5 text-xs text-white/50 sm:flex-row">
          <p>© {2026} Kuas Meda. Demo build for Addis Ababa.</p>
          <p>Made for the beautiful game ⚽</p>
        </div>
      </div>
    </footer>
  );
}
