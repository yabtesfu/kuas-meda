import { Tabs } from "expo-router";
import { CalendarDays, CircleUser, Goal, Users } from "lucide-react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tabOptions } from "@/components/tab-options";
import { useColors } from "@/theme";

export default function PlayerTabs() {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs screenOptions={tabOptions(c, bottom)}>
      <Tabs.Screen
        name="explore"
        options={{ title: "Fields", tabBarIcon: ({ color }) => <Goal size={22} color={color} strokeWidth={2} /> }}
      />
      <Tabs.Screen
        name="groups"
        options={{ title: "Groups", tabBarIcon: ({ color }) => <Users size={22} color={color} strokeWidth={2} /> }}
      />
      <Tabs.Screen
        name="matches"
        options={{ title: "Matches", tabBarIcon: ({ color }) => <CalendarDays size={22} color={color} strokeWidth={2} /> }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: "Profile", tabBarIcon: ({ color }) => <CircleUser size={22} color={color} strokeWidth={2} /> }}
      />
    </Tabs>
  );
}
