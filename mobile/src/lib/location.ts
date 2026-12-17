import * as Location from "expo-location";
import { useCallback, useEffect, useState } from "react";

export type Point = { latitude: number; longitude: number };

type State = { status: "unknown" | "granted" | "denied"; here: Point | null };

/** Where the phone is, once the player has allowed it. Never asks on its own: `ask` does. */
export function useHere() {
  const [state, setState] = useState<State>({ status: "unknown", here: null });

  const locate = useCallback(async () => {
    const last = await Location.getLastKnownPositionAsync().catch(() => null);
    const fix = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null));
    setState({ status: "granted", here: fix ? { latitude: fix.coords.latitude, longitude: fix.coords.longitude } : null });
  }, []);

  useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then((p) => (p.granted ? locate() : setState({ status: p.canAskAgain ? "unknown" : "denied", here: null })))
      .catch(() => {});
  }, [locate]);

  /** Asks once, in context. True when the player allowed it. */
  const ask = useCallback(async () => {
    const p = await Location.requestForegroundPermissionsAsync().catch(() => null);
    if (p?.granted) await locate();
    else setState({ status: "denied", here: null });
    return !!p?.granted;
  }, [locate]);

  return { ...state, ask };
}

/** Straight line distance in kilometres. */
export function kmBetween(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** "850 m" up to 950 metres, "1.3 km" under twenty, "24 km" past that. */
export function distanceLabel(km: number) {
  if (km < 0.95) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return km < 20 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}
