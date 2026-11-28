import { Image } from "expo-image";
import { router, useCanGoBack } from "expo-router";
import { ChevronLeft, MapPin, Search } from "lucide-react-native";
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Txt } from "@/components/ui";
import { useArea } from "@/lib/area";
import { SUB_CITIES, useFields } from "@/lib/fields";
import { photoUrl } from "@/lib/supabase";
import { fonts, radius, space, useColors } from "@/theme";

type Row = { key: string; name: string; count: number; photo: string | null };

export default function ChooseArea() {
  const c = useColors();
  const { fields } = useFields();
  const [, setArea] = useArea();
  const canGoBack = useCanGoBack();
  const [query, setQuery] = useState("");

  const rows = useMemo<Row[]>(() => {
    const list = fields ?? [];
    const all: Row = {
      key: "all",
      name: "All of Addis Ababa",
      count: list.length,
      photo: list.find((f) => f.image_url)?.image_url ?? null,
    };
    const areas = SUB_CITIES.map((name) => {
      const inArea = list.filter((f) => f.sub_city === name);
      return { key: name, name, count: inArea.length, photo: inArea.find((f) => f.image_url)?.image_url ?? null };
    }).sort((a, b) => b.count - a.count);
    const q = query.trim().toLowerCase();
    return [all, ...areas].filter((r) => !q || r.name.toLowerCase().includes(q));
  }, [fields, query]);

  const choose = async (key: string) => {
    await setArea(key);
    if (canGoBack) router.back();
    else router.replace("/fields");
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.canvas }]} edges={["top"]}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.head}>
            {canGoBack && (
              <Pressable onPress={() => router.back()} accessibilityRole="button" style={styles.back}>
                <ChevronLeft size={20} color={c.accentInk} strokeWidth={2.2} />
                <Txt variant="title" style={{ color: c.accentInk }}>
                  Back
                </Txt>
              </Pressable>
            )}
            <View style={[styles.search, { backgroundColor: c.card, borderColor: c.hairline }]}>
              <Search size={18} color={c.muted} strokeWidth={2} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search sub city"
                placeholderTextColor={c.muted}
                style={[styles.input, { color: c.ink }]}
                autoCorrect={false}
              />
            </View>
            <Txt variant="display">Choose your area</Txt>
            <Txt variant="muted">Fields near you come first. You can change this any time.</Txt>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => choose(item.key)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
            {item.photo ? (
              <Image
                source={photoUrl(item.photo)}
                style={[styles.photo, { backgroundColor: c.raised }]}
                contentFit="cover"
                transition={150}
              />
            ) : (
              <View style={[styles.photo, styles.empty, { backgroundColor: c.accentTint }]}>
                <MapPin size={26} color={c.accentInk} strokeWidth={1.8} />
              </View>
            )}
            <View style={styles.rowText}>
              <Txt variant="title" style={styles.rowName}>
                {item.name}
              </Txt>
              <Txt variant="muted">
                {item.count === 0 ? "No fields yet" : item.count === 1 ? "1 field" : `${item.count} fields`}
              </Txt>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl },
  head: { gap: space.md, paddingTop: space.sm, paddingBottom: space.lg },
  back: { flexDirection: "row", alignItems: "center", gap: 2, alignSelf: "flex-start", paddingVertical: 4 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 50,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 16,
    marginBottom: space.sm,
  },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 16, height: "100%" },
  row: { flexDirection: "row", alignItems: "center", gap: space.lg, paddingVertical: space.sm + 2 },
  photo: { width: 92, height: 92, borderRadius: radius.media },
  empty: { alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, gap: 4 },
  rowName: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 23 },
});
