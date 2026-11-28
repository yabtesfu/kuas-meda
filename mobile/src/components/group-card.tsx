import { router } from "expo-router";
import { MapPin, Users } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { formatBirr } from "@/lib/format";
import { activeMembers, positionsLine, spotsLeft, type Group } from "@/lib/groups";
import { fonts, radius, space, useColors } from "@/theme";

import { Tag, Txt } from "./ui";

export function skillLabel(level: string) {
  return level === "mixed" ? "All levels" : level.charAt(0).toUpperCase() + level.slice(1);
}

export function GroupCard({ group }: { group: Group }) {
  const c = useColors();
  const left = spotsLeft(group);
  const needs = positionsLine(group);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/groups/${group.id}`)}
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? c.raised : c.card, borderColor: c.hairline }]}>
      <View style={styles.top}>
        <Txt variant="title" style={styles.title} numberOfLines={2}>
          {group.title}
        </Txt>
        <View style={styles.priceBox}>
          <Txt style={[styles.price, { color: c.ink }]}>{formatBirr(group.price_per_player)}</Txt>
          <Txt variant="caption">each</Txt>
        </View>
      </View>
      {group.field && (
        <View style={styles.line}>
          <MapPin size={14} color={c.muted} strokeWidth={2} />
          <Txt variant="muted" numberOfLines={1} style={styles.flex}>
            {[group.field.name, group.field.sub_city].filter(Boolean).join(" · ")}
          </Txt>
        </View>
      )}
      <View style={styles.line}>
        <Users size={14} color={c.muted} strokeWidth={2} />
        <Txt variant="muted">
          {activeMembers(group).length} in · {group.max_players} max
          {group.organizer ? ` · run by ${group.organizer.full_name}` : ""}
        </Txt>
      </View>
      {needs && <Txt variant="caption">Needs {needs}</Txt>}
      <View style={styles.tags}>
        <Tag label={left === 0 ? "Full" : left === 1 ? "1 spot open" : `${left} spots open`} tone={left ? "open" : "none"} />
        <Tag label={skillLabel(group.skill_level)} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.card, padding: space.lg, gap: 6 },
  top: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 17, lineHeight: 22 },
  priceBox: { alignItems: "flex-end" },
  price: { fontFamily: fonts.bold, fontSize: 16 },
  line: { flexDirection: "row", alignItems: "center", gap: 5 },
  flex: { flex: 1 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
});
