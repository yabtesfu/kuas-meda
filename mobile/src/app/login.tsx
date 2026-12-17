import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Lock, Mail } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthHeader } from "@/components/auth-header";
import { TextField } from "@/components/text-field";
import { PillButton, Txt } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { SITE_URL } from "@/lib/supabase";
import { fonts, photo, space, useColors } from "@/theme";

export default function Login() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { signIn, notice } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await signIn(email, password);
    setBusy(false);
    if (result) setError(result);
    else router.replace("/");
  };

  const message = error ?? notice;

  return (
    <KeyboardAvoidingView style={[styles.screen, { backgroundColor: c.canvas }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + space.xl }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <AuthHeader
          title="Log in"
          lead="Book pitches, join groups and track your games."
          right={
            <Pressable onPress={() => router.push("/support")} accessibilityRole="button" hitSlop={12}>
              <Text style={styles.help}>Help</Text>
            </Pressable>
          }
        />

        <View style={styles.form}>
          <TextField
            icon={Mail}
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="username"
            returnKeyType="next"
          />
          <TextField
            icon={Lock}
            secret
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submit}
          />

          {message && (
            <Txt variant="muted" style={{ color: error ? c.bad : c.ink }} accessibilityLiveRegion="polite">
              {message}
            </Txt>
          )}

          <PillButton
            label={busy ? "Logging in" : "Log in"}
            onPress={busy ? () => {} : submit}
            icon={busy ? <ActivityIndicator color={c.onButton} /> : undefined}
          />

          <Pressable
            onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/forgot-password`)}
            accessibilityRole="link"
            style={styles.link}>
            <Txt style={{ fontFamily: fonts.semibold, color: c.accentInk }}>Forgot your password?</Txt>
          </Pressable>
        </View>

        <Pressable onPress={() => router.replace("/signup")} accessibilityRole="link" style={[styles.link, styles.foot]}>
          <Txt variant="muted">
            New to Kuas Meda?{" "}
            <Txt variant="muted" style={{ fontFamily: fonts.semibold, color: c.accentInk }}>
              Create an account
            </Txt>
          </Txt>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  form: { paddingHorizontal: space.lg, gap: space.md, marginTop: space.lg },
  help: { fontFamily: fonts.semibold, fontSize: 15, color: photo.ink },
  link: { alignSelf: "center", paddingVertical: 6 },
  foot: { marginTop: "auto", paddingTop: space.xl },
});
