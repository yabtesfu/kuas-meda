import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { AtSign, Check, Circle, Lock, Mail, MailCheck, Phone, User } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthHeader } from "@/components/auth-header";
import { Steps } from "@/components/photo-stage";
import { TextField } from "@/components/text-field";
import { PillButton, Txt } from "@/components/ui";
import { MIN_AGE, PASSWORD_RULES, phoneOk, resendConfirmation, signUp, usernameOk } from "@/lib/signup";
import { SITE_URL } from "@/lib/supabase";
import { fonts, radius, space, useColors } from "@/theme";

export default function DetailsStep() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const age = Number(useLocalSearchParams<{ age: string }>().age);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const problems = {
    fullName: fullName.trim().length < 2,
    username: !usernameOk(username),
    email: !/^\S+@\S+\.\S+$/.test(email.trim()),
    phone: !phoneOk(phone),
    password: !PASSWORD_RULES.every((r) => r.test(password)),
  };

  const submit = async () => {
    setTried(true);
    setError(null);
    if (!(age >= MIN_AGE)) return setError("Go back and set your age first.");
    if (problems.fullName) return setError("Enter your full name.");
    if (problems.username) return setError("Pick a username of 3 to 20 letters, numbers, dots or underscores.");
    if (problems.email) return setError("Enter a valid email address.");
    if (problems.phone) return setError("Enter the 9 digits of your mobile number after +251. It starts with 9 or 7.");
    if (problems.password) return setError("Your password doesn't meet every rule yet.");
    if (!agreed) return setError("Agree to the Terms and the Privacy policy to continue.");
    setBusy(true);
    const result = await signUp({ fullName, username, email, phone, password, age });
    setBusy(false);
    if (result) setError(result);
    else setSentTo(email.trim());
  };

  if (sentTo) return <Sent email={sentTo} />;

  return (
    <KeyboardAvoidingView style={[styles.screen, { backgroundColor: c.canvas }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + space.xl }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <AuthHeader title="Create account" lead="Your name and username show on your player card." right={<Steps at={2} />} />

        <View style={styles.form}>
          <TextField
            icon={User}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Full name"
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            invalid={tried && problems.fullName}
          />
          <TextField
            icon={AtSign}
            value={username}
            onChangeText={setUsername}
            placeholder="Username"
            autoComplete="username-new"
            autoCorrect={false}
            invalid={tried && problems.username}
          />
          <TextField
            icon={Mail}
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            invalid={tried && problems.email}
          />
          <TextField
            icon={Phone}
            prefix="+251"
            value={phone}
            onChangeText={(v) => setPhone(v.replace(/\D/g, "").replace(/^0/, "").slice(0, 9))}
            placeholder="9X XXX XXXX"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            invalid={tried && problems.phone}
          />
          <TextField
            icon={Lock}
            secret
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            autoComplete="new-password"
            textContentType="newPassword"
            invalid={tried && problems.password}
          />

          <View style={styles.rules}>
            {PASSWORD_RULES.map((rule) => {
              const ok = rule.test(password);
              return (
                <View key={rule.label} style={styles.rule}>
                  {ok ? <Check size={14} color={c.ok} strokeWidth={3} /> : <Circle size={12} color={c.muted} strokeWidth={2} />}
                  <Txt variant="caption" style={ok ? { color: c.ok } : undefined}>
                    {rule.label}
                  </Txt>
                </View>
              );
            })}
          </View>

          <Pressable
            onPress={() => setAgreed(!agreed)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agreed }}
            style={styles.agree}>
            <View
              style={[
                styles.box,
                { borderColor: agreed ? c.accentInk : c.muted, backgroundColor: agreed ? c.accent : "transparent" },
              ]}>
              {agreed && <Check size={14} color={c.onAccent} strokeWidth={3} />}
            </View>
            <Txt variant="muted" style={styles.agreeText}>
              I agree to the{" "}
              <Txt variant="muted" style={[styles.link, { color: c.accentInk }]} onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/terms`)}>
                Terms
              </Txt>{" "}
              and the{" "}
              <Txt variant="muted" style={[styles.link, { color: c.accentInk }]} onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/privacy`)}>
                Privacy policy
              </Txt>
              .
            </Txt>
          </Pressable>

          {error && (
            <Txt variant="muted" style={{ color: c.bad }} accessibilityLiveRegion="polite">
              {error}
            </Txt>
          )}

          <PillButton
            label={busy ? "Creating your account" : "Create account"}
            onPress={busy ? () => {} : submit}
            icon={busy ? <ActivityIndicator color={c.onButton} /> : undefined}
          />
          <Pressable onPress={() => router.replace("/login")} accessibilityRole="link" style={styles.center}>
            <Txt variant="muted">
              Already have an account? <Txt variant="muted" style={[styles.link, { color: c.accentInk }]}>Log in</Txt>
            </Txt>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Sent({ email }: { email: string }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [resent, setResent] = useState<"idle" | "sent" | "failed">("idle");
  return (
    <View style={[styles.screen, { backgroundColor: c.canvas, paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.sent}>
        <View style={[styles.sentIcon, { backgroundColor: c.accentTint }]}>
          <MailCheck size={30} color={c.accentInk} strokeWidth={2} />
        </View>
        <Txt variant="display">Check your email</Txt>
        <Txt variant="body" style={{ color: c.muted }}>
          We sent a link to {email}. Open it to confirm your address, then come back and log in.
        </Txt>
        <Txt variant="muted">
          {resent === "sent"
            ? "Sent again. It can take a minute, and it may land in spam."
            : resent === "failed"
              ? "We couldn't send it again. Wait a minute and try once more."
              : "Nothing yet? Check your spam folder first."}
        </Txt>
      </View>
      <View style={styles.sentActions}>
        <PillButton label="Go to log in" onPress={() => router.replace("/login")} />
        <PillButton
          label="Send the link again"
          kind="outline"
          onPress={async () => setResent((await resendConfirmation(email)) ? "sent" : "failed")}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  form: { paddingHorizontal: space.lg, gap: space.md, marginTop: space.lg },
  rules: { flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 6, paddingHorizontal: 6 },
  rule: { flexDirection: "row", alignItems: "center", gap: 5 },
  agree: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6 },
  box: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  agreeText: { flex: 1 },
  link: { fontFamily: fonts.semibold },
  center: { alignSelf: "center", paddingVertical: 6 },
  sent: { flex: 1, paddingHorizontal: space.lg, gap: space.md },
  sentIcon: { width: 60, height: 60, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  sentActions: { paddingHorizontal: space.lg, gap: space.md },
});
