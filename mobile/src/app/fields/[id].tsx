import { fieldPlace } from "@places";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { CalendarDays, ChevronLeft, Clock, Info, MapPin, Share2, Star, type LucideIcon } from "lucide-react-native";
import { useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BookSheet } from "@/components/book-sheet";
import { DateStrip } from "@/components/date-strip";
import { FieldMap } from "@/components/field-map";
import { GuestSheet } from "@/components/guest-sheet";
import { PhotoStage } from "@/components/photo-stage";
import { PitchArt } from "@/components/pitch-art";
import { Rise } from "@/components/rise";
import { closedReason, SlotGrid } from "@/components/slot-grid";
import { PillButton, Txt } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { addDays, dayLabel, formatBirr, hhmm, todayInAddis } from "@/lib/format";
import { hasPrice, lineup, useField, type FieldSlot } from "@/lib/fields";
import { photoUrl, SITE_URL } from "@/lib/supabase";
import { fonts, photo, radius, size, space, type, useColors } from "@/theme";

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
      const hours = (field?.hours ?? []).filter((s) => s.date === date);
      return { date, hours, open: hours.filter((s) => !closedReason(s)).length };
    });
  }, [field]);
  const shownDay = day ?? week.find((d) => d.open)?.date ?? week[0].date;
  const hours = week.find((d) => d.date === shownDay)?.hours ?? [];

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  if (field === undefined && !error) {
    return (
      <View style={[styles.center, { backgroundColor: c.canvas }]}>
        <ActivityIndicator color={c.accentInk} />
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
  const hero = Math.round(Math.min(height * 0.48, 440));
  const ballWidth = Math.min(width * 0.42, 200);
  const price = selected ? selected.price || field.price_per_hour : field.price_per_hour;
  const facts = [
    fieldPlace(field),
    `${field.field_type}, ${players} players`,
    ...(hasPrice(field.price_per_hour) ? [`Each pays ${formatBirr(field.price_per_hour / players)}`] : []),
    field.rating_count ? `${field.rating.toFixed(1)} from ${field.rating_count} ratings` : "No ratings yet",
  ];

  const pick = (slot: FieldSlot) => {
    if (!isPlayer) return setSheet(true);
    setSelected(selected?.id === slot.id ? null : slot);
  };

  const share = () =>
    Share.share({ message: `${field.name} on Kuas Meda: ${SITE_URL}/fields/${field.id}` }).catch(() => {});

  return (
    <View style={[styles.screen, { backgroundColor: c.canvas }]}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: 132 + insets.bottom }} showsVerticalScrollIndicator={false}>
        <View style={{ height: hero }}>
          {!(field.photos[0] ?? field.image_url) && <PitchArt />}
          <PhotoStage source={{ uri: photoUrl(field.photos[0] ?? field.image_url, 1080) ?? undefined }} fadeTo={photo.night} />
          <View style={[styles.heroCopy, { paddingBottom: OVERLAP + 22, paddingRight: ballWidth * 0.8 }]}>
            <Rise delay={40}>
              <Text style={styles.kicker}>Football pitch</Text>
            </Rise>
            <Rise delay={110}>
              <Text style={styles.name} numberOfLines={3} maxFontSizeMultiplier={1.4}>
                {field.name}
              </Text>
            </Rise>
            <Rise delay={180} style={styles.badge}>
              <Star size={13} color={photo.glow} fill={field.rating_count ? photo.glow : "transparent"} strokeWidth={2} />
              <Text style={styles.badgeText}>{field.rating_count ? field.rating.toFixed(1) : "New pitch"}</Text>
            </Rise>
          </View>
        </View>

        <View style={[styles.sheet, { backgroundColor: c.canvas, marginTop: -OVERLAP }]}>
          <Section title="About this pitch">
            <View style={styles.chips}>
              {facts.map((label) => (
                <View key={label} style={[styles.chip, { backgroundColor: c.card }]}>
                  <Text style={[styles.chipText, { color: c.muted }]}>{label}</Text>
                </View>
              ))}
            </View>
            {!hasPrice(field.price_per_hour) && (
              <View style={[styles.note, { backgroundColor: c.raised, borderColor: c.hairline }]}>
                <Info size={16} color={c.warn} strokeWidth={2.2} />
                <Text style={[styles.noteText, { color: c.ink }]}>
                  This pitch isn&apos;t on Kuas Meda yet: its price, pitch size and hours are still to be confirmed.
                </Text>
              </View>
            )}
          </Section>

          {field.latitude != null && field.longitude != null && (
            <Section icon={MapPin} title="Where it is">
              <FieldMap lat={field.latitude} lng={field.longitude} name={field.name} place={fieldPlace(field)} />
            </Section>
          )}

          <Section icon={CalendarDays} title="Pick a day" bleed>
            <DateStrip
              days={week}
              value={shownDay}
              onChange={(date) => {
                setDay(date);
                setSelected(null);
              }}
            />
          </Section>

          <Section icon={Clock} title="Pick an hour">
            {hours.length === 0 ? (
              <Txt variant="muted">
                {shownDay === todayInAddis() ? "No hours listed for the rest of today." : `No hours listed for ${dayLabel(shownDay)}.`}
              </Txt>
            ) : (
              <SlotGrid slots={hours} value={selected?.id ?? null} onPick={pick} />
            )}
          </Section>

          {!!field.description?.trim() && (
            <Section title="From the operator">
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

      <View style={[styles.topBar, { top: insets.top + 8 }]} pointerEvents="box-none">
        <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back" style={styles.round}>
          <ChevronLeft size={22} color={photo.ink} strokeWidth={2.2} />
        </Pressable>
        <Pressable onPress={share} accessibilityRole="button" accessibilityLabel={`Share ${field.name}`} style={styles.round}>
          <Share2 size={19} color={photo.ink} strokeWidth={2.2} />
        </Pressable>
      </View>

      <View style={[styles.bar, { backgroundColor: c.canvas, borderColor: c.hairline, paddingBottom: space.md + insets.bottom }]}>
        <View style={styles.priceBox}>
          <Txt variant="caption" numberOfLines={1}>
            {selected ? `${dayLabel(selected.date)}, ${hhmm(selected.start_time)} for 1 hour` : "Price per hour"}
          </Txt>
          {hasPrice(price) ? (
            <Text style={[styles.price, { color: c.ink }]} maxFontSizeMultiplier={1.3}>
              {Math.round(price).toLocaleString("en-US")}
              <Text style={[styles.unit, { color: c.muted }]}> Br</Text>
            </Text>
          ) : (
            <Text style={[styles.unlisted, { color: c.ink }]}>Not listed yet</Text>
          )}
        </View>
        {isPlayer ? (
          <PillButton
            label={selected ? "Book now" : "Pick an hour"}
            onPress={() => setConfirming(true)}
            disabled={!selected}
            style={styles.cta}
          />
        ) : (
          <PillButton label="Book now" onPress={() => setSheet(true)} style={styles.cta} />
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
          const slot = selected!;
          setConfirming(false);
          setSelected(null);
          router.replace({
            pathname: "/booked",
            params: {
              name: field.name,
              place: fieldPlace(field),
              photo: field.photos[0] ?? field.image_url ?? "",
              date: slot.date,
              start: hhmm(slot.start_time),
              end: hhmm(slot.end_time),
              players: String(players),
              price: String(price),
            },
          });
        }}
      />
    </View>
  );
}

function Section({ icon: Icon, title, bleed, children }: { icon?: LucideIcon; title: string; bleed?: boolean; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.section, bleed && styles.bleed]}>
      <View style={[styles.sectionHead, bleed && styles.unbleed]}>
        {Icon && <Icon size={16} color={c.muted} strokeWidth={2.2} />}
        <Txt variant="title" accessibilityRole="header" style={{ fontSize: 15 }}>
          {title}
        </Txt>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  heroCopy: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 22, gap: 4 },
  kicker: { fontFamily: fonts.medium, fontSize: 14, color: photo.soft },
  name: { fontFamily: fonts.semibold, fontSize: 27, lineHeight: 33, letterSpacing: -0.4, color: photo.ink },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    borderWidth: 1.5,
    borderColor: photo.glow,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginTop: 8,
  },
  badgeText: { fontFamily: fonts.semibold, fontSize: 13, color: photo.glow },
  sheet: { borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingHorizontal: 20, paddingTop: 26, paddingBottom: 12, gap: 26 },
  section: { gap: 12 },
  bleed: { marginHorizontal: -20 },
  unbleed: { paddingHorizontal: 20 },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: radius.slot, paddingHorizontal: 12, paddingVertical: 8 },
  chipText: { fontFamily: fonts.medium, fontSize: 13 },
  ball: { position: "absolute", right: -22 },
  topBar: { position: "absolute", left: space.lg, right: space.lg, flexDirection: "row", justifyContent: "space-between" },
  round: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: photo.glass,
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
  priceBox: { flexShrink: 1 },
  price: { ...type.display, fontSize: 36, lineHeight: 46 },
  unit: { fontFamily: fonts.semibold, fontSize: 15 },
  unlisted: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 26, marginTop: 2 },
  note: { flexDirection: "row", gap: 10, borderRadius: radius.chip, borderWidth: 1, padding: 12 },
  noteText: { flex: 1, fontFamily: fonts.medium, fontSize: 13, lineHeight: 19 },
  cta: { flex: 1, maxWidth: 210 },
});
