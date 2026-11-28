import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { bookSlot } from "@/lib/booking";
import type { FieldSlot } from "@/lib/fields";
import { dayLabel, formatBirr, hhmm } from "@/lib/format";
import { radius, space, useColors } from "@/theme";

import { PillButton, Txt } from "./ui";

/** Confirms one open hour before the request goes to the field's operator. */
export function BookSheet({
  fieldName,
  slot,
  price,
  players,
  onClose,
  onBooked,
}: {
  fieldName: string;
  slot: FieldSlot | null;
  price: number;
  players: number;
  onClose: () => void;
  onBooked: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (busy) return;
    setError(null);
    onClose();
  };

  const send = async () => {
    if (!slot) return;
    setBusy(true);
    setError(null);
    const result = await bookSlot(slot.id);
    setBusy(false);
    if (result) setError(result);
    else onBooked();
  };

  return (
    <Modal visible={!!slot} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={[styles.backdrop, { backgroundColor: c.scrim }]} onPress={close} accessibilityLabel="Close" />
      {slot && (
        <View style={[styles.sheet, { backgroundColor: c.card, paddingBottom: space.xl + insets.bottom }]}>
          <View style={[styles.grip, { backgroundColor: c.hairline }]} />
          <Txt variant="section">Request this hour</Txt>
          <Txt variant="title" style={styles.field}>
            {fieldName}
          </Txt>
          <Txt variant="muted">
            {dayLabel(slot.date)} · {hhmm(slot.start_time)} to {hhmm(slot.end_time)}
          </Txt>

          <View style={[styles.facts, { borderColor: c.hairline }]}>
            <View style={styles.fact}>
              <Txt variant="caption">Price</Txt>
              <Txt variant="title">{formatBirr(price)}</Txt>
            </View>
            <View style={styles.fact}>
              <Txt variant="caption">Split {players} ways</Txt>
              <Txt variant="title" style={{ color: c.accentInk }}>
                {formatBirr(price / players)} each
              </Txt>
            </View>
          </View>

          <Txt variant="muted">
            The field&apos;s operator confirms your request. Until then the hour is held for you and you can withdraw it
            from Matches.
          </Txt>

          {error && (
            <Txt variant="muted" style={{ color: c.bad }} accessibilityLiveRegion="polite">
              {error}
            </Txt>
          )}

          <PillButton
            label={busy ? "Sending request" : "Send request"}
            onPress={send}
            disabled={busy}
            icon={busy ? <ActivityIndicator color={c.onAccent} /> : undefined}
          />
          <PillButton label="Not now" kind="outline" onPress={close} disabled={busy} />
        </View>
      )}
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
  field: { fontSize: 20, lineHeight: 26 },
  facts: { flexDirection: "row", borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: space.md },
  fact: { flex: 1, gap: 2 },
});
