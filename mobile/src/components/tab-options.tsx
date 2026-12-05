import type { BottomTabNavigationOptions } from "expo-router/tabs";
import type { LucideIcon } from "lucide-react-native";
import { View, type ColorValue } from "react-native";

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
      height: 66 + bottom,
      paddingTop: 0,
      paddingBottom: Math.max(bottom, 8),
    },
    tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 15 },
    sceneStyle: { backgroundColor: c.canvas },
    // Tabs are peers, so switching between them does not animate.
    animation: "none",
  };
}

/** A tab icon with a short bar on the bar's top edge above the current tab. */
export function tabIcon(Icon: LucideIcon) {
  return function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return (
      <View style={{ alignItems: "center", paddingTop: 9 }}>
        <View
          style={{
            position: "absolute",
            top: 0,
            width: 28,
            height: 3,
            borderBottomLeftRadius: 3,
            borderBottomRightRadius: 3,
            backgroundColor: focused ? color : "transparent",
          }}
        />
        <Icon size={23} color={color} strokeWidth={focused ? 2.4 : 2} />
      </View>
    );
  };
}
