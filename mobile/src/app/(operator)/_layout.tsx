import { Tabs } from "expo-router";
import { CircleUser, ClipboardList } from "lucide-react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tabIcon, tabOptions } from "@/components/tab-options";
import { useColors } from "@/theme";

export default function OperatorTabs() {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs screenOptions={tabOptions(c, bottom)}>
      <Tabs.Screen
        name="today"
        options={{ title: "Today", tabBarIcon: tabIcon(ClipboardList) }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: "Account", tabBarIcon: tabIcon(CircleUser) }}
      />
    </Tabs>
  );
}
