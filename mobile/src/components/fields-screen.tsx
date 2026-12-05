import { fieldInPlace } from "@places";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { BrandBar } from "@/components/brand";
import { FieldCard } from "@/components/field-card";
import { PlacePill, PlaceSheet } from "@/components/place-sheet";
import { Rise } from "@/components/rise";
import { SizeDeck } from "@/components/size-deck";
import { Chip, PillButton, Txt } from "@/components/ui";
import { areaName, useArea } from "@/lib/area";
import { useFields } from "@/lib/fields";
import { fonts, space, useColors } from "@/theme";

/** The fields list, shown to guests at /fields and to players as their Fields tab. */
export function FieldsScreen({ guest = false }: { guest?: boolean }) {
  const c = useColors();
  const [saved, setArea] = useArea();
  const area = saved ?? "all";
  const { fields, error, refreshing, refresh } = useFields();
  const [placing, setPlacing] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const [size, setSize] = useState<string | null>(null);
  const [cheapest, setCheapest] = useState(false);

  const sizes = useMemo(
    () => [...new Set((fields ?? []).map((f) => f.field_type))].sort((a, b) => parseInt(a) - parseInt(b)),
    [fields],
  );

  const shown = useMemo(() => {
    const list = (fields ?? []).filter(
      (f) => fieldInPlace(f, area) && (!openOnly || f.week.length > 0) && (!size || f.field_type === size),
    );
    // Fields with open hours first, as the website's Recommended sort does.
    return list.sort((a, b) => (cheapest ? a.price_per_hour - b.price_per_hour : b.week.length - a.week.length));
  }, [fields, area, openOnly, size, cheapest]);

  const anyFilter = openOnly || size !== null || cheapest;
  const place = areaName(area);

  return (
    <View style={[styles.screen, { backgroundColor: c.canvas }]}>
      <FlatList
        data={shown}
        keyExtractor={(f) => f.id}
        renderItem={({ item }) => <FieldCard field={item} />}
        ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accent} />}
        ListHeaderComponent={
          <View style={styles.head}>
            <View style={styles.bleed}>
              <BrandBar
                right={
                  guest && (
                    <Rise delay={120}>
                      <Pressable onPress={() => router.push("/login")} accessibilityRole="button" hitSlop={10}>
                        <Txt style={{ fontFamily: fonts.semibold, fontSize: 15, color: c.accentInk }}>Log in</Txt>
                      </Pressable>
                    </Rise>
                  )
                }
              />
            </View>
            <Rise delay={60}>
              <Txt style={[styles.title, { color: c.ink }]}>Choose your game</Txt>
            </Rise>
            <Rise delay={140} style={styles.bleed}>
              {fields && <SizeDeck sizes={sizes} value={size} onChange={setSize} />}
            </Rise>
            <Rise delay={220} style={styles.bleed}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
                <PlacePill label={place} onPress={() => setPlacing(true)} />
                <Chip label="Open this week" active={openOnly} onPress={() => setOpenOnly(!openOnly)} />
                <Chip label="Lowest price" active={cheapest} onPress={() => setCheapest(!cheapest)} />
              </ScrollView>
            </Rise>
            {fields && (
              <Rise delay={280} style={styles.listHead}>
                <Txt style={[styles.section, { color: c.ink }]} numberOfLines={1}>
                  Pitches in {place}
                </Txt>
                <Txt variant="caption">{shown.length === 1 ? "1 pitch" : `${shown.length} pitches`}</Txt>
              </Rise>
            )}
          </View>
        }
        ListEmptyComponent={
          !fields && !error ? (
            <ActivityIndicator color={c.accent} style={styles.loading} />
          ) : (
            <View style={styles.empty}>
              <Txt variant="title" style={{ textAlign: "center" }}>
                {error ?? (anyFilter ? "No pitch matches these filters" : `No pitches listed in ${place} yet`)}
              </Txt>
              {!error &&
                (anyFilter ? (
                  <PillButton
                    label="Clear filters"
                    kind="outline"
                    onPress={() => {
                      setOpenOnly(false);
                      setSize(null);
                      setCheapest(false);
                    }}
                  />
                ) : (
                  area !== "all" && <PillButton label="See all of Addis Ababa" kind="outline" onPress={() => setArea("all")} />
                ))}
            </View>
          )
        }
      />
      <PlaceSheet visible={placing} value={area} fields={fields ?? []} onChoose={setArea} onClose={() => setPlacing(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl },
  head: { gap: space.lg, paddingBottom: space.md },
  bleed: { marginHorizontal: -space.lg },
  title: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 36, letterSpacing: -0.6, marginTop: space.sm, paddingHorizontal: 8 },
  filters: { gap: space.sm, paddingHorizontal: space.lg },
  listHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: space.md, paddingHorizontal: 8 },
  section: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 26, flexShrink: 1 },
  loading: { marginTop: 48 },
  empty: { alignItems: "center", gap: space.lg, marginTop: 40 },
});
