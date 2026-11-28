import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft, MapPin, Star } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BookSheet } from "@/components/book-sheet";
import { GuestSheet } from "@/components/guest-sheet";
import { PillButton, Tag, Txt } from "@/components/ui";
import { dayLabel, formatBirr, hhmm } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { lineup, useField, type FieldSlot } from "@/lib/fields";
import { photoUrl } from "@/lib/supabase";
import { fonts, radius, space, useColors } from "@/theme";

const PHOTO_HEIGHT = 280;

export default function FieldDetailScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { field, error } = useField(id);
  const { account } = useAuth();
  const isPlayer = account?.role === "player";
  const [sheet, setSheet] = useState(false);
  const [selected, setSelected] = useState<FieldSlot | null>(null);
  const [confirming, setConfirming] = useState(false);

  const days = useMemo(() => {
    const byDay = new Map<string, FieldSlot[]>();
    for (const slot of field?.week ?? []) byDay.set(slot.date, [...(byDay.get(slot.date) ?? []), slot]);
    return [...byDay.entries()];
  }, [field]);

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  if (field === undefined && !error) {
    return (
      <View style={[styles.center, { backgroundColor: c.canvas }]}>
        <ActivityIndicator color={c.accent} />
      </View>
    );
  }

  if (!field) {
    return (
      <View style={[styles.center, { backgroundColor: c.canvas, gap: space.lg, padding: space.xl }]}>
        <Txt variant="title" style={{ textAlign: "center" }}>
          {error ?? "This field is no longer listed."}
        </Txt>
        <PillButton label="Back to fields" kind="outline" onPress={back} />
      </View>
    );
  }

  const players = lineup(field.field_type);

  return (
    <View style={[styles.screen, { backgroundColor: c.canvas }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 110 + insets.bottom }}>
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
          {(field.photos.length ? field.photos : [null]).map((p, i) => (
            <Image
              key={p ?? i}
              source={photoUrl(p, 1080)}
              style={{ width, height: PHOTO_HEIGHT, backgroundColor: c.raised }}
              contentFit="cover"
              transition={150}
            />
          ))}
        </ScrollView>

        <View style={styles.body}>
          <Txt style={[styles.name, { color: c.ink }]}>{field.name}</Txt>
          <View style={styles.line}>
            <MapPin size={15} color={c.muted} strokeWidth={2} />
            <Txt variant="muted" style={styles.flex}>
              {field.location_name}
            </Txt>
          </View>
          <View style={styles.tags}>
            <Tag label={field.field_type} />
            <Tag label={field.sub_city} />
            <View style={styles.line}>
              <Star size={13} color={field.rating_count ? c.warn : c.muted} strokeWidth={2} />
              <Txt variant="caption">
                {field.rating_count ? `${field.rating.toFixed(1)} (${field.rating_count})` : "New field"}
              </Txt>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: c.card, borderColor: c.hairline }]}>
            <View style={styles.fact}>
              <Txt variant="caption">Price per hour</Txt>
              <Txt style={[styles.figure, { color: c.ink }]}>{formatBirr(field.price_per_hour)}</Txt>
            </View>
            <View style={[styles.divider, { backgroundColor: c.hairline }]} />
            <View style={styles.fact}>
              <Txt variant="caption">Each of {players} players pays</Txt>
              <Txt style={[styles.figure, { color: c.accentInk }]}>
                {formatBirr(field.price_per_hour / players)}
              </Txt>
            </View>
          </View>

          <Txt variant="section" style={styles.sectionTitle}>
            Open hours this week
          </Txt>
          {isPlayer && days.length > 0 && <Txt variant="muted">Tap an hour to request it.</Txt>}
          {days.length === 0 ? (
            <Txt variant="muted">No open hours in the next seven days.</Txt>
          ) : (
            days.map(([date, slots]) => (
              <View key={date} style={styles.day}>
                <Txt variant="title">{dayLabel(date)}</Txt>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.slots}>
                  {slots.map((s) => {
                    const on = selected?.id === s.id;
                    return (
                      <Pressable
                        key={s.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        onPress={() => (isPlayer ? setSelected(on ? null : s) : setSheet(true))}
                        style={({ pressed }) => [
                          styles.slot,
                          {
                            borderColor: on ? c.accent : c.hairline,
                            backgroundColor: on ? c.accentTint : c.card,
                          },
                          pressed && { transform: [{ scale: 0.98 }] },
                        ]}>
                        <Txt style={{ fontFamily: fonts.semibold, fontSize: 14, color: on ? c.accentInk : c.ink }}>
                          {hhmm(s.start_time)} to {hhmm(s.end_time)}
                        </Txt>
                        <Txt variant="caption">{formatBirr(s.price || field.price_per_hour)}</Txt>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ))
          )}

          {!!field.description?.trim() && (
            <>
              <Txt variant="section" style={styles.sectionTitle}>
                About this field
              </Txt>
              <Txt>{field.description}</Txt>
            </>
          )}
        </View>
      </ScrollView>

      <Pressable
        onPress={back}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={[styles.backBtn, { top: insets.top + 8, backgroundColor: c.scrim }]}>
        <ChevronLeft size={22} color="#ffffff" strokeWidth={2.2} />
      </Pressable>

      <View
        style={[
          styles.bar,
          { backgroundColor: c.card, borderColor: c.hairline, paddingBottom: space.md + insets.bottom },
        ]}>
        {isPlayer && selected ? (
          <View>
            <Txt variant="caption">{dayLabel(selected.date)}</Txt>
            <Txt variant="title">
              {hhmm(selected.start_time)} · {formatBirr(selected.price || field.price_per_hour)}
            </Txt>
          </View>
        ) : (
          <View>
            <Txt variant="caption">From</Txt>
            <Txt variant="title">{formatBirr(field.price_per_hour)}/hr</Txt>
          </View>
        )}
        {isPlayer ? (
          <PillButton
            label={selected ? "Request this hour" : days.length ? "Pick an hour" : "No open hours"}
            onPress={() => setConfirming(true)}
            disabled={!selected}
            style={styles.flex}
          />
        ) : (
          <PillButton label="Book this field" onPress={() => setSheet(true)} style={styles.flex} />
        )}
      </View>

      <GuestSheet visible={sheet} onClose={() => setSheet(false)} />
      <BookSheet
        fieldName={field.name}
        slot={confirming ? selected : null}
        price={selected ? selected.price || field.price_per_hour : 0}
        players={players}
        onClose={() => setConfirming(false)}
        onBooked={() => {
          setConfirming(false);
          setSelected(null);
          router.navigate("/matches");
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  body: { padding: space.lg, gap: space.sm },
  name: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30 },
  line: { flexDirection: "row", alignItems: "center", gap: 5 },
  flex: { flex: 1 },
  tags: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  card: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.lg,
    marginTop: space.md,
  },
  fact: { flex: 1, gap: 4 },
  figure: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28 },
  divider: { width: 1, marginHorizontal: space.lg },
  sectionTitle: { marginTop: space.xl },
  day: { gap: space.sm, marginTop: space.sm },
  slots: { gap: space.sm },
  slot: { borderWidth: 1, borderRadius: radius.chip + 4, paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  backBtn: {
    position: "absolute",
    left: space.lg,
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: 1,
  },
});
