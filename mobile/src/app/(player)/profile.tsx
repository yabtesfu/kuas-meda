import { Image } from "expo-image";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Goal,
  Layers,
  Menu,
  ShieldCheck,
  Star,
  Trophy,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react-native";
import { useMemo, useState, type ReactNode } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { BrandMark } from "@/components/brand";
import { Txt } from "@/components/ui";
import { achievementsFor, isDone, progress, type Achievement } from "@/lib/achievements";
import { useAuth, type Account } from "@/lib/auth";
import { addDays, dayLabel, formatBirr, todayInAddis, weekStart } from "@/lib/format";
import { useFriends } from "@/lib/friends";
import { useGroupsHome } from "@/lib/groups";
import { hoursBetween, usePlayerRecord, type PlayerRecord } from "@/lib/record";
import { SITE_URL } from "@/lib/supabase";
import { displayCase, fonts, photo, radius, space, type, useColors, type Colors } from "@/theme";

const COVER = require("../../../assets/images/hero/running.webp");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
type Tab = "overview" | "progress" | "achievements";

export default function Profile() {
  const { account } = useAuth();
  if (!account) return null;
  return <PlayerProfile account={account} />;
}

function PlayerProfile({ account }: { account: Account }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>("progress");
  const record = usePlayerRecord(account.id);
  const groups = useGroupsHome(account.id);
  const friends = useFriends(account.id);

  const r = record.data;
  const badges = useMemo(() => (r ? achievementsFor(r, account.rating) : []), [r, account.rating]);
  const played = r ? r.matches.filter((m) => m.status === "attended").length : 0;
  const fieldsBooked = r ? new Set(r.bookings.filter((b) => b.status !== "cancelled").map((b) => b.fieldId)).size : 0;
  const earned = badges.filter(isDone).length;

  const refreshing = record.refreshing || groups.refreshing || friends.refreshing;
  const refresh = () => {
    record.refresh();
    groups.refresh();
    friends.refresh();
  };

  return (
    <View style={[styles.screen, { backgroundColor: c.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accentInk} />}
        showsVerticalScrollIndicator={false}>
        <View style={{ height: 250 + insets.top }}>
          <Image source={COVER} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ top: "40%", left: "50%" }} accessible={false} />
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
            <Defs>
              <LinearGradient id="profileCover" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={photo.night} stopOpacity={0.55} />
                <Stop offset="0.55" stopColor={c.canvas} stopOpacity={0.55} />
                <Stop offset="1" stopColor={c.canvas} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#profileCover)" />
          </Svg>
          <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
            <View style={styles.round} />
            <View style={styles.brand} accessible accessibilityRole="header" accessibilityLabel="Kuas Meda">
              <BrandMark size={28} id="profileMark" />
              <Text style={styles.brandWord}>{displayCase("Kuas Meda")}</Text>
            </View>
            <Pressable
              onPress={() => router.push("/settings")}
              accessibilityRole="button"
              accessibilityLabel="Settings"
              style={({ pressed }) => [styles.round, { backgroundColor: photo.glass }, pressed && styles.pressed]}>
              <Menu size={21} color={photo.ink} strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>

        <View style={styles.identity}>
          <View style={[styles.avatarRing, { borderColor: c.accentInk, backgroundColor: c.card }]}>
            {account.avatarUrl ? (
              <Image source={account.avatarUrl} style={styles.avatar} contentFit="cover" />
            ) : (
              <Text style={[styles.initials, { color: c.accentInk }]}>{initials(account.fullName)}</Text>
            )}
          </View>
          <View style={styles.who}>
            <Text style={[styles.name, { color: c.ink }]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
              {displayCase(account.fullName)}
            </Text>
            <View style={[styles.role, { borderColor: c.accentInk }]}>
              <Text style={[styles.roleText, { color: c.accentInk }]}>Player</Text>
            </View>
            <View style={styles.rating}>
              <Star size={16} color={c.warn} fill={account.ratingCount ? c.warn : "transparent"} strokeWidth={2} />
              <Txt variant="caption" style={styles.ratingText}>
                {account.ratingCount
                  ? `${account.rating.toFixed(1)} (${account.ratingCount} ${account.ratingCount === 1 ? "rating" : "ratings"})`
                  : "No ratings yet"}
              </Txt>
            </View>
          </View>
        </View>

        <View style={styles.stats}>
          <Stat icon={Goal} value={played} label="Matches played" />
          <Stat icon={CalendarDays} value={fieldsBooked} label="Fields booked" />
          <Stat icon={Trophy} value={earned} label="Badges earned" lit onPress={() => setTab("achievements")} />
        </View>

        <View style={[styles.tabs, { backgroundColor: c.card }]} accessibilityRole="tablist">
          {(["overview", "progress", "achievements"] as Tab[]).map((t) => {
            const on = tab === t;
            return (
              <Pressable
                key={t}
                onPress={() => setTab(t)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[styles.tab, on && { backgroundColor: c.button }]}>
                <Text style={[styles.tabText, { color: on ? c.onButton : c.muted }]}>{t[0].toUpperCase() + t.slice(1)}</Text>
              </Pressable>
            );
          })}
        </View>

        {!r ? (
          <Txt variant="muted" style={styles.wait}>
            {record.error ?? "Loading your record"}
          </Txt>
        ) : tab === "progress" ? (
          <Progress record={r} badges={badges} reliability={account.reliability} groups={r.activeGroups} onAllBadges={() => setTab("achievements")} />
        ) : tab === "achievements" ? (
          <Badges badges={badges} />
        ) : (
          <Overview record={r} group={groups.data?.myGroup ?? null} friends={friends.data?.length ?? 0} />
        )}
      </ScrollView>
    </View>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

function Stat({ icon: Icon, value, label, lit, onPress }: { icon: LucideIcon; value: number; label: string; lit?: boolean; onPress?: () => void }) {
  const c = useColors();
  const ink = lit ? c.onButton : c.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${value} ${label.toLowerCase()}`}
      style={({ pressed }) => [styles.stat, { backgroundColor: lit ? c.button : c.card }, pressed && styles.pressed]}>
      <View style={styles.statTop}>
        <Icon size={20} color={lit ? c.onButton : c.accentInk} strokeWidth={2.2} />
        <Text style={[styles.statValue, { color: ink }]}>{value}</Text>
      </View>
      <Text style={[styles.statLabel, { color: lit ? c.onButton : c.muted }]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.card, borderColor: c.hairline }, style]}>{children}</View>;
}

const kindColor = (c: Colors) => ({ game: c.accentInk, booking: c.warn, event: c.info });

function Progress({
  record,
  badges,
  reliability,
  groups,
  onAllBadges,
}: {
  record: PlayerRecord;
  badges: Achievement[];
  reliability: number;
  groups: number;
  onAllBadges: () => void;
}) {
  const c = useColors();
  const today = todayInAddis();
  const [month, setMonth] = useState(today.slice(0, 7));
  const colors = kindColor(c);

  const inMonth = (d: string) => d.startsWith(month);
  const games = record.matches.filter((m) => inMonth(m.date));
  const bookings = record.bookings.filter((b) => b.status !== "cancelled" && inMonth(b.date));
  const events = record.events.filter((e) => inMonth(e.date));
  const hours =
    games.filter((g) => g.status === "attended").reduce((h, g) => h + hoursBetween(g.start, g.end), 0) +
    bookings.filter((b) => b.status === "completed").reduce((h, b) => h + hoursBetween(b.start, b.end), 0);
  const hoursText = hours % 1 ? hours.toFixed(1) : String(hours);

  // Weeks in a row, up to this one or the last, with a game played or a booking completed.
  const streak = useMemo(() => {
    const weeks = new Set([
      ...record.matches.filter((m) => m.status === "attended").map((m) => weekStart(m.date)),
      ...record.bookings.filter((b) => b.status === "completed").map((b) => weekStart(b.date)),
    ]);
    let at = weekStart(today);
    if (!weeks.has(at)) at = addDays(at, -7);
    let n = 0;
    while (weeks.has(at)) {
      n += 1;
      at = addDays(at, -7);
    }
    return n;
  }, [record, today]);

  const kindOn = (date: string): "game" | "booking" | "event" | null =>
    games.some((g) => g.date === date) ? "game" : bookings.some((b) => b.date === date) ? "booking" : events.some((e) => e.date === date) ? "event" : null;

  const [y, m] = month.split("-").map(Number);
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const last = `${month}-${String(daysIn).padStart(2, "0")}`;
  const cells: string[] = [];
  for (let d = weekStart(`${month}-01`); d <= last || cells.length % 7; d = addDays(d, 1)) cells.push(d);
  const shift = (by: number) => setMonth(new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7));

  const due = record.unpaidDues[0];
  const bookingDue = record.bookings.find((b) => b.status === "approved" && b.paymentStatus === "unpaid" && b.date >= today);
  const recent = [...badges].sort((a, b) => Number(isDone(b)) - Number(isDone(a)) || progress(b) - progress(a)).slice(0, 4);

  return (
    <View style={styles.panel}>
      <Card>
        <View style={styles.monthHead}>
          <Pressable onPress={() => shift(-1)} accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={6} style={styles.monthArrow}>
            <ChevronLeft size={22} color={c.ink} strokeWidth={2.2} />
          </Pressable>
          <Text style={[styles.monthTitle, { color: c.ink }]} accessibilityRole="header">
            {MONTHS[m - 1]} {y}
          </Text>
          <Pressable onPress={() => shift(1)} accessibilityRole="button" accessibilityLabel="Next month" hitSlop={6} style={styles.monthArrow}>
            <ChevronRight size={22} color={c.ink} strokeWidth={2.2} />
          </Pressable>
        </View>
        <View style={styles.monthStats}>
          <MiniStat icon={CalendarDays} value={String(games.length)} label="Games this month" />
          <MiniStat icon={Layers} value={String(bookings.length)} label="Bookings this month" />
          <MiniStat icon={Clock} value={hoursText} label="Hours played" />
        </View>
        <View style={styles.weekRow}>
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <Text key={i} style={[styles.weekDay, { color: c.muted }]}>
              {d}
            </Text>
          ))}
        </View>
        <View style={styles.grid}>
          {cells.map((d) => {
            const kind = kindOn(d);
            const out = !d.startsWith(month);
            const isToday = d === today;
            const tone = kind ? colors[kind] : null;
            return (
              <View key={d} style={styles.cell} accessible={!!kind} accessibilityLabel={kind ? `${dayLabel(d)}, ${kind}` : undefined}>
                <View
                  style={[
                    styles.dayDot,
                    {
                      backgroundColor: tone ? `${tone}2e` : out ? "transparent" : c.raised,
                      borderColor: tone ?? (isToday ? c.accentInk : "transparent"),
                    },
                    isToday && styles.today,
                  ]}>
                  <Text style={[styles.dayNum, { color: out ? c.outline : c.ink }]}>{+d.slice(8)}</Text>
                </View>
              </View>
            );
          })}
        </View>
        <View style={[styles.legend, { borderTopColor: c.hairline }]}>
          <Legend color={colors.game} label={`Game (${games.length})`} />
          <Legend color={colors.booking} label={`Booking (${bookings.length})`} />
          <Legend color={colors.event} label={`Event (${events.length})`} />
        </View>
      </Card>

      {(due || bookingDue) && (
        <Card style={[styles.due, { borderColor: c.warn }]}>
          <Wallet size={26} color={c.ink} strokeWidth={2} />
          <View style={styles.flex}>
            <Text style={[styles.dueTitle, { color: c.ink }]}>Payment due</Text>
            <Txt variant="caption" numberOfLines={2}>
              {due
                ? `Group: ${due.groupTitle}, ${MONTHS[+due.period.slice(5, 7) - 1]} dues`
                : `${bookingDue!.fieldName}, ${dayLabel(bookingDue!.date)} at ${bookingDue!.start}`}
            </Txt>
          </View>
          <View style={styles.dueRight}>
            <Text style={[styles.dueAmount, { color: c.ink }]}>{formatBirr(due ? due.amount : bookingDue!.price)}</Text>
            <Pressable
              onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/dashboard/player/payments`)}
              accessibilityRole="button"
              accessibilityHint="Opens the website's payments"
              style={({ pressed }) => [styles.pay, { backgroundColor: pressed ? c.buttonPressed : c.button }]}>
              <Text style={[styles.payText, { color: c.onButton }]}>Pay now</Text>
            </Pressable>
          </View>
        </Card>
      )}

      <Card>
        <View style={styles.rowBetween}>
          <Text style={[styles.cardTitle, { color: c.ink }]}>Reliability</Text>
          <Text style={[styles.pct, { color: c.accentInk }]}>{Math.round(reliability)}%</Text>
        </View>
        <View style={[styles.track, { backgroundColor: c.raised }]} accessibilityLabel={`Reliability ${Math.round(reliability)} percent`}>
          <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, reliability))}%`, backgroundColor: c.accent }]} />
        </View>
        <View style={styles.tiles}>
          <Tile icon={Clock} value={`${hoursText} h`} label="Played this month" />
          <Tile icon={Users} value={String(groups)} label={groups === 1 ? "Group" : "Groups"} />
          <Tile icon={Zap} value={String(streak)} label={streak === 1 ? "Week in a row" : "Weeks in a row"} />
        </View>
      </Card>

      <Card>
        <View style={styles.rowBetween}>
          <Text style={[styles.cardTitle, { color: c.ink }]}>Achievements</Text>
          <Pressable onPress={onAllBadges} accessibilityRole="button" hitSlop={10}>
            <Text style={[styles.link, { color: c.accentInk }]}>See all</Text>
          </Pressable>
        </View>
        <View style={styles.recent}>
          {recent.map((a) => (
            <BadgeTile key={a.key} badge={a} compact />
          ))}
        </View>
      </Card>
    </View>
  );
}

function MiniStat({ icon: Icon, value, label }: { icon: LucideIcon; value: string; label: string }) {
  const c = useColors();
  return (
    <View style={styles.mini}>
      <Icon size={18} color={c.accentInk} strokeWidth={2.2} />
      <Text style={[styles.miniValue, { color: c.ink }]}>{value}</Text>
      <Text style={[styles.miniLabel, { color: c.muted }]} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  const c = useColors();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: `${color}2e`, borderColor: color }]} />
      <Text style={[styles.legendText, { color: c.ink }]}>{label}</Text>
    </View>
  );
}

function Tile({ icon: Icon, value, label }: { icon: LucideIcon; value: string; label: string }) {
  const c = useColors();
  return (
    <View style={[styles.tile, { backgroundColor: c.raised }]}>
      <Icon size={20} color={c.accentInk} strokeWidth={2.1} />
      <Text style={[styles.tileValue, { color: c.ink }]}>{value}</Text>
      <Text style={[styles.tileLabel, { color: c.muted }]} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

function BadgeTile({ badge, compact }: { badge: Achievement; compact?: boolean }) {
  const c = useColors();
  const done = isDone(badge);
  return (
    <View
      style={[compact ? styles.badgeCompact : styles.badge, { backgroundColor: c.raised }]}
      accessible
      accessibilityLabel={`${badge.title}, ${badge.desc}, ${done ? "earned" : `${badge.count ?? Math.floor(badge.current)} of ${badge.target}`}`}>
      <Image source={badge.image} style={[compact ? styles.badgeImgSmall : styles.badgeImg, !done && styles.locked]} contentFit="contain" />
      <Text style={[styles.badgeTitle, { color: c.ink }]} numberOfLines={2}>
        {badge.title}
      </Text>
      <Text style={[styles.badgeDesc, { color: c.muted }]} numberOfLines={compact ? 2 : 3}>
        {badge.desc}
      </Text>
      {!compact && (
        <View style={[styles.track, styles.badgeTrack, { backgroundColor: c.canvas }]}>
          <View style={[styles.fill, { width: `${progress(badge) * 100}%`, backgroundColor: done ? c.accent : c.outline }]} />
        </View>
      )}
    </View>
  );
}

function Badges({ badges }: { badges: Achievement[] }) {
  const sorted = [...badges].sort((a, b) => Number(isDone(b)) - Number(isDone(a)) || progress(b) - progress(a));
  return (
    <View style={[styles.panel, styles.badgeGrid]}>
      {sorted.map((a) => (
        <BadgeTile key={a.key} badge={a} />
      ))}
    </View>
  );
}

function Overview({ record, group, friends }: { record: PlayerRecord; group: { id: string; title: string } | null; friends: number }) {
  const today = todayInAddis();
  const nextBooking = record.bookings
    .filter((b) => (b.status === "pending" || b.status === "approved") && b.date >= today)
    .sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`))[0];
  const nextMatch = record.matches.filter((m) => m.status === "upcoming" && m.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  return (
    <View style={styles.panel}>
      <Line
        icon={CalendarPlus}
        title={nextBooking ? `Next booking at ${nextBooking.fieldName}` : "No hour booked yet"}
        sub={
          nextBooking
            ? `${dayLabel(nextBooking.date)} at ${nextBooking.start}${nextBooking.status === "pending" ? ", waiting for the operator" : ""}`
            : "Find a pitch and book an hour."
        }
        onPress={() => router.navigate(nextBooking ? "/matches" : "/explore")}
      />
      <Line
        icon={Goal}
        title={nextMatch ? `${nextMatch.title} plays next` : "No group match coming up"}
        sub={nextMatch ? `${dayLabel(nextMatch.date)} at ${nextMatch.start}, ${nextMatch.fieldName}` : "Matches your group schedules show here."}
        onPress={() => (nextMatch ? router.push(`/groups/${nextMatch.groupId}`) : router.navigate("/groups"))}
      />
      <Line
        icon={Users}
        title={group ? group.title : "Find a group to play with"}
        sub={group ? "Your group" : "Groups that need players are waiting."}
        onPress={() => (group ? router.push(`/groups/${group.id}`) : router.navigate("/groups"))}
      />
      <Line
        icon={ShieldCheck}
        title={friends === 1 ? "1 friend" : `${friends} friends`}
        sub="Friends you can message"
        onPress={() => router.navigate("/chats")}
      />
    </View>
  );
}

function Line({ icon: Icon, title, sub, onPress }: { icon: LucideIcon; title: string; sub: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.line, { backgroundColor: c.card, borderColor: c.hairline }, pressed && styles.pressed]}>
      <View style={[styles.lineIcon, { backgroundColor: c.accentTint }]}>
        <Icon size={20} color={c.accentInk} strokeWidth={2.2} />
      </View>
      <View style={styles.flex}>
        <Txt variant="title" numberOfLines={1}>
          {title}
        </Txt>
        <Txt variant="caption" numberOfLines={2}>
          {sub}
        </Txt>
      </View>
      <ChevronRight size={18} color={c.muted} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingBottom: space.xxl },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.lg },
  round: { width: 44, height: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  brand: { flexDirection: "row", alignItems: "center", gap: 8 },
  brandWord: { ...type.display, fontSize: 24, lineHeight: 32, color: photo.ink, letterSpacing: 0.4 },
  pressed: { transform: [{ scale: 0.97 }] },
  identity: { flexDirection: "row", alignItems: "center", gap: space.lg, paddingHorizontal: space.lg, marginTop: -150 },
  avatarRing: { width: 112, height: 112, borderRadius: 26, borderWidth: 3, padding: 3, alignItems: "center", justifyContent: "center" },
  avatar: { width: "100%", height: "100%", borderRadius: 21 },
  initials: { fontFamily: fonts.bold, fontSize: 38 },
  who: { flex: 1, gap: 6 },
  name: { ...type.display, fontSize: 32, lineHeight: 40 },
  role: { alignSelf: "flex-start", borderWidth: 1.5, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 3 },
  roleText: { fontFamily: fonts.semibold, fontSize: 13 },
  rating: { flexDirection: "row", alignItems: "center", gap: 6 },
  ratingText: { fontSize: 14 },
  stats: { flexDirection: "row", gap: 10, paddingHorizontal: space.lg, marginTop: space.xl },
  stat: { flex: 1, borderRadius: radius.tile, padding: 12, gap: 4 },
  statTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  statValue: { ...type.figure, fontSize: 30, lineHeight: 38 },
  statLabel: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 16 },
  tabs: { flexDirection: "row", marginHorizontal: space.lg, marginTop: space.lg, borderRadius: radius.pill, padding: 4 },
  tab: { flex: 1, height: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  tabText: { fontFamily: fonts.semibold, fontSize: 15 },
  wait: { textAlign: "center", marginTop: space.xl },
  panel: { paddingHorizontal: space.lg, marginTop: space.lg, gap: space.md },
  card: { borderRadius: radius.card - 6, borderWidth: 1, padding: space.lg, gap: space.md },
  monthHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  monthArrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  monthTitle: { fontFamily: fonts.bold, fontSize: 19 },
  monthStats: { flexDirection: "row", gap: 8 },
  mini: { flex: 1, gap: 2 },
  miniValue: { ...type.figure, fontSize: 28, lineHeight: 36 },
  miniLabel: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 15 },
  weekRow: { flexDirection: "row" },
  weekDay: { flex: 1, textAlign: "center", fontFamily: fonts.semibold, fontSize: 13 },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 8 },
  cell: { width: `${100 / 7}%`, alignItems: "center" },
  dayDot: { width: 38, height: 32, borderRadius: radius.pill, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  today: { borderWidth: 2.5 },
  dayNum: { fontFamily: fonts.semibold, fontSize: 14 },
  legend: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 8, borderTopWidth: 1, paddingTop: space.md },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
  legendText: { fontFamily: fonts.medium, fontSize: 13 },
  due: { flexDirection: "row", alignItems: "center", gap: space.md },
  dueTitle: { fontFamily: fonts.bold, fontSize: 17 },
  dueRight: { alignItems: "flex-end", gap: 6 },
  dueAmount: { ...type.figure, fontSize: 26, lineHeight: 34 },
  pay: { borderRadius: radius.pill, paddingHorizontal: 18, height: 44, alignItems: "center", justifyContent: "center" },
  payText: { fontFamily: fonts.semibold, fontSize: 15 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { fontFamily: fonts.bold, fontSize: 17 },
  pct: { ...type.figure, fontSize: 26, lineHeight: 34 },
  track: { height: 10, borderRadius: 5, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 5 },
  tiles: { flexDirection: "row", gap: 8 },
  tile: { flex: 1, borderRadius: radius.chip, padding: 10, gap: 2 },
  tileValue: { fontFamily: fonts.bold, fontSize: 18 },
  tileLabel: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 15 },
  link: { fontFamily: fonts.semibold, fontSize: 14 },
  recent: { flexDirection: "row", gap: 8 },
  badgeCompact: { flex: 1, borderRadius: radius.chip, padding: 8, alignItems: "center", gap: 4 },
  badgeImgSmall: { width: 52, height: 52 },
  badge: { width: "48%", borderRadius: radius.tile, padding: 14, alignItems: "center", gap: 6 },
  badgeGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  badgeImg: { width: 72, height: 72 },
  locked: { opacity: 0.35 },
  badgeTitle: { fontFamily: fonts.bold, fontSize: 13.5, textAlign: "center" },
  badgeDesc: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, textAlign: "center" },
  badgeTrack: { alignSelf: "stretch", height: 6, marginTop: 4 },
  line: { flexDirection: "row", alignItems: "center", gap: space.md, borderRadius: radius.tile, borderWidth: 1, padding: space.md, minHeight: 68 },
  lineIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1, gap: 2 },
});
