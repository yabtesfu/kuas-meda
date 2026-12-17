import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft, SendHorizontal, Users } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/avatar";
import { Txt } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { messageText, sendMessage, useChat, type Message } from "@/lib/chat";
import { addisMoment, dayLabel } from "@/lib/format";
import { photoUrl } from "@/lib/supabase";
import { fonts, radius, size, space, useColors } from "@/theme";

export default function ChatScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { account } = useAuth();
  const me = account!.id;
  const { chat, messages, error, add } = useChat(id, me);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const names = useMemo(() => new Map((chat?.members ?? []).map((p) => [p.id, p])), [chat]);
  const newestFirst = useMemo(() => [...messages].reverse(), [messages]);
  const back = () => (router.canGoBack() ? router.back() : router.navigate("/chats"));

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setFailed(null);
    const result = await sendMessage(id, me, body);
    setSending(false);
    // The draft stays when sending fails, so nothing typed is lost.
    if (typeof result === "string") return setFailed(result);
    add(result);
    setDraft("");
  };

  if (chat === undefined && !error)
    return (
      <View style={[styles.center, { backgroundColor: c.canvas }]}>
        <ActivityIndicator color={c.accentInk} />
      </View>
    );
  if (!chat)
    return (
      <View style={[styles.center, { backgroundColor: c.canvas, padding: space.xl, gap: space.lg }]}>
        <Txt variant="title" style={{ textAlign: "center" }}>
          {error ?? "This chat isn't open to you."}
        </Txt>
        <Pressable onPress={back} accessibilityRole="button" hitSlop={10}>
          <Txt variant="title" style={{ color: c.accentInk }}>
            Back to chats
          </Txt>
        </Pressable>
      </View>
    );

  const group = chat.kind === "group";

  return (
    <KeyboardAvoidingView style={[styles.screen, { backgroundColor: c.canvas }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[styles.head, { paddingTop: insets.top + space.sm, borderBottomColor: c.hairline }]}>
        <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back" style={[styles.round, { backgroundColor: c.card }]}>
          <ChevronLeft size={22} color={c.ink} strokeWidth={2.2} />
        </Pressable>
        {group ? (
          chat.photo ? (
            <Image source={photoUrl(chat.photo, 256)} style={styles.headPhoto} contentFit="cover" />
          ) : (
            <View style={[styles.headPhoto, styles.centerRow, { backgroundColor: c.accentTint }]}>
              <Users size={20} color={c.accentInk} strokeWidth={2} />
            </View>
          )
        ) : (
          <Avatar name={chat.title} url={chat.photo} size={44} />
        )}
        <Pressable
          style={styles.headText}
          disabled={!group || !chat.groupId}
          onPress={() => chat.groupId && router.push(`/groups/${chat.groupId}`)}
          accessibilityRole={group ? "link" : "header"}>
          <Text style={[styles.headTitle, { color: c.ink }]} numberOfLines={1}>
            {chat.title}
          </Text>
          <Text style={[styles.headSub, { color: c.muted }]}>{group ? `${chat.members.length} members` : "Direct message"}</Text>
        </Pressable>
      </View>

      <FlatList
        data={newestFirst}
        inverted
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.list}
        keyboardDismissMode="interactive"
        renderItem={({ item, index }) => {
          const older = newestFirst[index + 1];
          const day = addisMoment(item.created_at).day;
          const newDay = !older || addisMoment(older.created_at).day !== day;
          const showName = group && item.sender_id !== me && (newDay || older?.sender_id !== item.sender_id);
          return (
            <View>
              {newDay && (
                <View style={[styles.dayPill, { backgroundColor: c.card }]}>
                  <Text style={[styles.dayText, { color: c.muted }]}>{dayLabel(day)}</Text>
                </View>
              )}
              <Bubble message={item} mine={item.sender_id === me} name={showName ? (names.get(item.sender_id ?? "")?.full_name ?? "Player") : null} avatar={group && item.sender_id !== me ? names.get(item.sender_id ?? "") : undefined} showAvatar={!!showName} />
            </View>
          );
        }}
        ListEmptyComponent={
          <Txt variant="muted" style={styles.none}>
            {group ? "No messages yet. Say hello to the squad." : "No messages yet. Say hello."}
          </Txt>
        }
      />

      {failed && (
        <Text style={[styles.failed, { color: c.bad }]} accessibilityLiveRegion="polite">
          {failed}
        </Text>
      )}
      <View style={[styles.compose, { paddingBottom: Math.max(insets.bottom, space.md), borderTopColor: c.hairline }]}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Type a message"
          placeholderTextColor={c.muted}
          multiline
          maxLength={2000}
          accessibilityLabel="Message"
          style={[styles.input, { backgroundColor: c.card, borderColor: c.outline, color: c.ink }]}
        />
        <Pressable
          onPress={send}
          disabled={!draft.trim() || sending}
          accessibilityRole="button"
          accessibilityLabel="Send"
          style={({ pressed }) => [styles.send, { backgroundColor: draft.trim() ? (pressed ? c.buttonPressed : c.button) : c.disabled }]}>
          {sending ? <ActivityIndicator color={c.onButton} /> : <SendHorizontal size={20} color={draft.trim() ? c.onButton : c.muted} strokeWidth={2.2} />}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({
  message,
  mine,
  name,
  avatar,
  showAvatar,
}: {
  message: Message;
  mine: boolean;
  name: string | null;
  avatar?: { full_name: string; avatar_url: string | null };
  showAvatar: boolean;
}) {
  const c = useColors();
  const time = addisMoment(message.created_at).time;
  if (message.kind !== "text")
    return (
      <View style={[styles.event, { backgroundColor: c.accentTint }]}>
        <Text style={[styles.eventText, { color: c.ink }]}>{messageText(message)}</Text>
        <Text style={[styles.stamp, { color: c.muted }]}>{time}</Text>
      </View>
    );
  return (
    <View style={[styles.msgRow, mine && styles.mineRow]}>
      {avatar !== undefined && <View style={styles.avatarSlot}>{showAvatar && <Avatar name={avatar.full_name} url={avatar.avatar_url} size={30} />}</View>}
      <View style={[styles.bubble, mine ? { backgroundColor: c.button, borderBottomRightRadius: 6 } : { backgroundColor: c.card, borderBottomLeftRadius: 6 }]}>
        {name && <Text style={[styles.sender, { color: c.accentInk }]}>{name}</Text>}
        <Text style={[styles.body, { color: mine ? c.onButton : c.ink }]}>{message.body}</Text>
        <Text style={[styles.stamp, styles.right, { color: mine ? c.onButton : c.muted }, mine && { opacity: 0.75 }]}>{time}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  centerRow: { alignItems: "center", justifyContent: "center" },
  head: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  round: { width: size.touch, height: size.touch, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  headPhoto: { width: 44, height: 44, borderRadius: 22 },
  headText: { flex: 1, gap: 2 },
  headTitle: { fontFamily: fonts.bold, fontSize: 17 },
  headSub: { fontFamily: fonts.medium, fontSize: 13 },
  list: { padding: space.lg, gap: 8 },
  none: { textAlign: "center", marginTop: space.xl, transform: [{ scaleY: -1 }] },
  dayPill: { alignSelf: "center", borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 5, marginVertical: space.sm },
  dayText: { fontFamily: fonts.semibold, fontSize: 12.5 },
  msgRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, maxWidth: "86%" },
  mineRow: { alignSelf: "flex-end" },
  avatarSlot: { width: 30 },
  bubble: { borderRadius: 18, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 7, flexShrink: 1 },
  sender: { fontFamily: fonts.bold, fontSize: 13, marginBottom: 2 },
  body: { fontFamily: fonts.regular, fontSize: 15.5, lineHeight: 21 },
  stamp: { fontFamily: fonts.medium, fontSize: 11.5, marginTop: 3 },
  right: { alignSelf: "flex-end" },
  event: { alignSelf: "center", maxWidth: "90%", borderRadius: radius.tile, paddingHorizontal: 14, paddingVertical: 8, alignItems: "center" },
  eventText: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 19, textAlign: "center" },
  failed: { fontFamily: fonts.medium, fontSize: 13.5, paddingHorizontal: space.lg, paddingBottom: 4 },
  compose: { flexDirection: "row", alignItems: "flex-end", gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, minHeight: 46, maxHeight: 130, borderRadius: 23, borderWidth: 1, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontFamily: fonts.regular, fontSize: 15.5 },
  send: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
});
