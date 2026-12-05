import { Tabs } from "expo-router";
import { CalendarDays, CircleUser, Goal, Users } from "lucide-react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tabIcon, tabOptions } from "@/components/tab-options";
import { useColors } from "@/theme";

export default function PlayerTabs() {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs screenOptions={tabOptions(c, bottom)}>
      <Tabs.Screen
        name="explore"
        options={{ title: "Fields", tabBarIcon: tabIcon(Goal) }}
      />
      <Tabs.Screen
        name="groups"
        options={{ title: "Groups", tabBarIcon: tabIcon(Users) }}
      />
      <Tabs.Screen
        name="matches"
        options={{ title: "Matches", tabBarIcon: tabIcon(CalendarDays) }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: "Profile", tabBarIcon: tabIcon(CircleUser) }}
      />
    </Tabs>
  );
}
