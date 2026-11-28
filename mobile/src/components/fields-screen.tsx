import { router } from "expo-router";
import { ChevronDown } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { FieldRow } from "@/components/field-row";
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
  const [openOnly, setOpenOnly] = useState(false);
  const [size, setSize] = useState<string | null>(null);
  const [cheapest, setCheapest] = useState(false);

  const sizes = useMemo(
    () => [...new Set((fields ?? []).map((f) => f.field_type))].sort((a, b) => parseInt(a) - parseInt(b)),
    [fields],
  );

  const shown = useMemo(() => {
    const list = (fields ?? []).filter(
      (f) =>
        (area === "all" || f.sub_city === area) &&
        (!openOnly || f.week.length > 0) &&
        (!size || f.field_type === size),
    );
    // Fields with open hours first, as the website's Recommended sort does.
    return list.sort((a, b) =>
      cheapest ? a.price_per_hour - b.price_per_hour : b.week.length - a.week.length,
    );
  }, [fields, area, openOnly, size, cheapest]);

  const anyFilter = openOnly || size !== null || cheapest;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.canvas }]} edges={["top"]}>
      <FlatList
        data={shown}
        keyExtractor={(f) => f.id}
        renderItem={({ item }) => <FieldRow field={item} />}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accent} />}
        ListHeaderComponent={
          <View style={styles.head}>
            <View style={styles.titleRow}>
              <Pressable
                onPress={() => router.push("/area")}
                accessibilityRole="button"
                accessibilityLabel={`Change area, now ${areaName(area)}`}
                style={styles.areaBtn}>
                <Txt style={styles.title}>
                  Fields in{" "}
                  <Txt style={[styles.title, styles.underline, { textDecorationColor: c.accent }]}>
                    {areaName(area)}
                  </Txt>
                </Txt>
                <ChevronDown size={20} color={c.ink} strokeWidth={2.2} />
              </Pressable>
              {guest && (
                <Pressable onPress={() => router.push("/login")} accessibilityRole="button" style={styles.login}>
                  <Txt style={{ fontFamily: fonts.semibold, fontSize: 15, color: c.accentInk }}>Log in</Txt>
                </Pressable>
              )}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Chip label="Open this week" active={openOnly} onPress={() => setOpenOnly(!openOnly)} />
              {sizes.map((s) => (
                <Chip key={s} label={s} active={size === s} onPress={() => setSize(size === s ? null : s)} />
              ))}
              <Chip label="Lowest price" active={cheapest} onPress={() => setCheapest(!cheapest)} />
            </ScrollView>
            {fields && (
              <Txt variant="section">
                {shown.length === 1 ? "1 field" : `${shown.length} fields`}
              </Txt>
            )}
          </View>
        }
        ListEmptyComponent={
          !fields && !error ? (
            <ActivityIndicator color={c.accent} style={styles.loading} />
          ) : (
            <View style={styles.empty}>
              <Txt variant="title">
                {error ?? (anyFilter ? "No field matches these filters" : `No fields listed in ${areaName(area)} yet`)}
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
                  area !== "all" && (
                    <PillButton
                      label="See all of Addis Ababa"
                      kind="outline"
                      onPress={() => setArea("all")}
                    />
                  )
                ))}
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl },
  head: { gap: space.md, paddingTop: space.md, paddingBottom: space.xs },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md },
  areaBtn: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 },
  title: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30 },
  underline: { textDecorationLine: "underline" },
  login: { paddingVertical: 6, paddingLeft: 8 },
  chips: { gap: space.sm, paddingRight: space.lg },
  loading: { marginTop: 48 },
  empty: { alignItems: "center", gap: space.lg, marginTop: 48 },
});
