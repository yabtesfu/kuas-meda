import { router, useCanGoBack } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PHOTOS, PhotoStage } from "@/components/photo-stage";
import { displayCase, fonts, photo, useColors } from "@/theme";

/** The floodlit pitch fading into the page, with the screen's title set over the fade. */
export function AuthHeader({ title, lead, right }: { title: string; lead?: string; right?: ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const canGoBack = useCanGoBack();
  return (
    <View style={[styles.band, { paddingTop: insets.top + 4 }]}>
      <PhotoStage source={PHOTOS.floodlit} fadeTo={c.canvas} />
      <View style={styles.top}>
        <Pressable
          onPress={() => (canGoBack ? router.back() : router.replace("/welcome"))}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={12}>
          <ChevronLeft size={26} color={photo.ink} strokeWidth={2.2} />
        </Pressable>
        {right}
      </View>
      <View style={styles.copy}>
        <Text style={[styles.title, { color: c.ink }]}>{displayCase(title)}</Text>
        {lead && <Text style={[styles.lead, { color: c.muted }]}>{lead}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { minHeight: 270, justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 4 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 36 },
  copy: { paddingHorizontal: 8, gap: 6 },
  title: { fontFamily: fonts.display, fontSize: 46, lineHeight: 54, paddingTop: 4 },
  lead: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 20 },
});
