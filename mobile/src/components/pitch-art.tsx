import { useId } from "react";
import { StyleSheet } from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Rect, Stop } from "react-native-svg";

/** A pitch drawn from above, for a field with no photo yet; never another field's picture. */
export function PitchArt() {
  const id = `pitchArt${useId().replace(/:/g, "")}`;
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#166534" />
          <Stop offset="1" stopColor="#0f3d22" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="160" height="100" fill={`url(#${id})`} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <Rect key={i} x={i * 20} y="0" width="10" height="100" fill="#ffffff" opacity={0.04} />
      ))}
      <Rect x="12" y="10" width="136" height="80" rx="3" fill="none" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1.4} />
      <Line x1="80" y1="10" x2="80" y2="90" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1.4} />
      <Circle cx="80" cy="50" r="13" fill="none" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1.4} />
      <Rect x="12" y="32" width="16" height="36" fill="none" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1.4} />
      <Rect x="132" y="32" width="16" height="36" fill="none" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1.4} />
    </Svg>
  );
}
