import { router, useCanGoBack } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ChevronLeft, Eye, EyeOff, Lock, Mail } from "lucide-react-native";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PillButton, Txt } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { SITE_URL } from "@/lib/supabase";
import { fonts, radius, space, useColors } from "@/theme";

export default function Login() {
  const c = useColors();
  const canGoBack = useCanGoBack();
  const { signIn, notice } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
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
  const field = [styles.field, { backgroundColor: c.card, borderColor: c.hairline }];

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.canvas }]}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {canGoBack && (
            <Pressable onPress={() => router.back()} accessibilityRole="button" style={styles.back}>
              <ChevronLeft size={20} color={c.accentInk} strokeWidth={2.2} />
              <Txt variant="title" style={{ color: c.accentInk }}>
                Back
              </Txt>
            </Pressable>
          )}

          <View style={styles.head}>
            <Txt variant="display">Log in</Txt>
            <Txt variant="muted">Book pitches, join groups and track your games.</Txt>
          </View>

          <View style={styles.form}>
            <View style={field}>
              <Mail size={18} color={c.muted} strokeWidth={2} />
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Email"
                placeholderTextColor={c.muted}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="username"
                returnKeyType="next"
                style={[styles.input, { color: c.ink }]}
              />
            </View>
            <View style={field}>
              <Lock size={18} color={c.muted} strokeWidth={2} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Password"
                placeholderTextColor={c.muted}
                secureTextEntry={!show}
                autoCapitalize="none"
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={submit}
                style={[styles.input, { color: c.ink }]}
              />
              <Pressable
                onPress={() => setShow(!show)}
                accessibilityRole="button"
                accessibilityLabel={show ? "Hide password" : "Show password"}
                hitSlop={10}>
                {show ? (
                  <EyeOff size={18} color={c.muted} strokeWidth={2} />
                ) : (
                  <Eye size={18} color={c.muted} strokeWidth={2} />
                )}
              </Pressable>
            </View>

            {message && (
              <Txt variant="muted" style={{ color: error ? c.bad : c.ink }} accessibilityLiveRegion="polite">
                {message}
              </Txt>
            )}

            <PillButton
              label={busy ? "Logging in" : "Log in"}
              onPress={busy ? () => {} : submit}
              icon={busy ? <ActivityIndicator color={c.onAccent} /> : undefined}
            />

            <Pressable
              onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/forgot-password`)}
              accessibilityRole="link"
              style={styles.link}>
              <Txt style={{ fontFamily: fonts.semibold, color: c.accentInk }}>Forgot your password?</Txt>
            </Pressable>
          </View>

          <Pressable
            onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/signup`)}
            accessibilityRole="link"
            style={styles.link}>
            <Txt variant="muted">
              New to Kuas Meda?{" "}
              <Txt variant="muted" style={{ fontFamily: fonts.semibold, color: c.accentInk }}>
                Create an account
              </Txt>
            </Txt>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, padding: space.lg, gap: space.xl },
  back: { flexDirection: "row", alignItems: "center", gap: 2, alignSelf: "flex-start", paddingVertical: 4 },
  head: { gap: space.sm, marginTop: space.lg },
  form: { gap: space.md },
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 52,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 18,
  },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 16, height: "100%" },
  link: { alignSelf: "center", paddingVertical: 6 },
});
