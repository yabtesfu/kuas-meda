import localFont from "next/font/local";

// The landing's Walpay (A to Z only), for the console's subtitles and the footer's wordmark.
export const walpay = localFont({
  src: "../../app/fonts/walpay-tight.woff2",
  variable: "--font-walpay",
  weight: "100 900",
  display: "swap",
});
