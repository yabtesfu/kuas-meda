import { Anton_400Regular } from "@expo-google-fonts/anton";
import { Archivo_800ExtraBold } from "@expo-google-fonts/archivo";
import {
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
} from "@expo-google-fonts/montserrat";
import { SpaceGrotesk_400Regular, SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold } from "@expo-google-fonts/space-grotesk";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { useColorScheme, View } from "react-native";

import { IntroOverlay } from "@/components/intro-overlay";
import { AuthProvider, useAuth } from "@/lib/auth";
import { SPLASH_FADE } from "@/lib/motion";
import { useColors } from "@/theme";

SplashScreen.preventAutoHideAsync();
// IntroOverlay hides the splash once it is laid out on screen.
SplashScreen.setOptions({ fade: true, duration: SPLASH_FADE });

export default function RootLayout() {
  const scheme = useColorScheme();
  const [loaded, error] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Anton_400Regular,
    SpaceGrotesk_400Regular,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    Archivo_800ExtraBold,
    // The website's Walpay (app/fonts/walpay-tight.woff2 with its rebuilt metrics), capitals only.
    WalpayTight: require("../../assets/fonts/Walpay-Tight.ttf"),
    // The website's Kuas Numerals (app/fonts/kuas-numerals.woff2), digits only.
    KuasNumerals: require("../../assets/fonts/KuasNumerals.ttf"),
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
  const [intro, setIntro] = useState(true);
  const endIntro = useCallback(() => setIntro(false), []);

  if (loading) return null;

  return (
    <View style={{ flex: 1 }}>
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
          <Stack.Screen name="chat/[id]" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="booked" options={{ animation: "fade", gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={account?.role === "field_operator"}>
          <Stack.Screen name="(operator)" />
        </Stack.Protected>
        <Stack.Screen name="support" />
        <Stack.Screen name="area" />
        <Stack.Screen name="search" />
        <Stack.Screen name="fields/index" />
        <Stack.Screen name="fields/[id]" />
      </Stack>
      {/* A player's logo lands on Home's photo; signed out, only the pin lands on the welcome pages. */}
      {intro && <IntroOverlay onDone={endIntro} onPhoto={account?.role === "player"} markOnly={!account} />}
    </View>
  );
}
