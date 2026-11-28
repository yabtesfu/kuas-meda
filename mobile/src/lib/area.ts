import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

const KEY = "kuas-area";

/** A sub city name, or "all" for every sub city of Addis Ababa. */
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
  return area === "all" ? "Addis Ababa" : area;
}
