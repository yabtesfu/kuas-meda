import { router, useCanGoBack } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ChevronLeft, ChevronRight, Mail } from "lucide-react-native";
import type { ReactNode } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Txt } from "@/components/ui";
import { SITE_URL } from "@/lib/supabase";
import { radius, space, useColors } from "@/theme";

const EMAIL = "ethiookuasmeda@gmail.com";

// Brand marks lucide lacks, drawn as the website draws them (components/social-links.tsx).
function Brand({ children, color }: { children: ReactNode; color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </Svg>
  );
}

const CHANNELS = [
  {
    name: "WhatsApp",
    detail: "+251 95 135 3153",
    url: "https://wa.me/251951353153",
    icon: (c: string) => (
      <Brand color={c}>
        <Path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.3l-4.5 1.2z" />
        <Path d="M9.3 8.3c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .6.4l.8 1.8c.1.2.1.4 0 .6l-.5.7c-.1.2-.2.3 0 .6a6 6 0 0 0 3 2.6c.2.1.4.1.5-.1l.7-.8c.2-.2.4-.2.6-.1l1.8.9c.3.1.4.2.4.4a2.2 2.2 0 0 1-1.6 2.1c-.5.1-1.1.2-3-.6a9.6 9.6 0 0 1-4.3-3.9c-.9-1.6-.8-2.6-.2-3.6z" />
      </Brand>
    ),
  },
  {
    name: "Telegram",
    detail: "@Kuas_med",
    url: "https://t.me/Kuas_med",
    icon: (c: string) => (
      <Brand color={c}>
        <Path d="M21.5 3.5L2.8 10.7c-1 .4-1 1.1 0 1.4l4.7 1.5 1.8 5.6c.2.6.5.7 1 .4l2.6-2.1 4.9 3.6c.9.5 1.5.2 1.7-.8l3-14.3c.3-1.3-.4-1.8-1.5-1.3z" />
        <Path d="M7.5 13.6l9.6-6" />
      </Brand>
    ),
  },
  {
    name: "Email",
    detail: EMAIL,
    url: `mailto:${EMAIL}`,
    icon: (c: string) => <Mail size={20} color={c} strokeWidth={2} />,
  },
  {
    name: "Instagram",
    detail: "@ethiookuasmeda",
    url: "https://www.instagram.com/ethiookuasmeda/",
    icon: (c: string) => (
      <Brand color={c}>
        <Rect x="3" y="3" width="18" height="18" rx="5" />
        <Circle cx="12" cy="12" r="4" />
        <Circle cx="17.5" cy="6.5" r="0.8" fill={c} stroke="none" />
      </Brand>
    ),
  },
  {
    name: "Facebook",
    detail: "Kuas Meda",
    url: "https://web.facebook.com/profile.php?id=61595717963267",
    icon: (c: string) => (
      <Brand color={c}>
        <Path d="M14 8.5V6.8c0-1 .6-1.8 1.8-1.8H18V2h-2.8C12.4 2 11 3.9 11 6.4V8.5H8.5V12H11v10h3V12h2.6l.5-3.5H14z" />
      </Brand>
    ),
  },
];

const QUESTIONS = [
  {
    q: "The confirmation email didn't arrive",
    a: "Check your spam folder. If it isn't there after ten minutes, message us with the address you signed up with.",
  },
  {
    q: "I forgot my password",
    a: "Reset it on the website. The new password works in the app straight away.",
    action: { label: "Reset your password", url: `${SITE_URL}/forgot-password` },
  },
  {
    q: "I run a pitch. How do I list it?",
    a: "The Kuas Meda team sets up every field operator account. Message us and we'll add your pitch.",
  },
];

export default function Support() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const canGoBack = useCanGoBack();

  return (
    <ScrollView
      style={{ backgroundColor: c.canvas }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 4, paddingBottom: insets.bottom + space.xl }]}
      showsVerticalScrollIndicator={false}>
      <Pressable
        onPress={() => (canGoBack ? router.back() : router.replace("/welcome"))}
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={12}
        style={styles.back}>
        <ChevronLeft size={26} color={c.ink} strokeWidth={2.2} />
      </Pressable>

      <View style={styles.head}>
        <Txt variant="display">How can we help?</Txt>
        <Txt variant="body" style={{ color: c.muted }}>
          We reply within one business day, Monday to Saturday, 8:00 to 20:00.
        </Txt>
      </View>

      <View style={styles.block}>
        <Txt variant="section">Message us</Txt>
        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.hairline }]}>
          {CHANNELS.map((ch, i) => (
            <Pressable
              key={ch.name}
              onPress={() => Linking.openURL(ch.url)}
              accessibilityRole="link"
              accessibilityLabel={`${ch.name}, ${ch.detail}`}
              style={({ pressed }) => [
                styles.row,
                i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.hairline },
                pressed && { backgroundColor: c.raised },
              ]}>
              <View style={[styles.icon, { backgroundColor: c.accentTint }]}>{ch.icon(c.accentInk)}</View>
              <View style={styles.rowText}>
                <Txt variant="title">{ch.name}</Txt>
                <Txt variant="muted" numberOfLines={1}>
                  {ch.detail}
                </Txt>
              </View>
              <ChevronRight size={18} color={c.muted} strokeWidth={2} />
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.block}>
        <Txt variant="section">Common questions</Txt>
        {QUESTIONS.map((item) => (
          <View key={item.q} style={[styles.card, styles.answer, { backgroundColor: c.card, borderColor: c.hairline }]}>
            <Txt variant="title">{item.q}</Txt>
            <Txt variant="body" style={{ color: c.muted }}>
              {item.a}
            </Txt>
            {item.action && (
              <Pressable onPress={() => WebBrowser.openBrowserAsync(item.action.url)} accessibilityRole="link" hitSlop={8}>
                <Txt variant="title" style={{ color: c.accentInk }}>
                  {item.action.label}
                </Txt>
              </Pressable>
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.xl },
  back: { alignSelf: "flex-start", paddingVertical: 6 },
  head: { gap: space.sm },
  block: { gap: space.sm },
  card: { borderWidth: 1, borderRadius: radius.card, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.md, paddingVertical: 14 },
  icon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, gap: 2 },
  answer: { padding: space.lg, gap: space.sm },
});
