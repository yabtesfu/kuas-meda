import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Bell, ChevronLeft, ChevronRight, CircleHelp, FileText, Globe, LogOut, ShieldCheck, UserRound, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/lib/auth";
import { SITE_URL } from "@/lib/supabase";
import { fonts, radius, size, space, useColors } from "@/theme";

const web = (path: string) => () => WebBrowser.openBrowserAsync(`${SITE_URL}${path}`);

export default function Settings() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { signOut } = useAuth();
  const [asking, setAsking] = useState(false);

  return (
    <View style={[styles.screen, { backgroundColor: c.canvas, paddingTop: insets.top + space.sm }]}>
      <View style={styles.bar}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={[styles.round, { backgroundColor: c.card }]}>
          <ChevronLeft size={22} color={c.ink} strokeWidth={2.2} />
        </Pressable>
        <Text style={[styles.title, { color: c.ink }]} accessibilityRole="header">
          Settings
        </Text>
        <View style={styles.round} />
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
        <View style={[styles.group, { backgroundColor: c.card, borderColor: c.hairline }]}>
          <Row icon={UserRound} label="Account" hint="Edit your name, photo and football profile on the website" onPress={web("/profile?edit=1")} />
          <Row icon={Bell} label="Notification settings" onPress={web("/settings")} />
          <Row icon={Globe} label="Language" value="English" />
          <Row icon={ShieldCheck} label="Privacy policy" onPress={web("/privacy")} />
          <Row icon={FileText} label="Terms and conditions" onPress={web("/terms")} />
          <Row icon={CircleHelp} label="Help and questions" onPress={() => router.push("/support")} last />
        </View>

        <Pressable
          onPress={() => setAsking(true)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.group, styles.out, { backgroundColor: `${c.bad}1a`, borderColor: `${c.bad}55` }, pressed && styles.pressed]}>
          <LogOut size={20} color={c.bad} strokeWidth={2.2} />
          <Text style={[styles.label, { color: c.bad }]}>Log out</Text>
          <ChevronRight size={18} color={c.bad} strokeWidth={2.2} />
        </Pressable>
      </ScrollView>

      <Modal visible={asking} transparent animationType="fade" onRequestClose={() => setAsking(false)}>
        <Pressable style={[styles.backdrop, { backgroundColor: c.scrim }]} onPress={() => setAsking(false)} accessibilityLabel="Close" />
        <View style={[styles.dialog, { backgroundColor: c.card, borderColor: c.hairline, marginBottom: insets.bottom + space.lg }]} accessibilityViewIsModal>
          <View style={[styles.dialogIcon, { backgroundColor: `${c.bad}1f` }]}>
            <LogOut size={30} color={c.bad} strokeWidth={2} />
          </View>
          <Text style={[styles.dialogTitle, { color: c.ink }]}>Log out?</Text>
          <Text style={[styles.dialogText, { color: c.muted }]}>You will need to log in again to keep using Kuas Meda.</Text>
          <Pressable
            onPress={() => {
              setAsking(false);
              signOut();
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.action, { backgroundColor: pressed ? c.buttonPressed : c.button }]}>
            <Text style={[styles.actionText, { color: c.onButton }]}>Log out</Text>
          </Pressable>
          <Pressable
            onPress={() => setAsking(false)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.action, { borderWidth: 1.5, borderColor: c.outline }, pressed && { backgroundColor: c.raised }]}>
            <Text style={[styles.actionText, { color: c.ink }]}>Cancel</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

function Row({ icon: Icon, label, hint, value, onPress, last }: { icon: LucideIcon; label: string; hint?: string; value?: string; onPress?: () => void; last?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityHint={hint}
      style={({ pressed }) => [styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.hairline }, pressed && { backgroundColor: c.raised }]}>
      <Icon size={20} color={c.ink} strokeWidth={2} />
      <Text style={[styles.label, { color: c.ink }]}>{label}</Text>
      {value && <Text style={[styles.value, { color: c.muted }]}>{value}</Text>}
      {onPress && <ChevronRight size={18} color={c.muted} strokeWidth={2.2} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.lg },
  round: { width: size.touch, height: size.touch, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: fonts.bold, fontSize: 19 },
  content: { padding: space.lg, gap: space.lg },
  group: { borderRadius: radius.tile, borderWidth: 1, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 56, paddingHorizontal: space.lg },
  label: { flex: 1, fontFamily: fonts.semibold, fontSize: 15.5 },
  value: { fontFamily: fonts.medium, fontSize: 14.5 },
  out: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 56, paddingHorizontal: space.lg },
  pressed: { opacity: 0.8 },
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  dialog: { position: "absolute", left: space.lg, right: space.lg, bottom: 0, borderRadius: radius.card, borderWidth: 1, padding: space.xl, gap: space.md, alignItems: "center" },
  dialogIcon: { width: 68, height: 68, borderRadius: 34, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  dialogTitle: { fontFamily: fonts.bold, fontSize: 21 },
  dialogText: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, textAlign: "center", marginBottom: space.sm },
  action: { alignSelf: "stretch", height: size.button, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  actionText: { fontFamily: fonts.semibold, fontSize: 16 },
});
