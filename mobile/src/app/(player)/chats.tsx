import { Image } from "expo-image";
import { router } from "expo-router";
import { Search, Users } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { BrandBar } from "@/components/brand";
import { Txt } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { messageText, useConversations, type Conversation } from "@/lib/chat";
import { chatTime } from "@/lib/format";
import { photoUrl } from "@/lib/supabase";
import { fonts, radius, space, useColors } from "@/theme";

type Kind = "direct" | "group";

export default function Chats() {
  const c = useColors();
  const { account } = useAuth();
  const me = account!.id;
  const { data, error, refreshing, refresh } = useConversations(me);
  const [kind, setKind] = useState<Kind>("direct");
  const [query, setQuery] = useState("");

  const unread = (k: Kind) => (data ?? []).filter((x) => x.kind === k).reduce((n, x) => n + x.unread, 0);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter((x) => x.kind === kind && (!q || x.title.toLowerCase().includes(q)));
  }, [data, kind, query]);

  return (
    <View style={[styles.screen, { backgroundColor: c.canvas }]}>
      <FlatList
        data={shown}
        keyExtractor={(x) => x.id}
        renderItem={({ item }) => <ChatRow chat={item} me={me} />}
        ItemSeparatorComponent={() => <View style={[styles.rule, { backgroundColor: c.hairline }]} />}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accentInk} />}
        ListHeaderComponent={
          <View style={styles.head}>
            <View style={styles.bleed}>
              <BrandBar />
            </View>
            <Txt variant="display">Chats</Txt>
            <View style={[styles.segment, { backgroundColor: c.card }]} accessibilityRole="tablist">
              {(["direct", "group"] as Kind[]).map((k) => {
                const on = kind === k;
                const n = unread(k);
                return (
                  <Pressable
                    key={k}
                    onPress={() => setKind(k)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${k === "direct" ? "Messages" : "Groups"}${n ? `, ${n} unread` : ""}`}
                    style={[styles.seg, on && { backgroundColor: c.button }]}>
                    <Text style={[styles.segText, { color: on ? c.onButton : c.muted }]}>{k === "direct" ? "Messages" : "Groups"}</Text>
                    {n > 0 && !on && <View style={[styles.dot, { backgroundColor: c.accentInk }]} />}
                  </Pressable>
                );
              })}
            </View>
            <View style={[styles.search, { backgroundColor: c.card, borderColor: c.outline }]}>
              <Search size={18} color={c.muted} strokeWidth={2} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search conversations"
                placeholderTextColor={c.muted}
                autoCorrect={false}
                accessibilityLabel="Search conversations"
                style={[styles.input, { color: c.ink }]}
              />
            </View>
          </View>
        }
        ListEmptyComponent={
          !data && !error ? (
            <ActivityIndicator color={c.accentInk} style={styles.loading} />
          ) : (
            <Txt variant="muted" style={styles.empty}>
              {error ??
                (query.trim()
                  ? "No conversation by that name."
                  : kind === "direct"
                    ? "No messages yet. Friends and the organizers of groups you apply to can write to you here."
                    : "Your group's chat shows here once you join one.")}
            </Txt>
          )
        }
      />
    </View>
  );
}

function ChatRow({ chat, me }: { chat: Conversation; me: string }) {
  const c = useColors();
  const last = chat.last;
  const preview = last ? `${last.sender_id === me ? "You: " : ""}${messageText(last)}` : chat.kind === "group" ? "Say hello to the squad" : "No messages yet";
  return (
    <Pressable
      onPress={() => router.push(`/chat/${chat.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${chat.title}. ${preview}${chat.unread ? `. ${chat.unread} unread` : ""}`}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      {chat.kind === "group" ? (
        chat.photo ? (
          <Image source={photoUrl(chat.photo, 256)} style={[styles.photo, { backgroundColor: c.raised }]} contentFit="cover" />
        ) : (
          <View style={[styles.photo, styles.center, { backgroundColor: c.accentTint }]}>
            <Users size={24} color={c.accentInk} strokeWidth={2} />
          </View>
        )
      ) : (
        <Avatar name={chat.title} url={chat.photo} size={54} />
      )}
      <View style={styles.body}>
        <View style={styles.line}>
          <Text style={[styles.title, { color: c.ink }]} numberOfLines={1}>
            {chat.title}
          </Text>
          <Text style={[styles.time, { color: chat.unread ? c.accentInk : c.muted }]}>{chatTime(last?.created_at ?? chat.lastAt)}</Text>
        </View>
        <View style={styles.line}>
          <Text style={[styles.preview, { color: chat.unread ? c.ink : c.muted }]} numberOfLines={1}>
            {preview}
          </Text>
          {chat.unread > 0 && (
            <View style={[styles.badge, { backgroundColor: c.button }]}>
              <Text style={[styles.badgeText, { color: c.onButton }]}>{chat.unread > 99 ? "99+" : chat.unread}</Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl },
  head: { gap: space.lg, paddingBottom: space.sm },
  bleed: { marginHorizontal: -space.lg },
  segment: { flexDirection: "row", borderRadius: radius.pill, padding: 4 },
  seg: { flex: 1, height: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 },
  segText: { fontFamily: fonts.semibold, fontSize: 15 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, height: 50, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 16 },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 16, height: "100%" },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14 },
  photo: { width: 54, height: 54, borderRadius: 27 },
  center: { alignItems: "center", justifyContent: "center" },
  body: { flex: 1, gap: 4 },
  line: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 16.5 },
  time: { fontFamily: fonts.medium, fontSize: 12.5 },
  preview: { flex: 1, fontFamily: fonts.regular, fontSize: 14 },
  badge: { minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 7, alignItems: "center", justifyContent: "center" },
  badgeText: { fontFamily: fonts.bold, fontSize: 12.5 },
  rule: { height: StyleSheet.hairlineWidth, marginLeft: 68 },
  loading: { marginTop: 48 },
  empty: { textAlign: "center", marginTop: space.xl, paddingHorizontal: space.lg },
});
