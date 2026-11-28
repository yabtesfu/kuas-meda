import { Tabs } from "expo-router";
import { CircleUser, ClipboardList } from "lucide-react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tabOptions } from "@/components/tab-options";
import { useColors } from "@/theme";

export default function OperatorTabs() {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs screenOptions={tabOptions(c, bottom)}>
      <Tabs.Screen
        name="today"
        options={{ title: "Today", tabBarIcon: ({ color }) => <ClipboardList size={22} color={color} strokeWidth={2} /> }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: "Account", tabBarIcon: ({ color }) => <CircleUser size={22} color={color} strokeWidth={2} /> }}
      />
    </Tabs>
  );
}
