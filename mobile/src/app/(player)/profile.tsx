import { Image } from "expo-image";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ChevronRight, Goal, LifeBuoy, LogOut, Settings, ShieldCheck, Star, UserPen, Users, X, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { Avatar } from "@/components/avatar";
import { Rise } from "@/components/rise";
import { confirmSignOut } from "@/components/sign-out";
import { MenuRow, Txt } from "@/components/ui";
import { useAuth, type Account } from "@/lib/auth";
import { usePlayerBookings, type PlayerBooking } from "@/lib/bookings";
import { addDays, dayLabel, dayParts, hhmm, todayInAddis, weekStart } from "@/lib/format";
import { useFriends } from "@/lib/friends";
import { useGroupsHome } from "@/lib/groups";
import { SITE_URL } from "@/lib/supabase";
import { fonts, radius, space, useColors } from "@/theme";

const BALL = require("../../../assets/images/ball-boot.webp");

export default function Profile() {
  const { account } = useAuth();
  if (!account) return null;
  return <PlayerProfile account={account} />;
}

function PlayerProfile({ account }: { account: Account }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { signOut } = useAuth();
  const [menu, setMenu] = useState(false);
  const bookings = usePlayerBookings(account.id);
  const groups = useGroupsHome(account.id);
  const friends = useFriends(account.id);

  const upcoming = bookings.data?.upcoming ?? [];
  const all = [...upcoming, ...(bookings.data?.past ?? [])];
  const played = all.filter((b) => b.status === "completed").length;
  const next = upcoming[0];
  const group = groups.data?.myGroup;
  const refreshing = bookings.refreshing || groups.refreshing || friends.refreshing;
  const refresh = () => {
    bookings.refresh();
    groups.refresh();
    friends.refresh();
  };

  return (
    <View style={[styles.screen, { backgroundColor: c.canvas }]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accent} />}
        showsVerticalScrollIndicator={false}>
        <View style={styles.top}>
          <Pressable
            onPress={() => setMenu(true)}
            accessibilityRole="button"
            accessibilityLabel="Settings"
            style={({ pressed }) => [styles.round, { backgroundColor: c.card, borderColor: c.hairline }, pressed && styles.pressed]}>
            <Settings size={20} color={c.ink} strokeWidth={2.1} />
          </Pressable>
          <Pressable
            onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/profile?edit=1`)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.chip, { backgroundColor: c.card, borderColor: c.hairline }, pressed && styles.pressed]}>
            <UserPen size={16} color={c.accentInk} strokeWidth={2.2} />
            <Txt variant="title" style={styles.chipText}>
              Edit profile
            </Txt>
          </Pressable>
        </View>

        <Rise delay={40} style={styles.identity}>
          <View style={styles.ring}>
            <Svg width={116} height={116} style={StyleSheet.absoluteFill}>
              <Circle cx={58} cy={58} r={55} stroke={c.accent} strokeWidth={2.5} strokeDasharray="9 7" fill="none" />
            </Svg>
            <Avatar name={account.fullName} url={account.avatarUrl} size={96} />
          </View>
          <Text style={[styles.name, { color: c.ink }]} numberOfLines={2}>
            {account.fullName}
          </Text>
          {account.username && <Txt variant="muted">@{account.username}</Txt>}
        </Rise>

        {/* Rating is what other players say; reliability is whether you turn up. They stay apart. */}
        <Rise delay={110} style={styles.stats}>
          <Stat icon={Star} value={account.ratingCount ? account.rating.toFixed(1) : "New"} label="Rating" />
          <View style={[styles.rule, { backgroundColor: c.hairline }]} />
          <Stat icon={ShieldCheck} value={`${Math.round(account.reliability)}%`} label="Reliability" />
          <View style={[styles.rule, { backgroundColor: c.hairline }]} />
          <Stat icon={Goal} value={bookings.data ? String(played) : "…"} label="Games played" />
        </Rise>

        <Rise delay={170}>
          <Week bookings={all} />
        </Rise>

        <Rise delay={230} style={styles.pair}>
          <View style={[styles.card, styles.friends, { backgroundColor: c.card, borderColor: c.hairline }]}>
            <View style={styles.faces}>
              {(friends.data ?? []).slice(0, 3).map((f, i) => (
                <View key={f.id} style={[styles.face, { marginLeft: i ? -14 : 0, borderColor: c.card }]}>
                  <Avatar name={f.full_name} url={f.avatar_url} size={40} />
                </View>
              ))}
              {!friends.data?.length && (
                <View style={[styles.emptyFace, { backgroundColor: c.accentTint }]}>
                  <Users size={20} color={c.accentInk} strokeWidth={2.2} />
                </View>
              )}
            </View>
            <Txt variant="title" style={styles.cardTitle}>
              Friends
            </Txt>
            <Txt variant="caption" style={{ color: c.accentInk }}>
              {friends.data ? (friends.data.length === 1 ? "1 friend" : `${friends.data.length} friends`) : " "}
            </Txt>
          </View>

          <Pressable
            onPress={() => (next ? router.navigate("/matches") : router.navigate("/explore"))}
            accessibilityRole="button"
            style={({ pressed }) => [styles.card, styles.nextGame, { backgroundColor: c.accentTint, borderColor: c.hairline }, pressed && styles.pressed]}>
            <View style={styles.nextText}>
              <Txt variant="title" style={styles.cardTitle}>
                {next ? "Next game" : "No game booked"}
              </Txt>
              <Txt variant="muted" numberOfLines={3}>
                {next?.slot
                  ? `${dayLabel(next.slot.date)} at ${hhmm(next.slot.start_time)}${next.field ? `, ${next.field.name}` : ""}`
                  : "Find a pitch and book an hour."}
              </Txt>
            </View>
            <Image source={BALL} style={styles.ball} contentFit="contain" accessible={false} />
          </Pressable>
        </Rise>

        <Rise delay={290}>
          <Pressable
            onPress={() => (group ? router.push(`/groups/${group.id}`) : router.navigate("/groups"))}
            accessibilityRole="button"
            style={({ pressed }) => [styles.card, styles.group, { backgroundColor: c.card, borderColor: c.hairline }, pressed && styles.pressed]}>
            <View style={styles.groupArt}>
              <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs>
                  <LinearGradient id="groupArt" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0" stopColor="#4ade80" />
                    <Stop offset="1" stopColor="#15803d" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill="url(#groupArt)" />
              </Svg>
              <View>
                <Users size={38} color="#05130b" strokeWidth={2} />
              </View>
            </View>
            <View style={styles.groupText}>
              <Txt variant="title" style={styles.cardTitle} numberOfLines={2}>
                {group ? group.title : "Find a group to play with"}
              </Txt>
              <Txt variant="muted" numberOfLines={2}>
                {group
                  ? `${group.current_players} of ${group.max_players} players${group.field ? ` · ${group.field.name}` : ""}`
                  : "Groups that need players are waiting in the Groups tab."}
              </Txt>
            </View>
            <ChevronRight size={20} color={c.muted} strokeWidth={2} />
          </Pressable>
        </Rise>
      </ScrollView>

      <Modal visible={menu} transparent animationType="slide" onRequestClose={() => setMenu(false)}>
        <Pressable style={[styles.backdrop, { backgroundColor: c.scrim }]} onPress={() => setMenu(false)} accessibilityLabel="Close" />
        <View style={[styles.sheet, { backgroundColor: c.card, paddingBottom: insets.bottom + space.lg }]}>
          <View style={styles.sheetHead}>
            <Txt style={[styles.sheetTitle, { color: c.ink }]}>Settings</Txt>
            <Pressable onPress={() => setMenu(false)} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12}>
              <X size={22} color={c.muted} strokeWidth={2} />
            </Pressable>
          </View>
          <MenuRow
            icon={<LifeBuoy size={20} color={c.accentInk} strokeWidth={2} />}
            label="Help"
            onPress={() => {
              setMenu(false);
              router.push("/support");
            }}
          />
          <MenuRow
            icon={<LogOut size={20} color={c.bad} strokeWidth={2} />}
            label="Log out"
            danger
            onPress={() => {
              setMenu(false);
              confirmSignOut(signOut);
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

function Stat({ icon: Icon, value, label }: { icon: LucideIcon; value: string; label: string }) {
  const c = useColors();
  return (
    <View style={styles.stat}>
      <View style={styles.statTop}>
        <Icon size={18} color={c.accentInk} strokeWidth={2.3} />
        <Text style={[styles.statValue, { color: c.ink }]}>{value}</Text>
      </View>
      <Txt variant="caption">{label}</Txt>
    </View>
  );
}

/** This week, Monday to Sunday, with a dot for each booking: green confirmed, amber waiting, grey played. */
function Week({ bookings }: { bookings: PlayerBooking[] }) {
  const c = useColors();
  const today = todayInAddis();
  const monday = weekStart(today);
  return (
    <View style={styles.week} accessibilityLabel="This week">
      {Array.from({ length: 7 }, (_, i) => {
        const date = addDays(monday, i);
        const { weekday, day } = dayParts(date);
        const games = bookings.filter((b) => b.slot?.date === date && b.status !== "cancelled").slice(0, 3);
        const isToday = date === today;
        return (
          <View
            key={date}
            style={[styles.weekDay, { backgroundColor: c.card, borderColor: isToday ? c.accent : c.hairline }, isToday && styles.today]}>
            <View style={styles.dots}>
              {games.length ? (
                games.map((b) => (
                  <View
                    key={b.id}
                    style={[styles.dot, { backgroundColor: b.status === "approved" ? c.ok : b.status === "pending" ? c.warn : c.neutral }]}
                  />
                ))
              ) : (
                <View style={[styles.dot, { backgroundColor: c.hairline }]} />
              )}
            </View>
            <Txt variant="caption" style={isToday ? { color: c.accentInk } : undefined}>
              {weekday}
            </Txt>
            <Text style={[styles.weekNumber, { color: c.ink }]}>{day}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.xl },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  round: { width: 44, height: 44, borderRadius: radius.pill, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  chip: { flexDirection: "row", alignItems: "center", gap: 7, height: 44, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 16 },
  chipText: { fontSize: 14.5 },
  pressed: { transform: [{ scale: 0.97 }] },
  identity: { alignItems: "center", gap: 4 },
  ring: { width: 116, height: 116, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  name: { fontFamily: fonts.bold, fontSize: 27, lineHeight: 33, letterSpacing: -0.5, textAlign: "center" },
  stats: { flexDirection: "row", alignItems: "center" },
  stat: { flex: 1, alignItems: "center", gap: 4 },
  statTop: { flexDirection: "row", alignItems: "center", gap: 7 },
  statValue: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 26 },
  rule: { width: 1, height: 34 },
  week: { flexDirection: "row", gap: 6 },
  weekDay: { flex: 1, alignItems: "center", gap: 3, borderRadius: 16, borderWidth: 1, paddingVertical: 10 },
  today: { borderWidth: 2 },
  dots: { flexDirection: "row", gap: 3, height: 6, marginBottom: 4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  weekNumber: { fontFamily: fonts.semibold, fontSize: 16 },
  pair: { flexDirection: "row", gap: space.md },
  card: { borderRadius: 24, borderWidth: 1, padding: space.lg },
  cardTitle: { fontSize: 17, lineHeight: 22 },
  friends: { width: "40%", alignItems: "center", gap: 4 },
  faces: { flexDirection: "row", marginBottom: 8 },
  face: { borderWidth: 2.5, borderRadius: 999 },
  emptyFace: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  nextGame: { flex: 1, overflow: "hidden", minHeight: 132 },
  nextText: { gap: 4, paddingRight: 34 },
  ball: { position: "absolute", width: 84, height: 104, right: -14, bottom: -44 },
  group: { flexDirection: "row", alignItems: "center", gap: space.md, padding: 10, paddingRight: space.lg },
  groupArt: { width: 86, height: 86, borderRadius: 18, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  groupText: { flex: 1, gap: 4 },
  backdrop: { flex: 1 },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: space.lg, paddingHorizontal: space.sm },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.md, marginBottom: space.sm },
  sheetTitle: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 26 },
});
