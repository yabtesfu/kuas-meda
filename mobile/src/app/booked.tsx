import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { CalendarDays, Check, Clock, MapPin, Users, type LucideIcon } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PhotoStage, PHOTOS } from "@/components/photo-stage";
import { PillButton } from "@/components/ui";
import { formatBirr, fullDate } from "@/lib/format";
import { photoUrl } from "@/lib/supabase";
import { displayCase, fonts, photo, radius, space, type, useColors } from "@/theme";

type Params = { name: string; place: string; photo?: string; date: string; start: string; end: string; players: string; price: string };

/** After a booking request: what was asked for, and that the operator still has to confirm it. */
export default function Booked() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const p = useLocalSearchParams<Params>();

  return (
    <View style={[styles.screen, { backgroundColor: c.canvas }]}>
      <View style={styles.stage}>
        <PhotoStage source={PHOTOS.floodlit} fadeTo={c.canvas} />
        <View style={[styles.mark, { borderColor: photo.glow, marginTop: insets.top + 40 }]}>
          <Check size={44} color={photo.glow} strokeWidth={2.6} />
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {displayCase("Request sent")}
        </Text>
        <Text style={[styles.lead, { color: c.ink }]}>The field&apos;s operator confirms your hour. It is held for you until then.</Text>
      </View>

      <View style={[styles.body, { paddingBottom: insets.bottom + space.lg }]}>
        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.hairline }]}>
          {p.photo ? (
            <Image source={photoUrl(p.photo, 256)} style={[styles.thumb, { backgroundColor: c.raised }]} contentFit="cover" />
          ) : null}
          <View style={styles.facts}>
            <Text style={[styles.name, { color: c.ink }]} numberOfLines={2}>
              {p.name}
            </Text>
            <Fact icon={MapPin} text={p.place} />
            <Fact icon={CalendarDays} text={fullDate(p.date)} />
            <Fact icon={Clock} text={`${p.start} to ${p.end}`} />
            <Fact icon={Users} text={`${p.players} players`} />
            <Text style={[styles.price, { color: c.accentInk }]}>{formatBirr(Number(p.price))}</Text>
          </View>
        </View>
        <View style={styles.actions}>
          <PillButton label="View booking" onPress={() => router.replace("/matches")} />
          <PillButton label="Back to home" kind="outline" onPress={() => router.replace("/home")} />
        </View>
      </View>
    </View>
  );
}

function Fact({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  const c = useColors();
  return (
    <View style={styles.fact}>
      <Icon size={15} color={c.muted} strokeWidth={2} />
      <Text style={[styles.factText, { color: c.muted }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  stage: { minHeight: 390, alignItems: "center", paddingHorizontal: space.xl, gap: space.md },
  mark: { width: 92, height: 92, borderRadius: 46, borderWidth: 3, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(4, 8, 16, 0.35)" },
  title: { ...type.hero, fontSize: 50, lineHeight: 60, color: photo.ink, textAlign: "center", marginTop: space.sm },
  lead: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 23, textAlign: "center", maxWidth: 320 },
  body: { flex: 1, justifyContent: "space-between", paddingHorizontal: space.lg, gap: space.lg },
  card: { flexDirection: "row", gap: space.md, borderRadius: radius.card - 6, borderWidth: 1, padding: space.md },
  thumb: { width: 112, height: 132, borderRadius: radius.tile },
  facts: { flex: 1, gap: 5 },
  name: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 23, marginBottom: 2 },
  fact: { flexDirection: "row", alignItems: "center", gap: 7 },
  factText: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 13.5 },
  price: { ...type.figure, fontSize: 26, lineHeight: 34, marginTop: 2 },
  actions: { gap: space.md },
});
