import { Anton_400Regular } from "@expo-google-fonts/anton";
import { Inter_900Black } from "@expo-google-fonts/inter";
import {
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from "@expo-google-fonts/space-grotesk";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { useColorScheme } from "react-native";

import { AuthProvider, useAuth } from "@/lib/auth";
import { useColors } from "@/theme";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme();
  const [loaded, error] = useFonts({
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    Anton_400Regular,
    Inter_900Black,
  });

  if (!loaded && !error) return null;

  return (
    <AuthProvider>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Screens />
    </AuthProvider>
  );
}

function Screens() {
  const c = useColors();
  const { loading, account } = useAuth();

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);

  if (loading) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.canvas } }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={!account}>
        <Stack.Screen name="welcome" options={{ animation: "fade" }} />
        <Stack.Screen name="login" />
        <Stack.Screen name="signup/index" />
        <Stack.Screen name="signup/details" />
      </Stack.Protected>
      <Stack.Protected guard={account?.role === "player"}>
        <Stack.Screen name="(player)" />
        <Stack.Screen name="groups/[id]" />
      </Stack.Protected>
      <Stack.Protected guard={account?.role === "field_operator"}>
        <Stack.Screen name="(operator)" />
      </Stack.Protected>
      <Stack.Screen name="support" />
      <Stack.Screen name="area" />
      <Stack.Screen name="fields/index" />
      <Stack.Screen name="fields/[id]" />
    </Stack>
  );
}
