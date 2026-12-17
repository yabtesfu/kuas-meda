import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, processLock } from "@supabase/supabase-js";
import { Platform } from "react-native";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabase = createClient(url, anonKey, {
  auth: {
    // The web build renders once on the server, where AsyncStorage has no window.
    storage: Platform.OS === "web" && typeof window === "undefined" ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    lock: processLock,
  },
});

export const SITE_URL = process.env.EXPO_PUBLIC_SITE_URL || "https://kuas-meda.yabtesfu.workers.dev";

/**
 * A field photo resized by the website's image endpoint. Uploaded photos are
 * full size PNGs of about 3 MB; at 256px wide one is about 12 KB. `width` must
 * be one of Next's sizes (256, 640, 1080...) and the quality one the website
 * allows.
 */
export function photoUrl(path: string | null | undefined, width: 256 | 640 | 1080 = 256) {
  if (!path) return null;
  return `${SITE_URL}/_next/image?url=${encodeURIComponent(path)}&w=${width}&q=75`;
}
