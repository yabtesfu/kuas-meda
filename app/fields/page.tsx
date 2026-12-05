import type { Metadata } from "next";
import localFont from "next/font/local";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getFieldsForBrowse } from "@/lib/data/fields";
import { getPlayerStats } from "@/lib/data/player";
import { getExploreGroups, getMyGroup } from "@/lib/data/groups";
import { getPreferences } from "@/lib/data/preferences";
import { PlayPage } from "@/components/player/play/play-page";
import { addDays, todayInAddis } from "@/lib/fields/availability";
import { getBookingsForPlayer } from "@/lib/data/bookings";
import { getPlayerEvents } from "@/lib/data/events";
import { FieldsGuest } from "@/components/fields/fields-guest";
import { PlayerShell } from "@/components/player/player-shell";

// The guest page's titles are set in Walpay Tight, as the landing's are.
const walpay = localFont({
  src: "../fonts/walpay-tight.woff2",
  variable: "--font-walpay",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Fields",
  description:
    "Every bookable football pitch in Addis Ababa in one place, with real photos, honest prices and live availability.",
};

/**
 * Two surfaces, one directory.
 *
 * A guest gets the marketing page: the hero, the pitch for the product, and a
 * prompt to log in before booking. A signed in player gets the same directory
 * inside their console, under the rail they arrived from, because being sold
 * the product and asked to log in is nonsense once you are already a member.
 */
export default async function FieldsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string; view?: string }>;
}) {
  const [{ user, profile }, fields, { q, filter, view }] = await Promise.all([
    getUserWithProfile(),
    getFieldsForBrowse(),
    searchParams,
  ]);

  // Resolved on the server so the rendered markup and the first client render
  // agree on which day "today" is, even across a midnight request.
  const todayIso = todayInAddis();
  const isPlayer = profile?.role === "player";
  if (isPlayer && user) {
    const [stats, { prefs }, myGroup, openGroups, bookings, events] = await Promise.all([
      getPlayerStats(user.id, profile.created_at),
      getPreferences(user.id),
      getMyGroup(user.id),
      getExploreGroups(),
      getBookingsForPlayer(user.id),
      getPlayerEvents(todayIso, addDays(todayIso, 55)),
    ]);
    return (
      <PlayerShell
        profile={profile}
        duesOwed={stats.duesOwed}
        notifCount={stats.notifCount}
        friendRequests={stats.friendRequests}
        title="Play"
      >
        <PlayPage
          profile={profile}
          fields={fields}
          myGroup={myGroup}
          openGroups={openGroups}
          upcoming={stats.upcoming}
          history={stats.history}
          prefs={prefs}
          todayIso={todayIso}
          bookings={bookings.filter((b) => b.status !== "cancelled" && b.slot && b.slot.date >= todayIso)}
          recent={bookings
            .filter((b) => b.slot && (b.slot.date < todayIso || b.status === "cancelled"))
            .sort((a, b) => `${b.slot!.date}${b.slot!.start_time}`.localeCompare(`${a.slot!.date}${a.slot!.start_time}`))
            .slice(0, 6)}
          events={events.events}
          eventsNeedMigration={events.needsMigration}
          initialPane={view === "matches" ? "matches" : "fields"}
        />
      </PlayerShell>
    );
  }

  return (
    <div className={walpay.variable}>
      <FieldsGuest
        fields={fields}
        todayIso={todayIso}
        signedIn={!!profile}
        initialQuery={q ?? ""}
        initialFilter={filter}
      />
    </div>
  );
}
