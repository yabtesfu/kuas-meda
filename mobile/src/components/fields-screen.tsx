import { AREA_PREFIX, areaById, fieldInPlace, subCityOf } from "@places";
import { router } from "expo-router";
import { ChevronDown, ChevronsUpDown, MapPin } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, SectionList, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PickSheet } from "@/components/pick-sheet";
import { PitchRow } from "@/components/pitch-row";
import { SearchButton } from "@/components/search-button";
import { NeighbourhoodSheet } from "@/components/place-sheet";
import { PillButton, Txt } from "@/components/ui";
import { areaName, useArea } from "@/lib/area";
import { hasPrice, useFields, type FieldSlot, type FieldWithWeek } from "@/lib/fields";
import { addDays, dayLabel, hhmm, nowInAddis, todayInAddis } from "@/lib/format";
import { kmBetween, useHere, type Point } from "@/lib/location";
import { fonts, radius, space, useColors } from "@/theme";

type Sort = "time" | "price" | "near";
type Part = "any" | "morning" | "afternoon" | "evening";

const PARTS: { value: Part; label: string; hint?: string }[] = [
  { value: "any", label: "Any time" },
  { value: "morning", label: "Morning", hint: "before 12:00" },
  { value: "afternoon", label: "Afternoon", hint: "12:00 to 17:00" },
  { value: "evening", label: "Evening", hint: "from 17:00" },
];

function inPart(slot: FieldSlot, part: Part) {
  const t = hhmm(slot.start_time);
  if (part === "morning") return t < "12:00";
  if (part === "afternoon") return t >= "12:00" && t < "17:00";
  if (part === "evening") return t >= "17:00";
  return true;
}

type Item = { field: FieldWithWeek; next: FieldSlot | null; open: number; km: number | null };

/** The fields list as the user's games template, shown to guests at /fields and to players as their Fields tab. */
export function FieldsScreen({ guest = false }: { guest?: boolean }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [saved, setArea] = useArea();
  const area = saved ?? "all";
  const { fields, error, refreshing, refresh } = useFields();
  const here = useHere();
  const [sheet, setSheet] = useState<"size" | "date" | "part" | "hood" | null>(null);
  const [size, setSize] = useState("all");
  const [date, setDate] = useState("any");
  const [part, setPart] = useState<Part>("any");
  const [openOnly, setOpenOnly] = useState(false);
  const [sort, setSort] = useState<Sort>("time");

  // A neighbourhood is saved as "area:<id>"; the title keeps its sub city.
  const hood = area.startsWith(AREA_PREFIX) ? areaById(area.slice(AREA_PREFIX.length)) : null;
  const subCity = hood ? (subCityOf(hood)?.name ?? null) : area === "all" ? null : area;
  const place = subCity ?? areaName(area);

  const sizes = useMemo(
    () => [...new Set((fields ?? []).map((f) => f.field_type))].sort((a, b) => parseInt(a) - parseInt(b)),
    [fields],
  );
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(todayInAddis(), i)), []);
  const timed = date !== "any" || part !== "any";

  const sections = useMemo(() => {
    const now = nowInAddis();
    const items: Item[] = (fields ?? [])
      .filter((f) => fieldInPlace(f, area) && (size === "all" || f.field_type === size))
      .map((field) => {
        const hours = field.week.filter(
          (s) => `${s.date} ${hhmm(s.start_time)}` > now && (date === "any" || s.date === date) && inPart(s, part),
        );
        return {
          field,
          next: hours[0] ?? null,
          open: hours.length,
          km: here.here && field.latitude != null && field.longitude != null ? kmBetween(here.here, field as Point) : null,
        };
      })
      // With a day or a time of day chosen, only pitches open then are shown.
      .filter((i) => (!timed && !openOnly) || i.next);
    const order = (a: Item, b: Item) =>
      sort === "price"
        ? Number(hasPrice(b.field.price_per_hour)) - Number(hasPrice(a.field.price_per_hour)) || a.field.price_per_hour - b.field.price_per_hour
        : sort === "near"
          ? (a.km ?? 1e9) - (b.km ?? 1e9)
          : `${a.next?.date}${a.next?.start_time}`.localeCompare(`${b.next?.date}${b.next?.start_time}`);
    const byDay = new Map<string, Item[]>();
    for (const i of items) {
      const key = i.next ? i.next.date : "none";
      byDay.set(key, [...(byDay.get(key) ?? []), i]);
    }
    return [...byDay.entries()]
      .sort(([a], [b]) => (a === "none" ? 1 : b === "none" ? -1 : a.localeCompare(b)))
      .map(([key, data]) => ({ title: key === "none" ? "No open hours this week" : dayLabel(key), data: data.sort(order) }));
  }, [fields, area, size, date, part, openOnly, sort, here.here, timed]);

  const count = sections.reduce((n, s) => n + s.data.length, 0);
  const anyFilter = size !== "all" || timed || openOnly || sort !== "time" || !!hood;
  const clear = () => {
    setSize("all");
    setDate("any");
    setPart("any");
    setOpenOnly(false);
    setSort("time");
    if (hood && subCity) setArea(subCity);
  };
  const nearest = async () => {
    if (sort === "near") return setSort("time");
    if (here.status !== "granted" && !(await here.ask())) return;
    setSort("near");
  };

  return (
    <View style={[styles.screen, { backgroundColor: c.canvas, paddingTop: insets.top }]}>
      <SectionList
        sections={sections}
        keyExtractor={(i) => i.field.id}
        stickySectionHeadersEnabled={false}
        renderItem={({ item }) => <PitchRow {...item} />}
        ItemSeparatorComponent={() => <View style={[styles.rule, { backgroundColor: c.hairline }]} />}
        renderSectionHeader={({ section }) => (
          <Text style={[styles.day, { color: c.ink }]} accessibilityRole="header">
            {section.title}
          </Text>
        )}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accentInk} />}
        ListHeaderComponent={
          <View style={styles.head}>
            <View style={styles.top}>
              <SearchButton />
              <Text style={[styles.title, { color: c.ink }]} accessibilityRole="header">
                FIELDS
              </Text>
              <PlaceSelect label={place} onPress={() => router.push({ pathname: "/area", params: { then: "back" } })} />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} style={styles.bleed}>
              <FilterPill label={size === "all" ? "Size" : size} active={size !== "all"} menu onPress={() => setSheet("size")} />
              <FilterPill label={date === "any" ? "Date" : dayLabel(date)} active={date !== "any"} menu onPress={() => setSheet("date")} />
              <FilterPill
                label={part === "any" ? "Time of day" : PARTS.find((p) => p.value === part)!.label}
                active={part !== "any"}
                menu
                onPress={() => setSheet("part")}
              />
              {subCity && <FilterPill label={hood?.name ?? "Neighbourhood"} active={!!hood} menu onPress={() => setSheet("hood")} />}
              <FilterPill label="Open hours" active={openOnly} onPress={() => setOpenOnly(!openOnly)} />
              {here.status !== "denied" && <FilterPill label="Distance" active={sort === "near"} onPress={nearest} />}
              <FilterPill label="Lowest price" active={sort === "price"} onPress={() => setSort(sort === "price" ? "time" : "price")} />
            </ScrollView>

            <View style={styles.countRow}>
              {fields && count > 0 && (
                <Text style={[styles.count, { color: c.muted }]}>
                  {count === 1 ? "1 pitch" : `${count} pitches`}
                  {sort === "near" && here.status === "granted" && !here.here ? ", finding where you are" : ""}
                </Text>
              )}
              {guest && (
                <Pressable onPress={() => router.push("/login")} accessibilityRole="button" hitSlop={12}>
                  <Text style={[styles.count, styles.login, { color: c.accentInk }]}>Log in</Text>
                </Pressable>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={
          !fields && !error ? (
            <ActivityIndicator color={c.accentInk} style={styles.loading} />
          ) : (
            <View style={styles.empty}>
              <Txt variant="title" style={{ textAlign: "center" }}>
                {error ?? (anyFilter ? "No pitch matches these filters" : `No pitches listed in ${place} yet`)}
              </Txt>
              {!error &&
                (anyFilter ? (
                  <PillButton label="Clear filters" kind="outline" onPress={clear} />
                ) : (
                  area !== "all" && <PillButton label="See all of Addis Ababa" kind="outline" onPress={() => setArea("all")} />
                ))}
            </View>
          )
        }
      />

      <PickSheet
        visible={sheet === "size"}
        title="Pitch size"
        value={size}
        options={[{ value: "all", label: "All sizes" }, ...sizes.map((s) => ({ value: s, label: s, hint: `${parseInt(s, 10) * 2} players` }))]}
        onChoose={setSize}
        onClose={() => setSheet(null)}
      />
      <PickSheet
        visible={sheet === "date"}
        title="Date"
        value={date}
        options={[{ value: "any", label: "Any day this week" }, ...days.map((d) => ({ value: d, label: dayLabel(d) }))]}
        onChoose={setDate}
        onClose={() => setSheet(null)}
      />
      <PickSheet visible={sheet === "part"} title="Time of day" value={part} options={PARTS} onChoose={setPart} onClose={() => setSheet(null)} />
      {subCity && (
        <NeighbourhoodSheet
          visible={sheet === "hood"}
          subCity={subCity}
          value={area}
          fields={fields ?? []}
          onChoose={setArea}
          onClose={() => setSheet(null)}
        />
      )}
    </View>
  );
}

/** The place, as a pin in a pitch green disc, the name and an up and down chevron; it opens the place chooser. */
function PlaceSelect({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Place: ${label}. Change`}
      hitSlop={4}
      style={({ pressed }) => [styles.place, { backgroundColor: c.card, borderColor: c.hairline }, pressed && { transform: [{ scale: 0.97 }] }]}>
      <View style={[styles.pin, { backgroundColor: c.accent }]}>
        <MapPin size={13} color="#ffffff" strokeWidth={2.4} />
      </View>
      <Text style={[styles.placeText, { color: c.ink }]} numberOfLines={1}>
        {label}
      </Text>
      <ChevronsUpDown size={14} color={c.muted} strokeWidth={2.4} />
    </Pressable>
  );
}

/** A filter in the template's pill row: a toggle, or with `menu` a chevron that opens a list. */
function FilterPill({ label, active, menu, onPress }: { label: string; active: boolean; menu?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      hitSlop={5}
      style={({ pressed }) => [
        styles.pill,
        { borderColor: active ? c.accentInk : c.outline, backgroundColor: active ? c.olive : c.card },
        pressed && { transform: [{ scale: 0.97 }] },
      ]}>
      <Text style={[styles.pillText, { color: active ? c.accentInk : c.ink }]} numberOfLines={1}>
        {label}
      </Text>
      {menu && <ChevronDown size={13} color={active ? c.accentInk : c.ink} strokeWidth={2.4} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl },
  head: { gap: space.md, paddingTop: space.sm, paddingBottom: space.xs },
  top: { flexDirection: "row", alignItems: "center", gap: space.md },
  // Walpay carries capitals only; its line height stays above its size, as Anton's does.
  title: { flex: 1, fontFamily: fonts.walpay, fontSize: 24, lineHeight: 30, paddingTop: 3, letterSpacing: 0.4 },
  place: { flexDirection: "row", alignItems: "center", gap: 7, height: 38, maxWidth: 190, borderRadius: radius.pill, borderWidth: 1, paddingLeft: 5, paddingRight: 11 },
  pin: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  placeText: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 12.5 },
  bleed: { marginHorizontal: -space.lg },
  filters: { gap: 6, paddingHorizontal: space.lg },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: 1.25,
    paddingHorizontal: 13,
  },
  pillText: { fontFamily: fonts.semibold, fontSize: 11.5 },
  countRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  count: { fontFamily: fonts.medium, fontSize: 11 },
  login: { fontFamily: fonts.semibold, fontSize: 12 },
  day: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, marginTop: space.md, letterSpacing: -0.2 },
  rule: { height: StyleSheet.hairlineWidth },
  loading: { marginTop: 48 },
  empty: { alignItems: "center", gap: space.lg, marginTop: 40 },
});
