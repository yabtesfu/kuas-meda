import { Alert, Platform } from "react-native";

/** Asks before logging out; the web build has no button alerts, so it logs out straight away. */
export function confirmSignOut(signOut: () => Promise<void>) {
  if (Platform.OS === "web") {
    signOut();
    return;
  }
  Alert.alert("Log out?", "You can log in again with your email and password.", [
    { text: "Cancel", style: "cancel" },
    { text: "Log out", style: "destructive", onPress: () => signOut() },
  ]);
}
