import { fieldPlace } from "@places";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { CalendarDays, ChevronLeft, Clock, MapPin, Star, Users, Wallet, type LucideIcon } from "lucide-react-native";
import { useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BookSheet } from "@/components/book-sheet";
import { GuestSheet } from "@/components/guest-sheet";
import { PhotoStage } from "@/components/photo-stage";
import { Rise } from "@/components/rise";
import { PillButton, Txt } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { addDays, dayLabel, dayParts, formatBirr, hhmm, todayInAddis } from "@/lib/format";
import { lineup, useField, type FieldSlot } from "@/lib/fields";
import { photoUrl } from "@/lib/supabase";
import { fonts, radius, space, useColors } from "@/theme";

const BALL = require("../../../assets/images/ball-boot.webp");
const OVERLAP = 34;

export default function FieldDetailScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { field, error } = useField(id);
  const { account } = useAuth();
  const isPlayer = account?.role === "player";
  const [sheet, setSheet] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const [selected, setSelected] = useState<FieldSlot | null>(null);
  const [confirming, setConfirming] = useState(false);

  const week = useMemo(() => {
    const today = todayInAddis();
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(today, i);
      return { date, slots: (field?.week ?? []).filter((s) => s.date === date) };
    });
  }, [field]);
  const shownDay = day ?? week.find((d) => d.slots.length)?.date ?? week[0].date;
  const hours = week.find((d) => d.date === shownDay)?.slots ?? [];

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
  const hero = Math.round(Math.min(height * 0.5, 460));
  const ballWidth = Math.min(width * 0.44, 210);
  const price = selected ? selected.price || field.price_per_hour : field.price_per_hour;
  const facts: [LucideIcon, string][] = [
    [MapPin, fieldPlace(field)],
    [Users, `${players} players`],
    [Wallet, `Each pays ${formatBirr(field.price_per_hour / players)}`],
  ];

  return (
    <View style={[styles.screen, { backgroundColor: c.canvas }]}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }} showsVerticalScrollIndicator={false}>
        <View style={{ height: hero }}>
          <PhotoStage source={{ uri: photoUrl(field.photos[0] ?? field.image_url, 1080) ?? undefined }} />
          <View style={[styles.heroCopy, { paddingBottom: OVERLAP + 22, paddingRight: ballWidth * 0.82 }]}>
            <Rise delay={40}>
              <Text style={styles.kicker}>Football pitch · {field.field_type}</Text>
            </Rise>
            <Rise delay={110}>
              <Text style={styles.name} numberOfLines={3}>
                {field.name}
              </Text>
            </Rise>
            <Rise delay={180} style={styles.badge}>
              <Star size={13} color="#ffffff" fill={field.rating_count ? "#ffffff" : "transparent"} strokeWidth={2} />
              <Text style={styles.badgeText}>
                {field.rating_count ? `${field.rating.toFixed(1)} from ${field.rating_count}` : "New pitch"}
              </Text>
            </Rise>
          </View>
        </View>

        <View style={[styles.sheet, { backgroundColor: c.card, marginTop: -OVERLAP }]}>
          <Section icon={MapPin} title="About this pitch" hideIcon>
            <View style={styles.chips}>
              {facts.map(([Icon, label]) => (
                <View key={label} style={[styles.chip, { backgroundColor: c.accentTint }]}>
                  <Icon size={14} color={c.accentInk} strokeWidth={2.2} />
                  <Text style={[styles.chipText, { color: c.accentInk }]}>{label}</Text>
                </View>
              ))}
            </View>
          </Section>

          <Section icon={CalendarDays} title="Pick a day">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
              {week.map(({ date, slots }) => {
                const on = date === shownDay;
                const { weekday, day: n } = dayParts(date);
                return (
                  <Pressable
                    key={date}
                    onPress={() => {
                      setDay(date);
                      setSelected(null);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on, disabled: !slots.length }}
                    accessibilityLabel={`${dayLabel(date)}, ${slots.length} open`}
                    style={({ pressed }) => [
                      styles.day,
                      { backgroundColor: on ? c.accentTint : c.raised, borderColor: on ? c.accent : "transparent" },
                      !slots.length && !on && styles.dim,
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[styles.dayNumber, { color: on ? c.accentInk : c.ink }]}>{n}</Text>
                    <Text style={[styles.weekday, { color: on ? c.accentInk : c.muted }]}>{weekday}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Section>

          <Section icon={Clock} title="Pick an hour">
            {hours.length === 0 ? (
              <Txt variant="muted">
                {shownDay === todayInAddis() ? "No open hours left today." : `No open hours on ${dayLabel(shownDay)}.`}
              </Txt>
            ) : (
              <View style={styles.hours}>
                {hours.map((s) => {
                  const on = selected?.id === s.id;
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => (isPlayer ? setSelected(on ? null : s) : setSheet(true))}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      style={({ pressed }) => [
                        styles.hour,
                        { backgroundColor: on ? c.button : c.raised },
                        pressed && styles.pressed,
                      ]}>
                      <Text style={[styles.hourText, { color: on ? c.onButton : c.ink }]}>
                        {hhmm(s.start_time)} to {hhmm(s.end_time)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </Section>

          {!!field.description?.trim() && (
            <Section icon={MapPin} title="From the operator" hideIcon>
              <Txt style={{ color: c.muted }}>{field.description}</Txt>
            </Section>
          )}
        </View>

        <Image
          source={BALL}
          style={[styles.ball, { width: ballWidth, height: ballWidth * (740 / 600), top: hero - OVERLAP - ballWidth * 0.92 }]}
          contentFit="contain"
          accessible={false}
        />
      </ScrollView>

      <Pressable
        onPress={back}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={[styles.backBtn, { top: insets.top + 8 }]}>
        <ChevronLeft size={22} color="#ffffff" strokeWidth={2.2} />
      </Pressable>

      <View style={[styles.bar, { backgroundColor: c.card, borderColor: c.hairline, paddingBottom: space.md + insets.bottom }]}>
        <View>
          <Txt variant="caption">{selected ? `${dayLabel(selected.date)} at ${hhmm(selected.start_time)}` : "Price per hour"}</Txt>
          <Text style={[styles.price, { color: c.ink }]}>
            {Math.round(price).toLocaleString("en-US")}
            <Text style={[styles.unit, { color: c.muted }]}> Br</Text>
          </Text>
        </View>
        {isPlayer ? (
          <PillButton
            label={selected ? "Book now" : "Pick an hour"}
            onPress={() => setConfirming(true)}
            disabled={!selected}
            style={styles.flex}
          />
        ) : (
          <PillButton label="Book now" onPress={() => setSheet(true)} style={styles.flex} />
        )}
      </View>

      <GuestSheet visible={sheet} onClose={() => setSheet(false)} />
      <BookSheet
        fieldName={field.name}
        slot={confirming ? selected : null}
        price={price}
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

function Section({ icon: Icon, title, hideIcon, children }: { icon: LucideIcon; title: string; hideIcon?: boolean; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        {!hideIcon && <Icon size={17} color={c.muted} strokeWidth={2.2} />}
        <Txt variant="title">{title}</Txt>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  heroCopy: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 22, gap: 8 },
  kicker: { fontFamily: fonts.medium, fontSize: 14, color: "rgba(255, 255, 255, 0.86)" },
  name: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 33, letterSpacing: -0.5, color: "#ffffff" },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.75)",
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginTop: 4,
  },
  badgeText: { fontFamily: fonts.semibold, fontSize: 13, color: "#ffffff" },
  sheet: { borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, paddingTop: 26, paddingBottom: 12, gap: 26 },
  section: { gap: 12 },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 },
  chipText: { fontFamily: fonts.semibold, fontSize: 13.5 },
  days: { gap: 10, paddingRight: 4 },
  day: { width: 70, height: 84, borderRadius: 22, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  dim: { opacity: 0.38 },
  // Anton's line height stays above its size, or iOS clips the digits.
  dayNumber: { fontFamily: fonts.display, fontSize: 30, lineHeight: 38, paddingTop: 2 },
  weekday: { fontFamily: fonts.semibold, fontSize: 13 },
  hours: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  hour: { width: "48%", flexGrow: 1, height: 50, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  hourText: { fontFamily: fonts.semibold, fontSize: 15 },
  pressed: { transform: [{ scale: 0.97 }] },
  ball: { position: "absolute", right: -22 },
  backBtn: {
    position: "absolute",
    left: space.lg,
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(4, 8, 16, 0.5)",
  },
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
    paddingHorizontal: 20,
    paddingTop: space.md,
    borderTopWidth: 1,
  },
  // Anton's line height stays above its size, or iOS clips the digits.
  price: { fontFamily: fonts.display, fontSize: 32, lineHeight: 40, paddingTop: 2 },
  unit: { fontFamily: fonts.semibold, fontSize: 15 },
  flex: { flex: 1 },
});
