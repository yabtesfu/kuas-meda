import { AREA_PREFIX, fieldInPlace, searchAreas, subCityOf } from "@places";
import { Image } from "expo-image";
import { router, useCanGoBack, useLocalSearchParams } from "expo-router";
import { Check, ChevronLeft, MapPin, Search } from "lucide-react-native";
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Txt } from "@/components/ui";
import { useArea } from "@/lib/area";
import { useAuth } from "@/lib/auth";
import { SUB_CITIES, useFields } from "@/lib/fields";
import { photoUrl } from "@/lib/supabase";
import { fonts, radius, space, useColors } from "@/theme";

type Row = { key: string; name: string; hint: string; count: number; photo: string | null };

const pitches = (n: number) => (n === 0 ? "No pitches yet" : n === 1 ? "1 pitch" : `${n} pitches`);

/** Choose a sub city, or search a neighbourhood. `then=back` returns where it came from; otherwise it opens the pitches. */
export default function ChooseArea() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { then } = useLocalSearchParams<{ then?: string }>();
  const { account } = useAuth();
  const { fields } = useFields();
  const [saved, setArea] = useArea();
  const [query, setQuery] = useState("");
  const canGoBack = useCanGoBack();

  const rows = useMemo<Row[]>(() => {
    const list = fields ?? [];
    const q = query.trim();
    if (q) {
      const subs = SUB_CITIES.filter((name) => name.toLowerCase().includes(q.toLowerCase()));
      return [
        ...subs.map((name) => ({ name, hint: "Sub city", v: name })),
        ...searchAreas(q, 12).map((a) => ({ name: a.name, hint: subCityOf(a)?.name ?? "Addis Ababa", v: `${AREA_PREFIX}${a.id}` })),
      ].map(({ name, hint, v }) => {
        const inPlace = list.filter((f) => fieldInPlace(f, v));
        return { key: v, name, hint, count: inPlace.length, photo: inPlace.find((f) => f.image_url)?.image_url ?? null };
      });
    }
    return SUB_CITIES.map((name) => {
      const inArea = list.filter((f) => f.sub_city === name);
      return { key: name, name, hint: "Addis Ababa", count: inArea.length, photo: inArea.find((f) => f.image_url)?.image_url ?? null };
    }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [fields, query]);

  const choose = async (key: string) => {
    await setArea(key);
    if (then === "back" && canGoBack) router.back();
    else if (account?.role === "player") {
      // Close this screen first, so the Fields tab opens inside the tabs rather than on top of it.
      if (canGoBack) router.dismiss();
      router.navigate("/explore");
    } else router.replace("/fields");
  };

  return (
    <View style={[styles.screen, { backgroundColor: c.canvas, paddingTop: insets.top + space.sm }]}>
      <View style={styles.bar}>
        {canGoBack ? (
          <Pressable onPress={() => router.back()} accessibilityRole="button" style={[styles.pill, { backgroundColor: c.card }]}>
            <ChevronLeft size={20} color={c.accentInk} strokeWidth={2.4} />
            <Txt variant="title" style={{ color: c.accentInk }}>
              Back
            </Txt>
          </Pressable>
        ) : (
          <View />
        )}
        <Pressable
          onPress={() => choose("all")}
          accessibilityRole="button"
          accessibilityState={{ selected: saved === "all" }}
          style={[styles.pill, { backgroundColor: c.card }]}>
          <Txt variant="title" style={{ color: c.accentInk }}>
            All of Addis
          </Txt>
        </Pressable>
      </View>

      <View style={[styles.search, { backgroundColor: c.card, borderColor: c.outline }]}>
        <Search size={20} color={c.muted} strokeWidth={2} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search sub city or neighbourhood"
          placeholderTextColor={c.muted}
          style={[styles.input, { color: c.ink }]}
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>

      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          <Txt style={[styles.title, { color: c.ink }]} accessibilityRole="header">
            {query.trim() ? "Places" : "Choose a sub city"}
          </Txt>
        }
        ListEmptyComponent={<Txt variant="muted">No place by that name. Try the sub city instead.</Txt>}
        renderItem={({ item }) => {
          const on = saved === item.key;
          return (
            <Pressable
              onPress={() => choose(item.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={fields ? `${item.name}, ${item.hint}, ${pitches(item.count)}` : `${item.name}, ${item.hint}`}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
              {item.photo ? (
                <Image source={photoUrl(item.photo)} style={[styles.photo, { backgroundColor: c.raised }]} contentFit="cover" transition={150} />
              ) : (
                <View style={[styles.photo, styles.empty, { backgroundColor: c.card }]}>
                  {fields && <MapPin size={28} color={c.muted} strokeWidth={1.8} />}
                </View>
              )}
              <View style={styles.rowText}>
                <Txt style={[styles.name, { color: on ? c.accentInk : c.ink }]} numberOfLines={2}>
                  {item.name}
                </Txt>
                <Txt variant="muted" style={styles.hint}>
                  {fields ? `${item.hint}, ${pitches(item.count).toLowerCase()}` : item.hint}
                </Txt>
              </View>
              {on && <Check size={22} color={c.accentInk} strokeWidth={2.6} />}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: space.lg },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, height: 46, paddingHorizontal: 18, borderRadius: radius.pill },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 54,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 18,
    marginHorizontal: space.lg,
    marginTop: space.lg,
  },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 16, height: "100%" },
  content: { paddingHorizontal: space.lg },
  title: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.4, marginTop: space.xl, marginBottom: space.md },
  row: { flexDirection: "row", alignItems: "center", gap: space.lg, paddingVertical: 14 },
  photo: { width: 104, height: 104, borderRadius: radius.slot },
  empty: { alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, gap: 6 },
  name: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 25 },
  hint: { fontSize: 15 },
});
