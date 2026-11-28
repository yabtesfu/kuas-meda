import * as WebBrowser from "expo-web-browser";
import { Hourglass } from "lucide-react-native";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PillButton, StatusPill, Txt } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useOperatorDesk, type DeskBooking, type DeskField } from "@/lib/bookings";
import { dayLabel, fullDate, hhmm, todayInAddis } from "@/lib/format";
import { SITE_URL } from "@/lib/supabase";
import { fonts, radius, space, useColors } from "@/theme";

export default function Today() {
  const c = useColors();
  const { account } = useAuth();
  const approved = account?.operatorStatus === "approved";
  const { data, error, refreshing, refresh } = useOperatorDesk(account!.id);
  const fieldName = (id: string) => data?.fields.find((f) => f.id === id)?.name ?? "";
  const manyFields = (data?.fields.length ?? 0) > 1;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.canvas }]} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accent} />}>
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
                  <>
                    {data.waiting.map((b) => (
                      <Row key={b.id} booking={b} field={manyFields ? fieldName(b.field_id) : null} showDay />
                    ))}
                    {/* Approving in the app comes with the operator tools milestone. */}
                    <PillButton
                      label="Approve on the website"
                      kind="outline"
                      onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/dashboard/operator`)}
                    />
                  </>
                )}
              </View>

              <View style={styles.block}>
                <Txt variant="section">Games today</Txt>
                {data.today.length === 0 ? (
                  <Txt variant="muted">No games booked on your fields today.</Txt>
                ) : (
                  data.today.map((b) => (
                    <Row key={b.id} booking={b} field={manyFields ? fieldName(b.field_id) : null} />
                  ))
                )}
              </View>
            </>
          )
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function FieldsLine({ fields }: { fields: DeskField[] }) {
  return (
    <Txt variant="muted">
      {fields.length === 1 ? fields[0].name : `${fields.length} fields: ${fields.map((f) => f.name).join(", ")}`}
    </Txt>
  );
}

function Row({ booking, field, showDay }: { booking: DeskBooking; field: string | null; showDay?: boolean }) {
  const c = useColors();
  const { slot } = booking;
  const who = booking.group?.title ?? booking.booker?.full_name ?? "A player";
  return (
    <View style={[styles.row, { backgroundColor: c.card, borderColor: c.hairline }]}>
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
  head: { gap: space.xs, marginTop: space.sm },
  loading: { marginTop: 48 },
  block: { gap: space.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.md,
  },
  time: { width: 64 },
  clock: { fontFamily: fonts.bold, fontSize: 18 },
  rowText: { flex: 1, gap: 2 },
  notice: { borderWidth: 1, borderRadius: radius.card, padding: space.lg, gap: space.sm },
});
