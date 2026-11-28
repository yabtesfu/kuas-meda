import { StyleSheet, View } from "react-native";

import type { Account } from "@/lib/auth";
import { fonts } from "@/theme";

import { Avatar } from "./avatar";
import { Txt } from "./ui";

/** The avatar, name and handle at the top of both profile tabs. */
export function AccountHead({ account, subtitle }: { account: Account; subtitle: string }) {
  return (
    <View style={styles.head}>
      <Avatar name={account.fullName} url={account.avatarUrl} size={72} />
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
  text: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 27 },
});
