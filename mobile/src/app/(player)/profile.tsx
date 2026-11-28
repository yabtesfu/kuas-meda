import * as WebBrowser from "expo-web-browser";
import { LifeBuoy, LogOut, UserPen } from "lucide-react-native";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AccountHead } from "@/components/account-head";
import { confirmSignOut } from "@/components/sign-out";
import { MenuRow, Txt } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { SITE_URL } from "@/lib/supabase";
import { fonts, radius, space, useColors } from "@/theme";

export default function Profile() {
  const c = useColors();
  const { account, signOut } = useAuth();
  if (!account) return null;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.canvas }]} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <AccountHead account={account} subtitle="Player" />

        {/* Rating is what other players say; reliability is whether you turn up. They stay apart. */}
        <View style={styles.stats}>
          <View style={[styles.stat, { backgroundColor: c.card, borderColor: c.hairline }]}>
            <Txt variant="section">Rating</Txt>
            <Txt style={[styles.figure, { color: c.ink }]}>
              {account.ratingCount > 0 ? account.rating.toFixed(1) : "New"}
            </Txt>
            <Txt variant="caption">
              {account.ratingCount === 0
                ? "No ratings yet"
                : account.ratingCount === 1
                  ? "From 1 player"
                  : `From ${account.ratingCount} players`}
            </Txt>
          </View>
          <View style={[styles.stat, { backgroundColor: c.card, borderColor: c.hairline }]}>
            <Txt variant="section">Reliability</Txt>
            <Txt style={[styles.figure, { color: c.ink }]}>{Math.round(account.reliability)}%</Txt>
            <Txt variant="caption">Shows up when accepted</Txt>
          </View>
        </View>

        <View style={[styles.menu, { borderColor: c.hairline }]}>
          <MenuRow
            icon={<UserPen size={20} color={c.accentInk} strokeWidth={2} />}
            label="Edit profile"
            onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/profile?edit=1`)}
          />
          <View style={[styles.rule, { backgroundColor: c.hairline }]} />
          <MenuRow
            icon={<LifeBuoy size={20} color={c.accentInk} strokeWidth={2} />}
            label="Support"
            onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/support`)}
          />
          <View style={[styles.rule, { backgroundColor: c.hairline }]} />
          <MenuRow
            icon={<LogOut size={20} color={c.bad} strokeWidth={2} />}
            label="Log out"
            danger
            onPress={() => confirmSignOut(signOut)}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.lg, gap: space.xl },
  stats: { flexDirection: "row", gap: space.md },
  stat: { flex: 1, borderWidth: 1, borderRadius: radius.card, padding: space.lg, gap: 4 },
  figure: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 36 },
  menu: { borderWidth: 1, borderRadius: radius.card, overflow: "hidden" },
  rule: { height: 1, marginLeft: 48 },
});
