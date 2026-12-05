import { Hourglass } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Alert, Platform, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { BrandBar } from "@/components/brand";
import { PillButton, StatusPill, Txt } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { setBookingStatus, type DeskStep } from "@/lib/booking";
import { useOperatorDesk, type DeskBooking, type DeskField } from "@/lib/bookings";
import { dayLabel, fullDate, hhmm, todayInAddis } from "@/lib/format";
import { fonts, radius, space, useColors } from "@/theme";

type Action = { label: string; step: DeskStep; kind?: "primary" | "outline"; confirm?: string };

const APPROVE: Action[] = [
  { label: "Approve", step: "approved" },
  { label: "Decline", step: "cancelled", kind: "outline", confirm: "Decline this request? The hour goes back on your open list." },
];
const CANCEL: Action[] = [
  { label: "Cancel game", step: "cancelled", kind: "outline", confirm: "Cancel this game? The player sees it as cancelled." },
];
const MARK: Action[] = [
  { label: "Played", step: "completed" },
  { label: "No show", step: "no_show", kind: "outline", confirm: "Mark a no show? It lowers the player's reliability." },
];

export default function Today() {
  const c = useColors();
  const { account } = useAuth();
  const approved = account?.operatorStatus === "approved";
  const { data, error, refreshing, refresh } = useOperatorDesk(account!.id);
  const fieldName = (id: string) => data?.fields.find((f) => f.id === id)?.name ?? "";
  const manyFields = (data?.fields.length ?? 0) > 1;
  const row = (b: DeskBooking, actions: Action[], showDay = false) => (
    <Row
      key={b.id}
      booking={b}
      field={manyFields ? fieldName(b.field_id) : null}
      showDay={showDay}
      actions={actions}
      onDone={refresh}
    />
  );

  return (
    <View style={[styles.screen, { backgroundColor: c.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accent} />}>
        <View style={styles.bleed}>
          <BrandBar />
        </View>
        <View style={styles.head}>
          <Txt variant="section">{fullDate(todayInAddis())}</Txt>
          <Txt variant="display">Today</Txt>
        </View>

        {!approved ? (
          <Notice
            title="Your account is waiting for approval"
            body="An admin checks every new field operator. Your fields appear here once you are approved."
          />
        ) : !data && !error ? (
          <ActivityIndicator color={c.accent} style={styles.loading} />
        ) : error ? (
          <Notice title={error} />
        ) : data && data.fields.length === 0 ? (
          <Notice title="No field assigned yet" body="An admin assigns fields to you. They appear here once assigned." />
        ) : (
          data && (
            <>
              <FieldsLine fields={data.fields} />

              <View style={styles.block}>
                <Txt variant="section">
                  {data.waiting.length > 0 ? `Waiting for you · ${data.waiting.length}` : "Waiting for you"}
                </Txt>
                {data.waiting.length === 0 ? (
                  <Txt variant="muted">No booking needs your approval.</Txt>
                ) : (
                  data.waiting.map((b) => row(b, APPROVE, true))
                )}
              </View>

              <View style={styles.block}>
                <Txt variant="section">Games today</Txt>
                {data.today.length === 0 ? (
                  <Txt variant="muted">No games booked on your fields today.</Txt>
                ) : (
                  data.today.map((b) => row(b, b.status === "approved" ? CANCEL : []))
                )}
              </View>

              {data.coming.length > 0 && (
                <View style={styles.block}>
                  <Txt variant="section">Coming up</Txt>
                  {data.coming.map((b) => row(b, CANCEL, true))}
                </View>
              )}

              {data.toMark.length > 0 && (
                <View style={styles.block}>
                  <Txt variant="section">{`Did they show up? · ${data.toMark.length}`}</Txt>
                  <Txt variant="muted">Marking each game keeps players&apos; reliability honest.</Txt>
                  {data.toMark.map((b) => row(b, MARK, true))}
                </View>
              )}
            </>
          )
        )}
      </ScrollView>
    </View>
  );
}

function FieldsLine({ fields }: { fields: DeskField[] }) {
  return (
    <Txt variant="muted">
      {fields.length === 1 ? fields[0].name : `${fields.length} fields: ${fields.map((f) => f.name).join(", ")}`}
    </Txt>
  );
}

function Row({
  booking,
  field,
  showDay,
  actions,
  onDone,
}: {
  booking: DeskBooking;
  field: string | null;
  showDay?: boolean;
  actions: Action[];
  onDone: () => void;
}) {
  const c = useColors();
  const { slot } = booking;
  const who = booking.group?.title ?? booking.booker?.full_name ?? "A player";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (step: DeskStep) => {
    setBusy(true);
    const result = await setBookingStatus(booking.id, step);
    setBusy(false);
    setError(result);
    if (!result) onDone();
  };
  const press = (a: Action) => {
    if (!a.confirm || Platform.OS === "web") return run(a.step);
    Alert.alert(a.confirm, undefined, [
      { text: "Go back", style: "cancel" },
      { text: a.label, style: "destructive", onPress: () => run(a.step) },
    ]);
  };

  return (
    <View style={[styles.row, { backgroundColor: c.card, borderColor: c.hairline }]}>
      <View style={styles.rowTop}>
        <View style={styles.time}>
          <Txt style={[styles.clock, { color: c.ink }]}>{slot ? hhmm(slot.start_time) : "--:--"}</Txt>
          {showDay && slot && <Txt variant="caption">{dayLabel(slot.date)}</Txt>}
        </View>
        <View style={styles.rowText}>
          <Txt variant="title" numberOfLines={1}>
            {who}
          </Txt>
          <Txt variant="muted" numberOfLines={1}>
            {[field, booking.payment_status === "paid" ? "Paid" : "Not paid yet"].filter(Boolean).join(" · ")}
          </Txt>
        </View>
        <StatusPill status={booking.status} />
      </View>
      {error && (
        <Txt variant="caption" style={{ color: c.bad }}>
          {error}
        </Txt>
      )}
      {actions.length > 0 && (
        <View style={styles.actions}>
          {actions.map((a) => (
            <PillButton
              key={a.step}
              label={a.label}
              kind={a.kind}
              small
              disabled={busy}
              onPress={() => press(a)}
              style={styles.flex}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function Notice({ title, body }: { title: string; body?: string }) {
  const c = useColors();
  return (
    <View style={[styles.notice, { backgroundColor: c.card, borderColor: c.hairline }]}>
      <Hourglass size={22} color={c.accentInk} strokeWidth={2} />
      <Txt variant="title">{title}</Txt>
      {body && <Txt variant="muted">{body}</Txt>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.lg, gap: space.xl, paddingBottom: space.xxl },
  bleed: { marginHorizontal: -space.lg, marginTop: -space.lg },
  head: { gap: space.xs, marginTop: space.sm },
  loading: { marginTop: 48 },
  block: { gap: space.sm },
  row: { borderWidth: 1, borderRadius: radius.card, padding: space.md, gap: space.sm },
  rowTop: { flexDirection: "row", alignItems: "center", gap: space.md },
  time: { width: 88 },
  clock: { fontFamily: fonts.bold, fontSize: 18 },
  rowText: { flex: 1, gap: 2 },
  actions: { flexDirection: "row", gap: space.sm },
  flex: { flex: 1 },
  notice: { borderWidth: 1, borderRadius: radius.card, padding: space.lg, gap: space.sm },
});
