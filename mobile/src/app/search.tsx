import { fieldPlace, normalize } from "@places";
import { router } from "expo-router";
import { ChevronLeft, Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PitchRow } from "@/components/pitch-row";
import { Txt } from "@/components/ui";
import { openAhead, useFields } from "@/lib/fields";
import { nowInAddis } from "@/lib/format";
import { fonts, radius, size, space, useColors } from "@/theme";

/** Every listed pitch, searched by name, place, neighbourhood or sub city, whatever place is chosen elsewhere. */
export default function SearchPitches() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { fields, error } = useFields();
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const now = nowInAddis();
    const words = normalize(query).split(" ").filter(Boolean);
    return (fields ?? [])
      .filter((f) => {
        const text = normalize(`${f.name} ${f.location_name} ${f.sub_city} ${fieldPlace(f)}`);
        return words.every((w) => text.includes(w));
      })
      .map((field) => {
        const ahead = openAhead(field, now);
        return { field, next: ahead[0] ?? null, open: ahead.length, km: null };
      })
      .sort((a, b) => a.field.name.localeCompare(b.field.name));
  }, [fields, query]);

  return (
    <View style={[styles.screen, { backgroundColor: c.canvas, paddingTop: insets.top + space.sm }]}>
      <View style={styles.bar}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={[styles.round, { backgroundColor: c.card }]}>
          <ChevronLeft size={22} color={c.ink} strokeWidth={2.2} />
        </Pressable>
        <View style={[styles.search, { backgroundColor: c.card, borderColor: c.outline }]}>
          <Search size={19} color={c.muted} strokeWidth={2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Pitch, place or neighbourhood"
            placeholderTextColor={c.muted}
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search pitches"
            style={[styles.input, { color: c.ink }]}
          />
          {!!query && (
            <Pressable onPress={() => setQuery("")} accessibilityRole="button" accessibilityLabel="Clear" hitSlop={10}>
              <X size={18} color={c.muted} strokeWidth={2.2} />
            </Pressable>
          )}
        </View>
      </View>

      <FlatList
        data={results}
        keyExtractor={(r) => r.field.id}
        renderItem={({ item }) => <PitchRow {...item} />}
        ItemSeparatorComponent={() => <View style={[styles.rule, { backgroundColor: c.hairline }]} />}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}
        ListHeaderComponent={
          fields ? (
            <Txt variant="caption" style={styles.count}>
              {query.trim()
                ? results.length === 1
                  ? "1 pitch found"
                  : `${results.length} pitches found`
                : `All ${results.length} pitches in Addis Ababa`}
            </Txt>
          ) : undefined
        }
        ListEmptyComponent={
          !fields && !error ? (
            <ActivityIndicator color={c.accentInk} style={styles.loading} />
          ) : (
            <Txt variant="muted" style={styles.none}>
              {error ?? `No pitch matches "${query.trim()}". Try a sub city or a neighbourhood.`}
            </Txt>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.lg },
  round: { width: size.touch, height: size.touch, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  search: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, height: 48, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 16 },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 16, height: "100%" },
  content: { paddingHorizontal: space.lg },
  count: { paddingTop: space.lg, paddingBottom: space.xs },
  rule: { height: StyleSheet.hairlineWidth },
  loading: { marginTop: 48 },
  none: { marginTop: space.xl, textAlign: "center" },
});
