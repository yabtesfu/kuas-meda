import * as WebBrowser from "expo-web-browser";
import { LayoutDashboard, LifeBuoy, LogOut } from "lucide-react-native";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AccountHead } from "@/components/account-head";
import { confirmSignOut } from "@/components/sign-out";
import { MenuRow } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { SITE_URL } from "@/lib/supabase";
import { radius, space, useColors } from "@/theme";

export default function Account() {
  const c = useColors();
  const { account, signOut } = useAuth();
  if (!account) return null;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.canvas }]} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <AccountHead
          account={account}
          subtitle={account.operatorStatus === "approved" ? "Field operator" : "Field operator, waiting for approval"}
        />
        <View style={[styles.menu, { borderColor: c.hairline }]}>
          <MenuRow
            icon={<LayoutDashboard size={20} color={c.accentInk} strokeWidth={2} />}
            label="Open the full console"
            onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/dashboard/operator`)}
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
  menu: { borderWidth: 1, borderRadius: radius.card, overflow: "hidden" },
  rule: { height: 1, marginLeft: 48 },
});
