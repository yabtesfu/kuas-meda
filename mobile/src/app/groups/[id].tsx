import { router, useLocalSearchParams } from "expo-router";
import { CalendarDays, ChevronLeft, MapPin } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { ApplySheet } from "@/components/apply-sheet";
import { Avatar } from "@/components/avatar";
import { skillLabel } from "@/components/group-card";
import { PillButton, Tag, Txt } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { dayLabel, formatBirr, hhmm } from "@/lib/format";
import {
  activeMembers,
  positionsLine,
  respondToApplication,
  spotsLeft,
  useGroup,
  withdrawApplication,
  type Application,
} from "@/lib/groups";
import { fonts, radius, space, useColors } from "@/theme";

const ROLE_LABEL: Record<string, string> = { captain: "Owner", admin: "Admin" };

export default function GroupScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { account } = useAuth();
  const { data, error, refreshing, refresh } = useGroup(id, account!.id);
  const [applying, setApplying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const back = () => (router.canGoBack() ? router.back() : router.replace("/groups"));

  if (data === undefined && !error) {
    return (
      <View style={[styles.center, { backgroundColor: c.canvas }]}>
        <ActivityIndicator color={c.accent} />
      </View>
    );
  }

  if (!data) {
    return (
      <View style={[styles.center, { backgroundColor: c.canvas, gap: space.lg, padding: space.xl }]}>
        <Txt variant="title" style={{ textAlign: "center" }}>
          {error ?? "This group is no longer listed."}
        </Txt>
        <PillButton label="Back to groups" kind="outline" onPress={back} />
      </View>
    );
  }

  const { group, next, role, application, waiting } = data;
  const members = activeMembers(group);
  const left = spotsLeft(group);
  const needs = positionsLine(group);
  const manager = role === "captain" || role === "admin";

  const withdraw = async () => {
    if (!application) return;
    setBusy(true);
    setActionError(await withdrawApplication(application.id));
    setBusy(false);
    refresh();
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.canvas }]} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 120 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accent} />}>
        <Pressable onPress={back} accessibilityRole="button" style={styles.back}>
          <ChevronLeft size={20} color={c.accentInk} strokeWidth={2.2} />
          <Txt variant="title" style={{ color: c.accentInk }}>
            Groups
          </Txt>
        </Pressable>

        <View style={styles.head}>
          <Txt style={[styles.title, { color: c.ink }]}>{group.title}</Txt>
          {group.organizer && <Txt variant="muted">Run by {group.organizer.full_name}</Txt>}
          <View style={styles.tags}>
            <Tag label={left === 0 ? "Full" : left === 1 ? "1 spot open" : `${left} spots open`} tone={left ? "open" : "none"} />
            <Tag label={skillLabel(group.skill_level)} />
          </View>
        </View>

        <View style={[styles.facts, { backgroundColor: c.card, borderColor: c.hairline }]}>
          <View style={styles.fact}>
            <Txt variant="caption">Each player pays</Txt>
            <Txt style={[styles.figure, { color: c.accentInk }]}>{formatBirr(group.price_per_player)}</Txt>
          </View>
          <View style={[styles.divider, { backgroundColor: c.hairline }]} />
          <View style={styles.fact}>
            <Txt variant="caption">Players</Txt>
            <Txt style={[styles.figure, { color: c.ink }]}>
              {members.length} of {group.max_players}
            </Txt>
          </View>
        </View>

        {group.field && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/fields/${group.field!.id}`)}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
            <MapPin size={18} color={c.accentInk} strokeWidth={2} />
            <View style={styles.flex}>
              <Txt variant="title">{group.field.name}</Txt>
              <Txt variant="caption">{group.field.sub_city ?? "Home field"}</Txt>
            </View>
          </Pressable>
        )}

        {next && (
          <View style={styles.row}>
            <CalendarDays size={18} color={c.accentInk} strokeWidth={2} />
            <View style={styles.flex}>
              <Txt variant="title">Next match · {dayLabel(next.date)}</Txt>
              <Txt variant="caption">
                {hhmm(next.start_time)} to {hhmm(next.end_time)}
                {next.field_name ? ` · ${next.field_name}` : ""}
              </Txt>
            </View>
          </View>
        )}

        {needs && (
          <View style={styles.block}>
            <Txt variant="section">Looking for</Txt>
            <Txt>{needs}</Txt>
          </View>
        )}

        {!!group.description?.trim() && (
          <View style={styles.block}>
            <Txt variant="section">About</Txt>
            <Txt>{group.description}</Txt>
          </View>
        )}

        {manager && (
          <View style={styles.block}>
            <Txt variant="section">{waiting.length ? `Requests · ${waiting.length}` : "Requests"}</Txt>
            {waiting.length === 0 ? (
              <Txt variant="muted">No one is waiting for an answer.</Txt>
            ) : (
              waiting.map((a) => <RequestRow key={a.id} application={a} onAnswered={refresh} />)
            )}
          </View>
        )}

        <View style={styles.block}>
          <Txt variant="section">{`Players · ${members.length}`}</Txt>
          {members.map((m) => (
            <View key={m.id} style={styles.member}>
              <Avatar name={m.player?.full_name ?? "?"} url={m.player?.avatar_url ?? null} size={36} />
              <View style={styles.flex}>
                <Txt variant="title" numberOfLines={1}>
                  {m.player?.full_name ?? "Player"}
                  {m.player?.id === account!.id ? " (you)" : ""}
                </Txt>
                {m.player?.username && <Txt variant="caption">@{m.player.username}</Txt>}
              </View>
              {ROLE_LABEL[m.role_in_group] && <Tag label={ROLE_LABEL[m.role_in_group]} />}
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.bar, { backgroundColor: c.card, borderColor: c.hairline, paddingBottom: space.md + insets.bottom }]}>
        {actionError && (
          <Txt variant="caption" style={{ color: c.bad }}>
            {actionError}
          </Txt>
        )}
        {role ? (
          <Txt variant="title" style={styles.barText}>
            {manager ? "You run this group" : "You're in this group"}
          </Txt>
        ) : application?.status === "pending" ? (
          <View style={styles.barRow}>
            <View style={styles.flex}>
              <Txt variant="title">Request sent</Txt>
              <Txt variant="caption">The owner decides.</Txt>
            </View>
            <PillButton label={busy ? "Withdrawing" : "Withdraw"} kind="outline" small onPress={withdraw} disabled={busy} />
          </View>
        ) : application && application.status !== "withdrawn" ? (
          <Txt variant="title" style={styles.barText}>
            {application.status === "accepted" ? "You were accepted earlier" : "Not accepted this time"}
          </Txt>
        ) : (
          <PillButton
            label={left === 0 ? "Group is full" : group.status !== "recruiting" ? "Not taking players" : "Ask to join"}
            onPress={() => setApplying(true)}
            disabled={left === 0 || group.status !== "recruiting"}
          />
        )}
      </View>

      <ApplySheet
        groupId={group.id}
        groupTitle={group.title}
        playerId={account!.id}
        visible={applying}
        onClose={() => setApplying(false)}
        onSent={() => {
          setApplying(false);
          refresh();
        }}
      />
    </SafeAreaView>
  );
}

function RequestRow({ application, onAnswered }: { application: Application; onAnswered: () => void }) {
  const c = useColors();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const p = application.player;

  const answer = async (accept: boolean) => {
    setBusy(true);
    const result = await respondToApplication(application.id, accept);
    setBusy(false);
    setError(result);
    if (!result) onAnswered();
  };

  return (
    <View style={[styles.request, { backgroundColor: c.card, borderColor: c.hairline }]}>
      <View style={styles.member}>
        <Avatar name={p?.full_name ?? "?"} url={p?.avatar_url ?? null} size={40} />
        <View style={styles.flex}>
          <Txt variant="title" numberOfLines={1}>
            {p?.full_name ?? "Player"}
          </Txt>
          <Txt variant="caption">
            {[
              p?.rating_count ? `${Number(p.rating).toFixed(1)} rating` : "No ratings yet",
              `${Math.round(Number(p?.reliability_score ?? 100))}% reliable`,
            ].join(" · ")}
          </Txt>
        </View>
      </View>
      {!!application.message?.trim() && <Txt variant="muted">&ldquo;{application.message.trim()}&rdquo;</Txt>}
      {error && (
        <Txt variant="caption" style={{ color: c.bad }}>
          {error}
        </Txt>
      )}
      <View style={styles.answers}>
        <PillButton label="Accept" small onPress={() => answer(true)} disabled={busy} style={styles.flex} />
        <PillButton label="Decline" small kind="outline" onPress={() => answer(false)} disabled={busy} style={styles.flex} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { padding: space.lg, gap: space.lg },
  back: { flexDirection: "row", alignItems: "center", gap: 2, alignSelf: "flex-start", paddingVertical: 4 },
  head: { gap: space.xs },
  title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32 },
  tags: { flexDirection: "row", gap: 6, marginTop: 4 },
  facts: { flexDirection: "row", borderWidth: 1, borderRadius: radius.card, padding: space.lg },
  fact: { flex: 1, gap: 4 },
  figure: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28 },
  divider: { width: 1, marginHorizontal: space.lg },
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  flex: { flex: 1, gap: 2 },
  block: { gap: space.sm },
  member: { flexDirection: "row", alignItems: "center", gap: space.md },
  request: { borderWidth: 1, borderRadius: radius.card, padding: space.lg, gap: space.sm },
  answers: { flexDirection: "row", gap: space.sm },
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: 1,
  },
  barRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  barText: { textAlign: "center", paddingVertical: space.sm },
});
