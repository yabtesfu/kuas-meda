import { Image } from "expo-image";
import { useFocusEffect } from "expo-router";
import { ArrowRight, Search } from "lucide-react-native";
import { useCallback, useId, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { displayCase, fonts, photo, radius, type } from "@/theme";

// The landing hero kit, baked for the app (see .claude/rules/mobile-app.md).
// `y` is where the people stand, so the crop keeps them rather than the sky.
const SLIDES = [
  { src: require("../../assets/images/hero/team1.webp"), y: "78%" },
  { src: require("../../assets/images/hero/running.webp"), y: "45%" },
  { src: require("../../assets/images/hero/day-throw.webp"), y: "58%" },
  { src: require("../../assets/images/hero/team2.webp"), y: "66%" },
  { src: require("../../assets/images/hero/tegbared.webp"), y: "60%" },
  { src: require("../../assets/images/hero/couch.webp"), y: "60%" },
  { src: require("../../assets/images/hero/white.webp"), y: "64%" },
];
const EVERY = 7000;

/**
 * Home's top: the landing photos from the very top of the screen, under the
 * logo bar (`header`, which pads for the status bar), with the title in two
 * tones and a search pill.
 */
export function HeroCard({
  lead,
  accent,
  sub,
  header,
  onSearch,
}: {
  lead: string;
  accent: string;
  sub: string;
  header: ReactNode;
  onSearch: () => void;
}) {
  const [at, setAt] = useState(0);
  const reduced = useReducedMotion();
  const gradient = `hero${useId().replace(/:/g, "")}`;

  // Turns only while Home is on screen; with reduced motion it stays on the first photo.
  useFocusEffect(
    useCallback(() => {
      if (reduced) return;
      const timer = setTimeout(() => setAt((i) => (i + 1) % SLIDES.length), EVERY);
      return () => clearTimeout(timer);
    }, [at, reduced]),
  );

  return (
    <View style={styles.band}>
      <Image
        source={SLIDES[at].src}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        contentPosition={{ top: SLIDES[at].y, left: "50%" }}
        transition={reduced ? 0 : { duration: 900, effect: "cross-dissolve" }}
        accessible={false}
      />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={photo.night} stopOpacity={0.62} />
            <Stop offset="0.3" stopColor={photo.night} stopOpacity={0.28} />
            <Stop offset="0.6" stopColor={photo.night} stopOpacity={0.4} />
            <Stop offset="1" stopColor={photo.night} stopOpacity={0.86} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradient})`} />
      </Svg>

      {header}

      <View style={styles.copy}>
        <Text style={styles.title} accessibilityRole="header" accessibilityLabel={`${lead} ${accent}`} maxFontSizeMultiplier={1.25}>
          {displayCase(lead)} <Text style={{ color: photo.glow }}>{displayCase(accent)}</Text>
        </Text>
        <Text style={styles.sub} maxFontSizeMultiplier={1.4}>
          {sub}
        </Text>
        <Pressable
          onPress={onSearch}
          accessibilityRole="search"
          accessibilityLabel="Search pitches, places or neighbourhoods"
          style={({ pressed }) => [styles.search, pressed && { transform: [{ scale: 0.98 }] }]}>
          <Search size={19} color={SEARCH.muted} strokeWidth={2.2} />
          <View style={styles.searchText}>
            <Text style={styles.searchLabel} numberOfLines={1}>
              Where do you want to play?
            </Text>
            <Text style={styles.searchHint} numberOfLines={1}>
              Pitch, neighbourhood or sub city
            </Text>
          </View>
          <View style={styles.orb}>
            <ArrowRight size={20} color={photo.night} strokeWidth={2.4} />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

// The pill is white on the photo in both themes, so its ink is fixed too.
const SEARCH = { ink: "#0b1220", muted: "#526071" };

const styles = StyleSheet.create({
  band: { minHeight: 430, backgroundColor: photo.night, justifyContent: "space-between" },
  copy: { alignItems: "center", paddingHorizontal: 20, paddingBottom: 26, paddingTop: 36, gap: 10 },
  title: { ...type.hero, fontSize: 52, lineHeight: 62, textAlign: "center", color: photo.ink },
  sub: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: photo.soft, textAlign: "center", maxWidth: 320 },
  // Airbnb's pill search on photography, with the house accent in the orb.
  search: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: 62,
    marginTop: 8,
    paddingLeft: 20,
    paddingRight: 7,
    borderRadius: radius.pill,
    backgroundColor: "#ffffff",
    shadowColor: "#000000",
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  searchText: { flex: 1, gap: 1 },
  searchLabel: { fontFamily: fonts.bold, fontSize: 15, color: SEARCH.ink },
  searchHint: { fontFamily: fonts.medium, fontSize: 12.5, color: SEARCH.muted },
  orb: { width: 48, height: 48, borderRadius: 24, backgroundColor: photo.glow, alignItems: "center", justifyContent: "center" },
});
