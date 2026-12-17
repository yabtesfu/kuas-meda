import { fieldInPlace } from "@places";
import { router, useFocusEffect } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import * as WebBrowser from "expo-web-browser";
import { CalendarDays, ChevronRight, CircleAlert, UsersRound, type LucideIcon } from "lucide-react-native";
import { useCallback, useMemo } from "react";
import { useColorScheme } from "react-native";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { BrandBar } from "@/components/brand";
import { FieldCard } from "@/components/field-card";
import { GroupCard } from "@/components/group-card";
import { HeroCard } from "@/components/hero-card";
import { PlacePill } from "@/components/place-sheet";
import { Rise } from "@/components/rise";
import { SectionHead } from "@/components/section-head";
import { Txt } from "@/components/ui";
import { areaName, useArea } from "@/lib/area";
import { useAuth } from "@/lib/auth";
import { usePlayerBookings } from "@/lib/bookings";
import { useFields, type FieldWithWeek } from "@/lib/fields";
import { dayLabel, formatBirr, hhmm } from "@/lib/format";
import { spotsLeft, useGroupsHome } from "@/lib/groups";
import { kmBetween, useHere, type Point } from "@/lib/location";
import { SITE_URL } from "@/lib/supabase";
import { radius, space, useColors } from "@/theme";

const NEARBY = 4;

// A pitch with no open hour this week is no use however close it is, so open
// pitches lead; among them the nearest first, or the most open hours when the
// phone's place is unknown.
function nearby(fields: FieldWithWeek[], here: Point | null, area: string) {
  return fields
    .filter((f) => fieldInPlace(f, area))
    .map((field) => ({
      field,
      km: here && field.latitude != null && field.longitude != null ? kmBetween(here, field as Point) : null,
    }))
    .sort(
      (a, b) =>
        Number(b.field.week.length > 0) - Number(a.field.week.length > 0) ||
        (a.km ?? 0) - (b.km ?? 0) ||
        b.field.week.length - a.field.week.length,
    )
    .slice(0, NEARBY);
}

export default function Home() {
  const c = useColors();
  const { account } = useAuth();
  const [saved, setArea] = useArea();
  const area = saved ?? "all";
  const fields = useFields();
  const bookings = usePlayerBookings(account!.id);
  const groups = useGroupsHome(account!.id);
  const here = useHere();
  const scheme = useColorScheme();

  // The photo runs under the status bar, so its text is light while Home is on screen.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("light");
      return () => setStatusBarStyle(scheme === "dark" ? "light" : "dark");
    }, [scheme]),
  );

  const list = useMemo(() => nearby(fields.fields ?? [], here.here, area), [fields.fields, here.here, area]);
  const openPitches = (fields.fields ?? []).filter((f) => f.week.length > 0).length;
  const next = bookings.data?.upcoming[0];
  const unpaid = (bookings.data?.upcoming ?? []).filter((b) => b.status === "approved" && b.payment_status !== "paid");
  const needPlayers = (groups.data?.open ?? []).filter((g) => spotsLeft(g) > 0);
  const requests = groups.data?.requests.length ?? 0;
  const startGroup = !!groups.data && !groups.data.myGroup && needPlayers.length === 0;

  const heroSub = !fields.fields
    ? "Every pitch in Addis Ababa, booked by the hour."
    : openPitches
      ? `${openPitches === 1 ? "1 pitch has" : `${openPitches} pitches have`} open hours this week.`
      : `${fields.fields.length} pitches across Addis Ababa, booked by the hour.`;

  const refreshing = fields.refreshing || bookings.refreshing || groups.refreshing;
  const refresh = () => {
    fields.refresh();
    bookings.refresh();
    groups.refresh();
  };

  const place = areaName(area);
  const locationLink =
    here.status === "unknown" ? { label: "Use my location", onPress: here.ask } : { label: "See all", onPress: () => router.navigate("/explore") };

  return (
    <View style={[styles.screen, { backgroundColor: c.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accent} />}>
        <View style={styles.bleed}>
          <HeroCard
            lead="Find your"
            accent="game"
            sub={heroSub}
            onSearch={() => router.push("/search")}
            header={<BrandBar onPhoto right={<PlacePill label={place} onPhoto onPress={() => router.push("/area")} />} />}
          />
        </View>

        {(unpaid.length > 0 || next?.slot || startGroup) && (
          <View style={styles.rows}>
            {unpaid.map((b) => (
              <Row
                key={b.id}
                icon={CircleAlert}
                alert
                title={`Payment due for ${b.field?.name ?? "your booking"}`}
                sub={b.slot ? `${dayLabel(b.slot.date)} at ${hhmm(b.slot.start_time)}, ${formatBirr(b.slot.price)}` : null}
                onPress={() => router.navigate("/matches")}
              />
            ))}
            {next?.slot && (
              <Row
                icon={CalendarDays}
                title={`Next match at ${next.field?.name ?? "your pitch"}`}
                sub={`${dayLabel(next.slot.date)} at ${hhmm(next.slot.start_time)}${next.status === "pending" ? ", waiting for the operator" : ""}`}
                onPress={() => router.navigate("/matches")}
              />
            )}
            {startGroup && (
              <Row
                icon={UsersRound}
                title="Start a group"
                sub="Gather your regulars. This opens the website."
                onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/groups/create`)}
              />
            )}
          </View>
        )}

        <Rise delay={160} style={styles.section}>
          <SectionHead title={here.here && area === "all" ? "Fields near you" : `Fields in ${place}`} action={locationLink} />
          {!fields.fields && !fields.error ? (
            <ActivityIndicator color={c.accentInk} style={styles.loading} />
          ) : fields.error ? (
            <Txt variant="muted">{fields.error}</Txt>
          ) : list.length === 0 ? (
            <View style={[styles.empty, { backgroundColor: c.card }]}>
              <Txt variant="title">No pitches listed in {place} yet</Txt>
              <Pressable onPress={() => setArea("all")} accessibilityRole="button" hitSlop={10}>
                <Txt variant="caption" style={{ color: c.accentInk, fontSize: 13.5 }}>
                  See all of Addis Ababa
                </Txt>
              </Pressable>
            </View>
          ) : (
            list.map(({ field, km }) => <FieldCard key={field.id} field={field} km={km} />)
          )}
          {here.status === "denied" && (
            <Txt variant="caption">Location is off, so pitches are sorted by the place you picked.</Txt>
          )}
        </Rise>

        {(needPlayers.length > 0 || requests > 0) && (
          <View style={styles.section}>
            <SectionHead title="Groups looking for players" action={{ label: "See all", onPress: () => router.navigate("/groups") }} />
            {requests > 0 && (
              <Txt variant="muted">
                {requests === 1 ? "1 request of yours is waiting for an answer." : `${requests} requests of yours are waiting for an answer.`}
              </Txt>
            )}
            {needPlayers.slice(0, 3).map((g) => (
              <GroupCard key={g.id} group={g} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

/** One thing that needs the player: an icon, a line, a detail, and where it leads. */
function Row({ icon: Icon, title, sub, alert, onPress }: { icon: LucideIcon; title: string; sub: string | null; alert?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.notice, { backgroundColor: alert ? c.olive : c.card }, pressed && styles.pressed]}>
      <Icon size={20} color={c.accentInk} strokeWidth={2.2} />
      <View style={styles.flex}>
        <Txt variant="title" numberOfLines={2}>
          {title}
        </Txt>
        {sub && (
          <Txt variant="caption" style={{ color: alert ? c.ink : c.muted }}>
            {sub}
          </Txt>
        )}
      </View>
      <ChevronRight size={18} color={c.muted} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.xl },
  bleed: { marginHorizontal: -space.lg },
  rows: { gap: 10, marginTop: -space.sm },
  section: { gap: 14 },
  notice: { flexDirection: "row", alignItems: "center", gap: space.md, borderRadius: radius.tile, padding: space.lg, minHeight: 64 },
  flex: { flex: 1, gap: 2 },
  pressed: { transform: [{ scale: 0.985 }] },
  loading: { marginVertical: space.xxl },
  empty: { borderRadius: radius.card, padding: space.xl, gap: space.md, alignItems: "flex-start" },
});
