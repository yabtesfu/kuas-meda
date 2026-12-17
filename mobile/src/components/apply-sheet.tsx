import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { applyToGroup } from "@/lib/groups";
import { fonts, radius, space, useColors } from "@/theme";

import { PillButton, Txt } from "./ui";

/** Asks to join a group, with an optional note for the owner. */
export function ApplySheet({
  groupId,
  groupTitle,
  playerId,
  visible,
  onClose,
  onSent,
}: {
  groupId: string;
  groupTitle: string;
  playerId: string;
  visible: boolean;
  onClose: () => void;
  onSent: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (busy) return;
    setError(null);
    onClose();
  };

  const send = async () => {
    setBusy(true);
    setError(null);
    const result = await applyToGroup(groupId, playerId, note);
    setBusy(false);
    if (result) setError(result);
    else {
      setNote("");
      onSent();
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={[styles.backdrop, { backgroundColor: c.scrim }]} onPress={close} accessibilityLabel="Close" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={[styles.sheet, { backgroundColor: c.card, paddingBottom: space.xl + insets.bottom }]}>
          <View style={[styles.grip, { backgroundColor: c.hairline }]} />
          <Txt variant="caption">Ask to join</Txt>
          <Txt variant="title" style={styles.title}>
            {groupTitle}
          </Txt>
          <Txt variant="muted">The owner sees your name, rating and reliability, and decides. Add a note if you like.</Txt>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Position you play, when you're free..."
            placeholderTextColor={c.muted}
            maxLength={300}
            multiline
            style={[styles.input, { color: c.ink, backgroundColor: c.canvas, borderColor: c.hairline }]}
          />
          {error && (
            <Txt variant="muted" style={{ color: c.bad }} accessibilityLiveRegion="polite">
              {error}
            </Txt>
          )}
          <PillButton
            label={busy ? "Sending request" : "Send request"}
            onPress={send}
            disabled={busy}
            icon={busy ? <ActivityIndicator color={c.onButton} /> : undefined}
          />
        </View>
      </KeyboardAvoidingView>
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
    gap: space.md,
  },
  grip: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 6 },
  title: { fontSize: 20, lineHeight: 26 },
  input: {
    minHeight: 90,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.md,
    fontFamily: fonts.regular,
    fontSize: 16,
    textAlignVertical: "top",
  },
});
