import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SITE_URL } from "@/lib/supabase";
import { fonts, radius, useColors } from "@/theme";

import { PillButton, Txt } from "./ui";

// Sign up opens the website until the app has its own sign up screen.
export function GuestSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const signUp = () => {
    onClose();
    WebBrowser.openBrowserAsync(`${SITE_URL}/signup`);
  };
  const logIn = () => {
    onClose();
    router.push("/login");
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: c.scrim }]} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: c.card, paddingBottom: 24 + insets.bottom }]}>
        <View style={[styles.grip, { backgroundColor: c.hairline }]} />
        <Txt variant="title" style={styles.heading}>
          Book a pitch, fill a group and split the price fairly
        </Txt>
        <PillButton label="Get started" onPress={signUp} />
        <Pressable onPress={logIn} accessibilityRole="link" style={styles.login}>
          <Txt variant="muted">
            Already have an account?{" "}
            <Txt variant="muted" style={{ fontFamily: fonts.semibold, color: c.accentInk }}>
              Log in
            </Txt>
          </Txt>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  sheet: {
    borderTopLeftRadius: radius.card + 6,
    borderTopRightRadius: radius.card + 6,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 16,
  },
  grip: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 6 },
  heading: { fontSize: 19, lineHeight: 25, textAlign: "center", marginHorizontal: 12 },
  login: { alignSelf: "center", paddingVertical: 6 },
});
