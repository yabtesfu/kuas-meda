import { AREA_PREFIX, fieldInPlace, neighbourhoodsIn, PLACES, searchAreas, subCityOf } from "@places";
import { Check, ChevronDown, MapPin, Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { Area } from "@/lib/area";
import { fonts, radius, space, useColors } from "@/theme";

import { Txt } from "./ui";

type Placed = { sub_city: string; area: string | null };

/** Where to look: all of Addis Ababa, a sub city, or one of its neighbourhoods, each with its field count. */
export function PlaceSheet({
  visible,
  value,
  fields,
  onChoose,
  onClose,
}: {
  visible: boolean;
  value: Area;
  fields: Placed[];
  onChoose: (value: Area) => void;
  onClose: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const count = (v: string) => fields.filter((f) => fieldInPlace(f, v)).length;
  const subCities = useMemo(
    () => PLACES.subCities.map((s) => ({ name: s.name, n: fields.filter((f) => f.sub_city === s.name).length })),
    [fields],
  );
  const results = useMemo(() => (query.trim() ? searchAreas(query, 12) : []), [query]);

  const choose = (v: Area) => {
    onChoose(v);
    setQuery("");
    onClose();
  };

  const Row = ({ v, label, hint, n, indent }: { v: Area; label: string; hint?: string; n: number; indent?: boolean }) => {
    const on = value === v;
    return (
      <Pressable
        onPress={() => choose(v)}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        style={({ pressed }) => [styles.row, indent && styles.indent, pressed && { backgroundColor: c.raised }]}>
        <View style={styles.rowText}>
          <Txt variant="title" style={{ color: on ? c.accentInk : n ? c.ink : c.muted }}>
            {label}
          </Txt>
          {hint && <Txt variant="caption">{hint}</Txt>}
        </View>
        <Txt variant="caption">{n === 1 ? "1 pitch" : `${n} pitches`}</Txt>
        {on && <Check size={18} color={c.accentInk} strokeWidth={2.6} />}
      </Pressable>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: c.scrim }]} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: c.card, paddingBottom: insets.bottom + space.md }]}>
        <View style={[styles.grip, { backgroundColor: c.hairline }]} />
        <View style={styles.head}>
          <Txt style={[styles.title, { color: c.ink }]}>Where do you want to play?</Txt>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12}>
            <X size={22} color={c.muted} strokeWidth={2} />
          </Pressable>
        </View>
        <View style={[styles.search, { backgroundColor: c.raised }]}>
          <Search size={18} color={c.muted} strokeWidth={2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search a neighbourhood, like Ayat or Gerji"
            placeholderTextColor={c.muted}
            autoCorrect={false}
            style={[styles.input, { color: c.ink }]}
          />
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}>
          {query.trim() ? (
            results.length ? (
              results.map((a) => (
                <Row
                  key={a.id}
                  v={`${AREA_PREFIX}${a.id}`}
                  label={a.name}
                  hint={subCityOf(a)?.name}
                  n={count(`${AREA_PREFIX}${a.id}`)}
                />
              ))
            ) : (
              <Txt variant="muted" style={styles.none}>
                No place by that name. Try the sub city instead.
              </Txt>
            )
          ) : (
            <>
              <Row v="all" label="All of Addis Ababa" n={fields.length} />
              {subCities.map((s) => {
                const expanded = open === s.name;
                const hoods = expanded
                  ? neighbourhoodsIn(s.name)
                      .map((a) => ({ a, n: count(`${AREA_PREFIX}${a.id}`) }))
                      .sort((x, y) => y.n - x.n || x.a.name.localeCompare(y.a.name))
                  : [];
                return (
                  <View key={s.name}>
                    <View style={styles.subRow}>
                      <View style={styles.flex}>
                        <Row v={s.name} label={s.name} n={s.n} />
                      </View>
                      <Pressable
                        onPress={() => setOpen(expanded ? null : s.name)}
                        accessibilityRole="button"
                        accessibilityLabel={`${expanded ? "Hide" : "Show"} neighbourhoods in ${s.name}`}
                        hitSlop={8}
                        style={[styles.expand, { backgroundColor: c.raised }]}>
                        <ChevronDown
                          size={18}
                          color={c.ink}
                          strokeWidth={2.2}
                          style={{ transform: [{ rotate: expanded ? "180deg" : "0deg" }] }}
                        />
                      </Pressable>
                    </View>
                    {hoods.map(({ a, n }) => (
                      <Row key={a.id} v={`${AREA_PREFIX}${a.id}`} label={a.name} n={n} indent />
                    ))}
                  </View>
                );
              })}
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

export function PlacePill({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Place: ${label}. Change`}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: c.card, borderColor: c.hairline },
        pressed && { transform: [{ scale: 0.97 }] },
      ]}>
      <MapPin size={16} color={c.accentInk} strokeWidth={2.2} />
      <Txt variant="title" numberOfLines={1} style={styles.pillText}>
        {label}
      </Txt>
      <ChevronDown size={16} color={c.muted} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  sheet: { maxHeight: "82%", borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 8 },
  grip: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, marginBottom: 8 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.lg },
  title: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 26 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 48,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    marginHorizontal: space.lg,
    marginTop: space.md,
  },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 16, height: "100%" },
  list: { paddingVertical: space.sm },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: space.lg, paddingVertical: 13 },
  indent: { paddingLeft: space.lg + 18 },
  rowText: { flex: 1, gap: 1 },
  subRow: { flexDirection: "row", alignItems: "center", paddingRight: space.lg },
  flex: { flex: 1 },
  expand: { width: 34, height: 34, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  none: { paddingHorizontal: space.lg, paddingVertical: space.lg },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    maxWidth: 230,
  },
  pillText: { fontSize: 14.5, flexShrink: 1 },
});
