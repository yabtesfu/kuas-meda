import { Eye, EyeOff, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";

import { fonts, radius, useColors } from "@/theme";

/** A pill input with a leading icon. `secret` adds the show and hide eye; `prefix` sits before the text. */
export function TextField({
  icon: Icon,
  secret,
  prefix,
  invalid,
  ...input
}: TextInputProps & { icon: LucideIcon; secret?: boolean; prefix?: string; invalid?: boolean }) {
  const c = useColors();
  const [show, setShow] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        styles.field,
        {
          backgroundColor: c.card,
          borderColor: invalid ? c.bad : focused ? c.accentInk : c.hairline,
        },
      ]}>
      <Icon size={18} color={c.muted} strokeWidth={2} />
      {prefix && <Text style={[styles.prefix, { color: c.ink }]}>{prefix}</Text>}
      <TextInput
        placeholderTextColor={c.muted}
        autoCapitalize="none"
        secureTextEntry={secret && !show}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, { color: c.ink }]}
        {...input}
      />
      {secret && (
        <Pressable
          onPress={() => setShow(!show)}
          accessibilityRole="button"
          accessibilityLabel={show ? "Hide password" : "Show password"}
          hitSlop={10}>
          {show ? <EyeOff size={18} color={c.muted} strokeWidth={2} /> : <Eye size={18} color={c.muted} strokeWidth={2} />}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 54,
    borderRadius: radius.pill,
    borderWidth: 2,
    paddingHorizontal: 18,
  },
  prefix: { fontFamily: fonts.semibold, fontSize: 16 },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 16, height: "100%" },
});
