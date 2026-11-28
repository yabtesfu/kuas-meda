import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";

import type { Account } from "@/lib/auth";
import { fonts, useColors } from "@/theme";

import { Txt } from "./ui";

/** The avatar, name and handle at the top of both profile tabs. */
export function AccountHead({ account, subtitle }: { account: Account; subtitle: string }) {
  const c = useColors();
  const initials = account.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <View style={styles.head}>
      {account.avatarUrl ? (
        <Image source={account.avatarUrl} style={[styles.avatar, { backgroundColor: c.raised }]} contentFit="cover" />
      ) : (
        <View style={[styles.avatar, styles.initials, { backgroundColor: c.accentTint }]}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 26, color: c.accentInk }}>{initials || "?"}</Text>
        </View>
      )}
      <View style={styles.text}>
        <Txt variant="title" style={styles.name} numberOfLines={2}>
          {account.fullName}
        </Txt>
        <Txt variant="muted">{account.username ? `@${account.username} · ${subtitle}` : subtitle}</Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatar: { width: 72, height: 72, borderRadius: 36 },
  initials: { alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 27 },
});
