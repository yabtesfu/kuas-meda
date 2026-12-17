import { Image } from "expo-image";
import { ArrowUp, CalendarDays, ChevronRight, MapPin, Minus, Plus, ShieldCheck } from "lucide-react-native";
import { Fragment, useEffect, useId, useState } from "react";
import { Pressable, StyleSheet, Text, View, useColorScheme } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";

import type { FieldWithWeek } from "@/lib/fields";
import { EASE } from "@/lib/motion";
import { photoUrl } from "@/lib/supabase";
import { Rise } from "@/components/rise";
import { fonts } from "@/theme";

const IMAGES = {
  globe: require("../../assets/images/welcome/play-globe.webp"),
  playDark: require("../../assets/images/welcome/play-dark.webp"),
  manageBright: require("../../assets/images/welcome/manage-bright.webp"),
  runner: require("../../assets/images/welcome/manage-runner-dark.webp"),
  players: [
    require("../../assets/images/welcome/players/1.webp"),
    require("../../assets/images/welcome/players/2.webp"),
    require("../../assets/images/welcome/players/3.webp"),
    require("../../assets/images/welcome/players/4.webp"),
    require("../../assets/images/welcome/players/5.webp"),
    require("../../assets/images/welcome/players/6.webp"),
    require("../../assets/images/welcome/players/7.webp"),
  ],
};

const PLAYERS = ["GK", "DF", "DF", "MF", "MF", "FW", "FW"];
const LEAD = 3;
// The website's .photo box; lengths inside it are hundredths of the card's width, as its cqw are.
const PHOTO_RATIO = 680 / 748;
const ON_HUE = "#12141a";

const TAGS = ["Open weekends", "Open weekdays", "Evening matches", "Booked matches", "Unbooked fields", "Morning matches", "Groups nearby", "Fields nearby"];

// --card-bg, --hue and --glow, and the pill and tag colours the website mixes from them.
const SIDES = {
  play: {
    light: { bg: "#0b1220", hue: "#7dd4f5", glow: "#1d6f93" },
    dark: { bg: "#171c26", hue: "#c9d3e3", glow: "#171c26" },
  },
  manage: {
    light: { bg: "#2c0e25", hue: "#ff9fb8", glow: "#c73a68", pill: "#563e51", tag: "#1b0917" },
    dark: { bg: "#24141f", hue: "#ff9fb8", glow: "#24141f", pill: "#3e303a", tag: "#3e303a" },
  },
};

type Side = { bg: string; hue: string; glow: string };

/** A page fills the window: `top` clears the status bar and the logo, `bottom` the controls. */
type Frame = { width: number; height: number; top: number; bottom: number };

function useDark() {
  return useColorScheme() === "dark";
}

/** A vertical scrim of `color`; each stop is [offset, opacity]. */
function Fade({ color, stops }: { color: string; stops: [number, number][] }) {
  const id = `fade${useId().replace(/:/g, "")}`;
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {stops.map(([offset, opacity]) => (
            <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** The light side cards' head: a glow in the top left and the card's pitch lines beside the title. */
function SideFx({ side, art, width, shift }: { side: Side; art: "box" | "arcs"; width: number; shift: number }) {
  const id = useId().replace(/:/g, "");
  const size = art === "box" ? 236 : 250;
  const left = width - size + (art === "box" ? 58 : 30);
  const top = (art === "box" ? -8 : -40) + shift;
  return (
    <View style={[styles.fx, { height: 300 + shift }]} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={`g${id}`} cx="4%" cy="0%" rx="48%" ry="62%">
            <Stop offset="0" stopColor={side.glow} stopOpacity={0.42} />
            <Stop offset="0.72" stopColor={side.glow} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`h${id}`} cx="100%" cy="12%" rx="42%" ry="58%">
            <Stop offset="0" stopColor={side.hue} stopOpacity={0.13} />
            <Stop offset="0.72" stopColor={side.hue} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="0.18">
            <Stop offset="0.22" stopColor={side.hue} stopOpacity={0} />
            <Stop offset="0.78" stopColor={side.hue} stopOpacity={0.2} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#g${id})`} />
        <Rect width="100%" height="100%" fill={`url(#h${id})`} />
        <G x={left} y={top} scale={size / 200} fill="none" stroke={`url(#s${id})`} strokeWidth={2}>
          {art === "box" ? (
            <>
              <Path d="M24 0V96H176V0" />
              <Path d="M66 0V36H134V0" />
              <Path d="M68 96A36 36 0 0 0 132 96" />
              <Path d="M0 150H200" />
              <Path d="M60 150A40 40 0 0 1 140 150" />
              <Circle cx={100} cy={64} r={4} fill={`url(#s${id})`} stroke="none" />
            </>
          ) : (
            <>
              <Path d="M200 46A46 46 0 0 1 154 0" />
              <Path d="M200 104A104 104 0 0 1 96 0" />
              <Path d="M200 162A162 162 0 0 1 38 0" />
              <Path d="M0 196H200" />
            </>
          )}
        </G>
      </Svg>
    </View>
  );
}

function SideCopy({ side, title, text, top }: { side: Side; title: string; text: string; top: number }) {
  return (
    <Rise delay={80} style={[styles.sideCopy, { paddingTop: top }]}>
      <Text style={[styles.sideTitle, { color: side.hue }]}>{title}</Text>
      <Text style={styles.sideText}>{text}</Text>
    </Rise>
  );
}

/** Just want to play: the players round the globe in light, the night photo in dark. */
export function PlayPage({ width, height, top, bottom }: Frame) {
  const dark = useDark();
  const side = SIDES.play[dark ? "dark" : "light"];
  const u = width / 100;
  const box = width * PHOTO_RATIO;
  const row = box / 2;
  const dip = 5 * u;
  const globe = 1.45 * width;
  const glowId = `glow${useId().replace(/:/g, "")}`;

  return (
    <View style={[styles.page, { width, height, backgroundColor: side.bg }]}>
      {!dark && <SideFx side={side} art="box" width={width} shift={top - 64} />}
      <SideCopy side={side} top={top} title="Just want to play?" text="Find a game near you without calling around." />
      <View style={styles.stage}>
        {dark && (
          <>
            <Image source={IMAGES.playDark} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
            <PhotoFade bg={side.bg} />
          </>
        )}
        <View style={[styles.stageMiddle, { paddingBottom: bottom }]}>
          {!dark && (
            <Rise delay={160} style={{ width, height: box }}>
            <View
              style={{
                position: "absolute",
                left: width / 2 - globe * 0.514,
                bottom: row - globe * 0.339,
                width: globe,
                height: globe * (467 / 700),
              }}>
              <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs>
                  <RadialGradient id={glowId} cx="51.4%" cy="49.3%" rx="24%" ry="36%">
                    <Stop offset="0" stopColor={side.glow} stopOpacity={0.55} />
                    <Stop offset="0.72" stopColor={side.glow} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill={`url(#${glowId})`} />
              </Svg>
              <Image source={IMAGES.globe} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
            </View>
            {PLAYERS.map((role, i) => {
              const k = 1 - ((i - 3) * (i - 3)) / 9;
              const y = row + dip / 2 - dip * k;
              const scale = 1 - 0.16 * (1 - k);
              const lead = i === LEAD;
              const face = (lead ? 17.65 : 14.84) * u;
              const dot = (lead ? 8.5 : 6.9) * u;
              const dotX = lead ? 55.45 * u : (21.92 + i * 10.93) * u;
              const dotY = y - (lead ? 5.41 : 4.81) * u;
              return (
                <Fragment key={role + i}>
                  <View
                    style={[
                      styles.face,
                      {
                        left: (17.31 + i * 10.93) * u - face / 2,
                        bottom: y - face / 2,
                        width: face,
                        height: face,
                        borderWidth: 0.78 * u,
                        borderColor: side.bg,
                        zIndex: lead ? 3 : 1,
                        transform: [{ scale }],
                      },
                    ]}>
                    <Image source={IMAGES.players[i]} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
                  </View>
                  <View
                    style={[
                      styles.role,
                      {
                        left: dotX - dot / 2,
                        bottom: dotY - dot / 2,
                        width: dot,
                        height: dot,
                        backgroundColor: side.hue,
                        borderWidth: 0.55 * u,
                        borderColor: side.bg,
                        zIndex: lead || i === LEAD - 1 ? 4 : 2,
                        transform: [{ scale }],
                      },
                    ]}>
                    <Text style={[styles.roleText, { fontSize: (lead ? 3.2 : 2.55) * u }]}>{role}</Text>
                  </View>
                </Fragment>
              );
            })}
            </Rise>
          )}
        </View>
      </View>
    </View>
  );
}

/** A dark page's photo, faded into the page at its top and foot. */
function PhotoFade({ bg }: { bg: string }) {
  return (
    <>
      <Fade color={bg} stops={[[0, 1], [0.15, 0.62], [0.44, 0]]} />
      <Fade color={bg} stops={[[0.64, 0], [1, 0.78]]} />
    </>
  );
}

/** Manage a field: the pitch fills to ten over the day photo in light, the runner in dark. */
export function ManagePage({ width, height, top, bottom, active }: Frame & { active: boolean }) {
  const dark = useDark();
  const reduced = useReducedMotion();
  const side = SIDES.manage[dark ? "dark" : "light"];
  const u = width / 100;
  const [filled, setFilled] = useState(0);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (active) setSeen(true);
  }, [active]);

  // Counts up to ten the first time the card is in view, and finishes even if it is swiped away.
  useEffect(() => {
    if (!seen) return;
    if (reduced) {
      setFilled(10);
      return;
    }
    let count = 0;
    let timer = setTimeout(function step() {
      count += 1;
      setFilled(count);
      if (count < 10) timer = setTimeout(step, 110);
    }, 500);
    return () => clearTimeout(timer);
  }, [seen, reduced]);

  return (
    <View style={[styles.page, { width, height, backgroundColor: side.bg }]}>
      {dark ? (
        <View style={styles.runner}>
          <Image source={IMAGES.runner} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={0} />
          <Fade color={side.bg} stops={[[0, 1], [0.22, 0]]} />
          <Fade color={side.bg} stops={[[0.5, 0], [1, 0.92]]} />
        </View>
      ) : (
        // Its foot, where the players are, sits just above the buttons.
        <View style={[styles.bright, { top: height * 0.3, bottom: bottom - 70 }]}>
          <Image source={IMAGES.manageBright} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="bottom" transition={0} />
          <Fade color={side.bg} stops={[[0, 1], [0.3, 0.5], [0.5, 0]]} />
          <Fade color={side.bg} stops={[[0.78, 0], [1, 1]]} />
        </View>
      )}
      {!dark && <SideFx side={side} art="arcs" width={width} shift={top - 64} />}
      <SideCopy side={side} top={top} title="Manage a field?" text="Fill your pitch fairly and see who paid at a glance." />
      <Rise delay={160} style={{ height: 32 * u, marginBottom: bottom }}>
        <View
          style={[
            styles.fillPill,
            {
              left: 9.36 * u,
              top: 2 * u,
              width: 81.2 * u,
              height: 16.1 * u,
              gap: 3.6 * u,
              paddingLeft: 1.9 * u,
              paddingRight: 5.2 * u,
              backgroundColor: side.pill,
            },
          ]}>
          <View style={[styles.fillArrow, { width: 12.3 * u, height: 12.3 * u, backgroundColor: side.hue }]}>
            <ArrowUp size={5.6 * u} color={ON_HUE} strokeWidth={2.4} />
          </View>
          <Text style={[styles.fillText, { fontSize: 4.4 * u }]}>Filled</Text>
          <Text style={[styles.fillText, styles.fillCount, { fontSize: 4.4 * u }]}>{filled} of 10</Text>
        </View>
        <View style={[styles.chipRow, { top: 21 * u }]}>
          <View style={[styles.fillChip, { height: 8.5 * u, gap: 1.6 * u, paddingHorizontal: 4 * u, backgroundColor: side.tag }]}>
            <ShieldCheck size={3.9 * u} color={side.hue} />
            <Text style={[styles.chipText, { fontSize: 3.6 * u, color: side.hue }]}>Dues tracked per player</Text>
          </View>
        </View>
      </Rise>
    </View>
  );
}

const PANEL = {
  light: { card: "#ffffff", ink: "#0b1220", ink2: "#5d6673", soft: "#f1f4f2", line: "#e2e7e4", green: "#15803d" },
  dark: { card: "#0f1829", ink: "#ffffff", ink2: "#9aa6b8", soft: "rgba(255, 255, 255, 0.07)", line: "rgba(255, 255, 255, 0.1)", green: "#62d982" },
};

/** A large figure in Kuas Numerals with a small "Birr" set right against it. */
function Birr({ amount, size, color }: { amount: number; size: number; color: string }) {
  return (
    <Text style={{ fontFamily: fonts.numerals, fontSize: size, lineHeight: size * 1.05, color }}>
      {Math.round(amount).toLocaleString("en-US")}
      <Text style={{ fontFamily: fonts.groteskSemibold, fontSize: size * 0.34 }}> Birr</Text>
    </Text>
  );
}

/** The fields card's striped pitch: stripes at 100deg, a light in the top right and the pitch lines. */
function PitchBand({ width, height, dark }: { width: number; height: number; dark: boolean }) {
  const id = useId().replace(/:/g, "");
  const lean = Math.tan((10 * Math.PI) / 180) * height;
  const stripes = [];
  for (let x = -lean - 126; x < width + 126; x += 126) {
    stripes.push(`${x + lean},0 ${x + 63 + lean},0 ${x + 63},${height} ${x},${height}`);
  }
  return (
    <Svg style={StyleSheet.absoluteFill} width={width} height={height} pointerEvents="none">
      <Defs>
        <RadialGradient id={`l${id}`} cx="90%" cy="-10%" rx="80%" ry="110%">
          <Stop offset="0" stopColor={dark ? "#78ffa0" : "#c8ffd2"} stopOpacity={dark ? 0.2 : 0.42} />
          <Stop offset="0.62" stopColor={dark ? "#78ffa0" : "#c8ffd2"} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill={dark ? "#0e5527" : "#15803d"} />
      {stripes.map((points) => (
        <Polygon key={points} points={points} fill={dark ? "#12662f" : "#1a9a48"} />
      ))}
      <Rect width={width} height={height} fill={`url(#l${id})`} />
      <G x={width - 260} y={-30} scale={1.5} fill="none" stroke="#ffffff" strokeOpacity={0.2} strokeWidth={2}>
        <Circle cx={100} cy={100} r={58} />
        <Path d="M100 0V200" />
        <Rect x={6} y={6} width={188} height={188} rx={4} />
        <Circle cx={100} cy={100} r={4} fill="#ffffff" fillOpacity={0.2} stroke="none" />
      </G>
    </Svg>
  );
}

/** Fields available near you: a working price splitter over the listed fields. */
export function FieldsPage({ width, height, top, bottom, fields }: Frame & { fields: FieldWithWeek[] }) {
  const dark = useDark();
  const reduced = useReducedMotion();
  const p = PANEL[dark ? "dark" : "light"];
  // The panel and the band scale from their own font size, as the website's do, held to the screen's height.
  // About 27em across keeps the share row on one line.
  const em = Math.min(16, Math.max(11, Math.min(width * 0.036, height * 0.019)));
  const [index, setIndex] = useState(0);
  const [group, setGroup] = useState(true);
  const [players, setPlayers] = useState(10);
  const [tag, setTag] = useState(0);
  const [band, setBand] = useState(0);

  const field = fields.length ? fields[index % fields.length] : null;
  const price = field ? Number(field.price_per_hour) : 0;
  const share = group ? Math.ceil(price / players) : price;
  const where = field ? [field.name, field.sub_city].filter(Boolean).join(", ") : "Fields in Addis Ababa";

  // The tag rises into its window each time it turns, as the website's km-swap does.
  const swap = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    const timer = setInterval(() => {
      setTag((i) => (i + 1) % TAGS.length);
      swap.set(0);
      swap.set(withTiming(1, { duration: 480, easing: EASE }));
    }, 2400);
    return () => clearInterval(timer);
  }, [reduced, swap]);
  const swapStyle = useAnimatedStyle(() => ({ opacity: swap.get(), transform: [{ translateY: (1 - swap.get()) * 0.8 * em }] }));

  const label = { fontFamily: fonts.grotesk, fontSize: em * 0.9, color: p.ink2 };

  return (
    <View style={[styles.page, { width, height, backgroundColor: p.card }]}>
      <View style={[styles.band, { paddingTop: top, paddingHorizontal: 1.9 * em, paddingBottom: 3.25 * em }]} onLayout={(e) => setBand(e.nativeEvent.layout.height)}>
        {band > 0 && <PitchBand width={width} height={band} dark={dark} />}
        <View style={[styles.bandShade, { height: top + 30 }]} pointerEvents="none">
          <Fade color="#04130a" stops={[[0, 0.42], [1, 0]]} />
        </View>
        <Rise delay={80}>
        <Text style={[styles.bandTitle, { fontSize: 2.6 * em, lineHeight: 2.6 * em * 0.96, marginBottom: 0.45 * em }]}>FIELDS AVAILABLE NEAR YOU</Text>
        <Text style={{ fontFamily: fonts.grotesk, fontSize: em, color: "#ffffff", marginBottom: 0.6 * em }}>See open hours and prices at:</Text>
        <View style={[styles.where, { gap: 0.75 * em, paddingVertical: 0.5 * em, paddingLeft: 0.5 * em, paddingRight: 0.625 * em }]}>
          <View style={[styles.thumb, { width: 2.5 * em, height: 2.5 * em }]}>
            <Image source={photoUrl(field?.image_url)} style={StyleSheet.absoluteFill} contentFit="cover" />
          </View>
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.groteskSemibold, fontSize: em, color: "#0b1220" }}>
            {where}
          </Text>
          {fields.length > 1 && (
            <Pressable
              onPress={() => setIndex((i) => (i + 1) % fields.length)}
              accessibilityRole="button"
              accessibilityLabel="Show another field"
              hitSlop={6}
              style={({ pressed }) => [styles.change, { paddingVertical: 0.57 * em, paddingHorizontal: 1.07 * em }, pressed && styles.pressed]}>
              <Text style={{ fontFamily: fonts.groteskSemibold, fontSize: 0.875 * em, color: "#0d2a14" }}>Change</Text>
            </Pressable>
          )}
        </View>
        </Rise>
      </View>

      <View style={[styles.panel, { backgroundColor: p.card, gap: 1.3 * em, padding: 1.9 * em, paddingBottom: bottom + 0.6 * em }, dark && styles.panelEdge]}>
        <View style={{ gap: 1.05 * em }}>
          <View style={styles.row}>
            <Text style={label}>Price per hour</Text>
            <View style={[styles.tagChip, { height: 2.7 * em, paddingHorizontal: em, gap: 0.7 * em, backgroundColor: p.soft }]}>
              <CalendarDays size={1.06 * em} color={p.ink} />
              <View style={{ width: 1, height: 1.2 * em, backgroundColor: p.line }} />
              <View style={{ height: 1.3 * em, overflow: "hidden" }}>
                <Animated.Text style={[{ fontFamily: fonts.groteskSemibold, fontSize: 0.92 * em, lineHeight: 1.3 * em, color: p.ink }, swapStyle]}>
                  {TAGS[tag]}
                </Animated.Text>
              </View>
              <ChevronRight size={1.06 * em} color={p.ink} />
            </View>
          </View>
          <View style={[styles.row, !field && styles.hidden]}>
            <View style={[styles.sizePill, { paddingVertical: 0.6 * em, paddingHorizontal: 1.1 * em, backgroundColor: p.soft }]}>
              <Text style={{ fontFamily: fonts.brand, fontSize: em, color: p.ink }}>{field?.field_type ?? "5v5"}</Text>
            </View>
            <Birr amount={price} size={2.55 * em} color={p.ink} />
          </View>
        </View>

        <View style={{ gap: 1.05 * em }}>
          <Text style={label}>{group ? "Each player pays" : "You pay"}</Text>
          <View style={[styles.row, styles.wrap, { rowGap: 0.5 * em }]}>
            <View style={[styles.row, { gap: 0.5 * em }]}>
              <View style={[styles.segment, { padding: 0.25 * em, backgroundColor: p.soft }]} accessibilityRole="radiogroup">
                {[false, true].map((g) => (
                  <Pressable
                    key={String(g)}
                    onPress={() => setGroup(g)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: group === g }}
                    style={[styles.segmentBtn, { paddingVertical: 0.6 * em, paddingHorizontal: em }, group === g && { backgroundColor: p.ink }]}>
                    <Text style={{ fontFamily: fonts.groteskSemibold, fontSize: 0.95 * em, color: group === g ? p.card : p.ink2 }}>{g ? "Group" : "Solo"}</Text>
                  </Pressable>
                ))}
              </View>
              {group && (
                <View style={styles.stepper}>
                  <Step em={em} line={p.line} ink={p.ink} label="Fewer players" onPress={() => setPlayers((n) => Math.max(2, n - 1))} icon="minus" />
                  <Text style={{ width: 1.9 * em, textAlign: "center", fontFamily: fonts.numerals, fontSize: 1.15 * em, color: p.ink }}>{players}</Text>
                  <Step em={em} line={p.line} ink={p.ink} label="More players" onPress={() => setPlayers((n) => Math.min(22, n + 1))} icon="plus" />
                </View>
              )}
            </View>
            <View style={[styles.push, !field && styles.hidden]}>
              <Birr amount={share} size={2.55 * em} color={p.green} />
            </View>
          </View>
        </View>

        <View style={{ gap: 0.85 * em, marginTop: 0.35 * em, paddingTop: 1.15 * em, borderTopWidth: 1, borderTopColor: p.line }}>
          <View style={[styles.fact, { gap: 0.85 * em }]}>
            <View style={[styles.factIcon, { width: 2.35 * em, height: 2.35 * em, backgroundColor: dark ? "rgba(74, 222, 128, 0.14)" : "#dcfce7" }]}>
              <MapPin size={1.05 * em} color={dark ? "#6fe091" : "#15803d"} />
            </View>
            <View style={styles.factText}>
              <Text style={{ fontFamily: fonts.grotesk, fontSize: 0.78 * em, color: p.ink2 }}>Where</Text>
              <Text numberOfLines={1} style={{ fontFamily: fonts.groteskSemibold, fontSize: 0.95 * em, color: p.ink }}>
                {where}
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.fact,
              {
                gap: 0.85 * em,
                marginHorizontal: -0.6 * em,
                paddingVertical: 0.7 * em,
                paddingLeft: 0.6 * em,
                paddingRight: 0.8 * em,
                borderRadius: 18,
                backgroundColor: dark ? "rgba(125, 212, 245, 0.08)" : "#eef8fd",
              },
            ]}>
            <View style={[styles.factIcon, { width: 2.35 * em, height: 2.35 * em, backgroundColor: dark ? "rgba(125, 212, 245, 0.14)" : "#d4eefa" }]}>
              <ShieldCheck size={1.05 * em} color={dark ? "#7dd4f5" : "#0369a1"} />
            </View>
            <View style={styles.factText}>
              <Text style={{ fontFamily: fonts.grotesk, fontSize: 0.78 * em, color: p.ink2 }}>Dues</Text>
              <Text style={{ fontFamily: fonts.groteskSemibold, fontSize: 0.95 * em, color: p.ink }}>{group ? "Tracked per player" : "Paid by you"}</Text>
            </View>
            <View style={[styles.sharePill, { paddingVertical: 0.45 * em, paddingHorizontal: 0.9 * em, backgroundColor: dark ? "rgba(125, 212, 245, 0.16)" : "#cdeaf8" }]}>
              <Text style={{ fontFamily: fonts.brand, fontSize: 0.9 * em, color: dark ? "#bfe9fb" : "#075985" }}>{group ? `${players} shares` : "1 share"}</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

function Step({ em, line, ink, label, icon, onPress }: { em: number; line: string; ink: string; label: string; icon: "minus" | "plus"; onPress: () => void }) {
  const Icon = icon === "minus" ? Minus : Plus;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.step, { width: 2.35 * em, height: 2.35 * em, borderColor: line }, pressed && styles.pressedStep]}>
      <Icon size={em} color={ink} strokeWidth={2.4} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { overflow: "hidden" },
  stage: { flex: 1 },
  stageMiddle: { flex: 1, justifyContent: "center" },
  fx: { position: "absolute", left: 0, right: 0, top: 0 },
  bandShade: { position: "absolute", left: 0, right: 0, top: 0 },
  bright: { position: "absolute", left: 0, right: 0 },
  runner: { position: "absolute", left: 0, right: 0, bottom: 0, top: "34%" },
  sideCopy: { gap: 14, paddingHorizontal: 24, paddingBottom: 22 },
  sideTitle: { fontFamily: fonts.groteskSemibold, fontSize: 32, lineHeight: 38, letterSpacing: -0.64 },
  sideText: { fontFamily: fonts.grotesk, fontSize: 17, lineHeight: 24, color: "#ffffff" },
  face: { position: "absolute", borderRadius: 999, overflow: "hidden", backgroundColor: "#222222" },
  role: { position: "absolute", borderRadius: 999, alignItems: "center", justifyContent: "center" },
  roleText: { fontFamily: fonts.brand, color: ON_HUE, letterSpacing: 0.1 },
  fillPill: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.12), 0 9px 18px -9px rgba(0, 0, 0, 0.55)",
  },
  fillArrow: { borderRadius: 999, alignItems: "center", justifyContent: "center" },
  fillText: { fontFamily: fonts.groteskSemibold, color: "#ffffff", letterSpacing: -0.1 },
  fillCount: { marginLeft: "auto", fontVariant: ["tabular-nums"] },
  chipRow: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  fillChip: { flexDirection: "row", alignItems: "center", borderRadius: 999 },
  chipText: { fontFamily: fonts.groteskSemibold },
  bandTitle: { fontFamily: fonts.walpay, color: "#c6f6d5", letterSpacing: 0.2 },
  where: { flexDirection: "row", alignItems: "center", borderRadius: 16, backgroundColor: "#ffffff" },
  thumb: { borderRadius: 999, overflow: "hidden", backgroundColor: "#16233d" },
  change: { borderRadius: 999, backgroundColor: "#bbf7d0" },
  pressed: { transform: [{ scale: 0.96 }] },
  // The band takes whatever height the panel leaves, with its copy centred on the pitch.
  band: { flex: 1, justifyContent: "center", overflow: "hidden" },
  panel: { marginTop: -26, borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  panelEdge: { borderWidth: 1, borderBottomWidth: 0, borderColor: "rgba(255, 255, 255, 0.1)" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  wrap: { flexWrap: "wrap" },
  push: { marginLeft: "auto" },
  hidden: { opacity: 0 },
  tagChip: { flexDirection: "row", alignItems: "center", borderRadius: 999 },
  sizePill: { borderRadius: 999 },
  segment: { flexDirection: "row", borderRadius: 999 },
  segmentBtn: { borderRadius: 999 },
  stepper: { flexDirection: "row", alignItems: "center" },
  step: { borderRadius: 999, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  pressedStep: { transform: [{ scale: 0.94 }] },
  fact: { flexDirection: "row", alignItems: "center" },
  factIcon: { borderRadius: 999, alignItems: "center", justifyContent: "center" },
  factText: { flex: 1, gap: 2, minWidth: 0 },
  sharePill: { borderRadius: 999 },
});
