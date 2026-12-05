import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { PHOTOS } from "@/components/photo-stage";
import { lineup } from "@/lib/fields";
import { displayCase, fonts } from "@/theme";

const GAP = 12;
const ROTATION = [PHOTOS.floodlit, PHOTOS.bibs, PHOTOS.warmup, PHOTOS.circle];

/** A snapping row of photo cards, one per pitch size plus All; the card in the middle is the filter. */
export function SizeDeck({ sizes, value, onChange }: { sizes: string[]; value: string | null; onChange: (size: string | null) => void }) {
  const { width } = useWindowDimensions();
  const card = Math.min(width * 0.64, 300);
  const step = card + GAP;
  const side = (width - card) / 2;
  const options = [null, ...sizes];
  const deck = useAnimatedRef<Animated.ScrollView>();
  const x = useSharedValue(Math.max(0, options.indexOf(value)) * step);

  const onScroll = useAnimatedScrollHandler((e) => {
    x.set(e.contentOffset.x);
  });

  const settle = (offset: number) => {
    const i = Math.max(0, Math.min(options.length - 1, Math.round(offset / step)));
    if (options[i] !== value) onChange(options[i]);
  };

  return (
    <Animated.ScrollView
      ref={deck}
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={step}
      decelerationRate="fast"
      contentContainerStyle={{ paddingHorizontal: side, gap: GAP }}
      onScroll={onScroll}
      scrollEventThrottle={16}
      onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.x)}>
      {options.map((size, i) => (
        <Card
          key={size ?? "all"}
          index={i}
          x={x}
          step={step}
          width={card}
          size={size}
          onPress={() => {
            deck.current?.scrollTo({ x: i * step, animated: true });
            onChange(size);
          }}
        />
      ))}
    </Animated.ScrollView>
  );
}

function Card({
  size,
  index,
  x,
  step,
  width,
  onPress,
}: {
  size: string | null;
  index: number;
  x: SharedValue<number>;
  step: number;
  width: number;
  onPress: () => void;
}) {
  const style = useAnimatedStyle(() => {
    const d = Math.min(1, Math.abs(x.get() / step - index));
    return { opacity: interpolate(d, [0, 1], [1, 0.55]), transform: [{ scale: interpolate(d, [0, 1], [1, 0.86]) }] };
  });
  const players = size ? lineup(size) : null;
  return (
    <Animated.View style={[{ width }, style]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={size ? `${size} pitches` : "All pitches"}
        style={styles.card}>
        <Image source={ROTATION[index % ROTATION.length]} style={StyleSheet.absoluteFill} contentFit="cover" />
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <LinearGradient id={`deck${index}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#04080f" stopOpacity={0.15} />
              <Stop offset="1" stopColor="#04080f" stopOpacity={0.72} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#deck${index})`} />
        </Svg>
        <View style={styles.copy}>
          <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
            {displayCase(size ?? "All pitches")}
          </Text>
          <Text style={styles.sub}>{players ? `${players} players` : "Every size"}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { height: 210, borderRadius: 28, overflow: "hidden", justifyContent: "center", alignItems: "center" },
  copy: { alignItems: "center", paddingHorizontal: 14 },
  // Anton's line height stays above its size, or iOS clips the capitals.
  title: { fontFamily: fonts.display, fontSize: 52, lineHeight: 62, paddingTop: 4, color: "#f4f7f2" },
  sub: { fontFamily: fonts.semibold, fontSize: 14, color: "rgba(255, 255, 255, 0.85)" },
});
