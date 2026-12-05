import AsyncStorage from "@react-native-async-storage/async-storage";
import { AREA_PREFIX, areaById } from "@places";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

const KEY = "kuas-area";

/** "all", a sub city's name, or "area:<id>" for a neighbourhood (the website's place filter values). */
export type Area = string;

/**
 * The saved area: null when none was chosen yet, undefined while reading.
 * Read again whenever the screen comes into focus, so a change made on the
 * area screen shows on return.
 */
export function useArea() {
  const [area, setArea] = useState<Area | null | undefined>(undefined);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem(KEY)
        .then(setArea)
        .catch(() => setArea(null));
    }, []),
  );

  const choose = useCallback(async (next: Area) => {
    setArea(next);
    await AsyncStorage.setItem(KEY, next).catch(() => {});
  }, []);

  return [area, choose] as const;
}

export function areaName(area: Area) {
  if (area === "all") return "Addis Ababa";
  if (area.startsWith(AREA_PREFIX)) return areaById(area.slice(AREA_PREFIX.length))?.name ?? "Addis Ababa";
  return area;
}
