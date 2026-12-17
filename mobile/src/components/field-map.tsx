import { Image } from "expo-image";
import { MapPin, Navigation } from "lucide-react-native";
import { useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, photo, radius } from "@/theme";

// The website's map tiles (components/fields/km-map.tsx): Esri imagery, no key needed.
const TILES = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile";
const ZOOM = 18;
// Zoom 18 tiles drawn at 128pt look like zoom 17 at twice the sharpness.
const TILE = 128;
const HEIGHT = 176;

/** Opens the phone's maps app on the spot: Apple Maps on iOS, the chooser on Android, Google Maps elsewhere. */
export function openInMaps(lat: number, lng: number, name: string) {
  const label = encodeURIComponent(name);
  const web = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  const url = Platform.select({
    ios: `maps://?q=${label}&ll=${lat},${lng}`,
    android: `geo:${lat},${lng}?q=${lat},${lng}(${label})`,
    default: web,
  });
  Linking.openURL(url).catch(() => Linking.openURL(web));
}

/** A satellite view centred on the pitch with a pin; tapping it opens the maps app there. */
export function FieldMap({ lat, lng, name, place }: { lat: number; lng: number; name: string; place: string }) {
  const [width, setWidth] = useState(0);
  const scale = 2 ** ZOOM * TILE;
  const px = ((lng + 180) / 360) * scale;
  const sin = Math.sin((lat * Math.PI) / 180);
  const py = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale;
  const left = px - width / 2;
  const top = py - HEIGHT / 2;

  const tiles: { x: number; y: number }[] = [];
  if (width)
    for (let x = Math.floor(left / TILE); x <= Math.floor((left + width) / TILE); x++)
      for (let y = Math.floor(top / TILE); y <= Math.floor((top + HEIGHT) / TILE); y++) tiles.push({ x, y });

  return (
    <Pressable
      onPress={() => openInMaps(lat, lng, name)}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="link"
      accessibilityLabel={`${name}, ${place}. Open in your maps app`}
      style={({ pressed }) => [styles.map, pressed && { opacity: 0.9 }]}>
      {tiles.map(({ x, y }) => (
        <Image
          key={`${x}-${y}`}
          source={`${TILES}/${ZOOM}/${y}/${x}`}
          style={[styles.tile, { left: x * TILE - left, top: y * TILE - top }]}
          transition={150}
          accessible={false}
        />
      ))}
      <View style={styles.pinWrap} pointerEvents="none">
        <View style={styles.pin}>
          <MapPin size={22} color={photo.ink} fill={photo.deep} strokeWidth={2} />
        </View>
        <View style={styles.pinShadow} />
      </View>
      <View style={styles.foot} pointerEvents="none">
        <View style={styles.where}>
          <Text style={styles.place} numberOfLines={1}>
            {place}
          </Text>
          <Text style={styles.credit} numberOfLines={1}>
            © Esri, Maxar, Earthstar Geographics
          </Text>
        </View>
        <View style={styles.open}>
          <Navigation size={14} color={photo.night} strokeWidth={2.4} />
          <Text style={styles.openText}>Open in Maps</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  map: { height: HEIGHT, borderRadius: radius.tile, overflow: "hidden", backgroundColor: "#1b2a1f" },
  tile: { position: "absolute", width: TILE, height: TILE },
  pinWrap: { position: "absolute", left: "50%", top: "50%", marginLeft: -22, marginTop: -40, alignItems: "center" },
  pin: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: photo.deep,
    borderWidth: 3,
    borderColor: photo.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  pinShadow: { width: 12, height: 5, borderRadius: 3, backgroundColor: "rgba(0, 0, 0, 0.45)", marginTop: 4 },
  foot: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    padding: 10,
    backgroundColor: "rgba(4, 8, 16, 0.5)",
  },
  where: { flex: 1, gap: 2 },
  place: { fontFamily: fonts.semibold, fontSize: 13.5, color: photo.ink },
  credit: { fontFamily: fonts.medium, fontSize: 10, color: photo.soft },
  open: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: photo.glow },
  openText: { fontFamily: fonts.semibold, fontSize: 13, color: photo.night },
});
