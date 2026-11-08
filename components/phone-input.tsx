"use client";

// ---------------------------------------------------------------------------
// PhoneInput - country dial code + local number, normalized as you type.
//
// The local part keeps digits only and drops the trunk "0" prefix, so typing
// 0966331110 after +251 becomes 966331110 and the stored value is
// +251966331110 (shown live under the input). The combined number rides in a
// hidden phone_number field, so the server action stays a one-field consumer.
// ---------------------------------------------------------------------------

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { SelectMenu } from "@/components/ui/select-menu";
import { useT } from "@/lib/i18n";
import { PHONE_COUNTRIES, normalizeLocalNumber, splitPhone } from "@/lib/phone-codes";

export function PhoneInput({
  id,
  defaultValue,
  onChange,
}: {
  id: string;
  defaultValue?: string | null;
  /** The normalized number as it changes, for a parent that outlives the input. */
  onChange?: (full: string) => void;
}) {
  const t = useT();
  const initial = splitPhone(defaultValue);
  const [code, setCode] = useState(initial.code);
  const [local, setLocal] = useState(initial.local);

  const full = local ? `+${code}${local}` : "";

  function update(nextCode: string, nextLocal: string) {
    setCode(nextCode);
    setLocal(nextLocal);
    onChange?.(nextLocal ? `+${nextCode}${nextLocal}` : "");
  }

  return (
    <div>
      <div className="flex gap-2">
        <SelectMenu
          aria-label={t("Country code", "የአገር ኮድ")}
          value={code}
          onChange={(next) => update(next, local)}
          options={PHONE_COUNTRIES.map((c) => ({
            value: c.code,
            label: `+${c.code}`,
            hint: c.name,
          }))}
          hintInTrigger={false}
          menuMinWidth={236}
          className="w-[6.25rem] shrink-0"
        />
        <Input
          id={id}
          type="tel"
          inputMode="numeric"
          value={local}
          onChange={(e) => update(code, normalizeLocalNumber(e.target.value))}
          placeholder="966331110"
          autoComplete="tel-national"
        />
      </div>
      <input type="hidden" name="phone_number" value={full} />
      <p className="mt-1 text-xs text-muted-foreground">
        {full
          ? t(`Will be saved as ${full}`, `እንደ ${full} ይቀመጣል`)
          : t("Digits only. A leading 0 is dropped automatically.", "ቁጥሮች ብቻ። መጀመሪያ ላይ ያለ 0 በራስ-ሰር ይወገዳል።")}
      </p>
    </div>
  );
}
