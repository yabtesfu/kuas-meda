import type { BottomTabNavigationOptions } from "expo-router/tabs";

import { fonts, type Colors } from "@/theme";

/** Shared look of the player and operator tab bars; `bottom` is the safe area inset. */
export function tabOptions(c: Colors, bottom: number): BottomTabNavigationOptions {
  return {
    headerShown: false,
    tabBarActiveTintColor: c.accentInk,
    tabBarInactiveTintColor: c.muted,
    // Each item is 5px padding, a 28px icon and the label: the default 49px
    // bar leaves the label about 7px and clips it, so the bar is sized here.
    tabBarStyle: {
      backgroundColor: c.card,
      borderTopColor: c.hairline,
      height: 64 + bottom,
      paddingTop: 0,
      paddingBottom: Math.max(bottom, 8),
    },
    tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 15 },
    sceneStyle: { backgroundColor: c.canvas },
  };
}
