import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PillButton, StatusPill, Txt } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { cancelBooking } from "@/lib/booking";
import { usePlayerBookings, type PlayerBooking } from "@/lib/bookings";
import { dayLabel, formatBirr, hhmm } from "@/lib/format";
import { fonts, radius, space, useColors } from "@/theme";

export default function Matches() {
  const c = useColors();
  const { account } = useAuth();
  const { data, error, refreshing, refresh } = usePlayerBookings(account!.id);

  const sections = data
    ? [
        { title: "Upcoming", data: data.upcoming },
        { title: "Past", data: data.past },
      ].filter((s) => s.data.length > 0)
    : [];

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: c.canvas }]}
      edges={["top"]}
    >
      <SectionList
        sections={sections}
        keyExtractor={(b) => b.id}
        contentContainerStyle={styles.content}
        stickySectionHeadersEnabled={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={c.accent}
          />
        }
        ListHeaderComponent={
          <Txt variant="display" style={styles.title}>
            Matches
          </Txt>
        }
        renderSectionHeader={({ section }) => (
          <Txt variant="section" style={styles.section}>
            {section.title}
          </Txt>
        )}
        renderItem={({ item }) => (
          <BookingRow booking={item} onChanged={refresh} />
        )}
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        ListEmptyComponent={
          !data && !error ? (
            <ActivityIndicator color={c.accent} style={styles.loading} />
          ) : (
            <View style={styles.empty}>
              <Txt variant="title">{error ?? "No games booked yet"}</Txt>
              {!error && (
                <>
                  <Txt variant="muted" style={styles.center}>
                    Book a field and your games show up here, with their time
                    and status.
                  </Txt>
                  <PillButton
                    label="Browse fields"
                    onPress={() => router.navigate("/explore")}
                  />
                </>
              )}
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

function BookingRow({
  booking,
  onChanged,
}: {
  booking: PlayerBooking;
  onChanged: () => void;
}) {
  const c = useColors();
  const { field, slot } = booking;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const withdrawable =
    booking.status === "pending" && booking.payment_status === "unpaid";

  const withdraw = async () => {
    setBusy(true);
    const result = await cancelBooking(booking.id);
    setBusy(false);
    setError(result);
    if (!result) onChanged();
  };
  const confirmWithdraw = () => {
    if (Platform.OS === "web") return withdraw();
    Alert.alert(
      "Withdraw this request?",
      "The hour goes back on the field's open list.",
      [
        { text: "Keep it", style: "cancel" },
        { text: "Withdraw", style: "destructive", onPress: withdraw },
      ],
    );
  };
  // The card is a plain View so the Withdraw button is not nested inside another button.
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.card, borderColor: c.hairline },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        disabled={!field}
        onPress={() => field && router.push(`/fields/${field.id}`)}
        style={({ pressed }) => [styles.details, pressed && { opacity: 0.7 }]}
      >
        <View style={styles.cardTop}>
          <Txt variant="caption">
            {slot
              ? `${dayLabel(slot.date)} · ${hhmm(slot.start_time)} to ${hhmm(slot.end_time)}`
              : "Time removed"}
          </Txt>
          <StatusPill status={booking.status} />
        </View>
        <Txt variant="title" style={styles.name} numberOfLines={2}>
          {field?.name ?? "Field removed"}
        </Txt>
        <Txt variant="muted">
          {[
            field?.sub_city,
            slot ? formatBirr(Number(slot.price)) : null,
            booking.payment_status === "paid" ? "Paid" : "Not paid yet",
          ]
            .filter(Boolean)
            .join(" · ")}
        </Txt>
        {booking.status === "pending" && (
          <Txt variant="caption">Waiting for the operator to confirm.</Txt>
        )}
      </Pressable>
      {withdrawable && (
        <Pressable
          accessibilityRole="button"
          onPress={confirmWithdraw}
          disabled={busy}
          hitSlop={8}
          style={({ pressed }) => [
            styles.withdraw,
            { borderColor: c.hairline },
            pressed && { opacity: 0.7 },
          ]}
        >
          <Txt
            style={{ fontFamily: fonts.semibold, fontSize: 13, color: c.bad }}
          >
            {busy ? "Withdrawing" : "Withdraw request"}
          </Txt>
        </Pressable>
      )}
      {error && (
        <Txt variant="caption" style={{ color: c.bad }}>
          {error}
        </Txt>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl },
  title: { marginTop: space.md, marginBottom: space.sm },
  section: { marginTop: space.lg, marginBottom: space.sm },
  card: {
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.lg,
    gap: 4,
  },
  details: { gap: 4 },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  name: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 22 },
  withdraw: {
    alignSelf: "flex-start",
    marginTop: space.sm,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  loading: { marginTop: 48 },
  empty: {
    alignItems: "center",
    gap: space.md,
    marginTop: 56,
    paddingHorizontal: space.lg,
  },
  center: { textAlign: "center" },
});
