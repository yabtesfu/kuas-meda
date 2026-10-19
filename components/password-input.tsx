"use client";

import { useState } from "react";
import { Check, Eye, EyeOff, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PASSWORD_RULES } from "@/lib/auth/password-policy";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * A password field with the show/hide eye on the label bar (left side, right
 * beside the label) and an optional live policy checklist beneath it.
 *
 * The eye is a toggle: one press shows the password, the next hides it again.
 * It is kept OUT of the tab order so tabbing goes label-input-next-field, and
 * the input keeps a real autocomplete role so password managers (iPhone,
 * Google, browsers) offer to save and autofill.
 */
export function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
  showPolicy = false,
  className,
  labelEnd,
  icon,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "new-password" | "current-password";
  placeholder?: string;
  /** Render the live rule checklist under the field (signup / reset). */
  showPolicy?: boolean;
  className?: string;
  /** Optional extra element on the right of the label bar (e.g. "Forgot?"). */
  labelEnd?: React.ReactNode;
  /** Optional icon drawn inside the field, on the left. */
  icon?: React.ReactNode;
}) {
  const t = useT();
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2">
          <Label htmlFor={id} className="mb-0">
            {label}
          </Label>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setVisible((v) => !v)}
            aria-pressed={visible}
            aria-label={
              visible
                ? t("Hide password", "የይለፍ ቃል ደብቅ")
                : t("Show password", "የይለፍ ቃል አሳይ")
            }
            className="grid h-6 w-6 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:bg-muted"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </span>
        {labelEnd}
      </div>
      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
            {icon}
          </span>
        )}
        <Input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={cn(icon && "pl-10", className)}
        />
      </div>
      {showPolicy && (
        <ul className="mt-2 grid gap-1 sm:grid-cols-2" aria-live="polite">
          {PASSWORD_RULES.map((rule) => {
            const ok = rule.test(value);
            return (
              <li
                key={rule.key}
                className={cn(
                  "flex items-center gap-1.5 text-xs transition-colors",
                  ok
                    ? "text-pitch-dark dark:text-pitch-light"
                    : "text-muted-foreground",
                )}
              >
                {ok ? (
                  <Check className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <X className="h-3.5 w-3.5 shrink-0 opacity-50" />
                )}
                {t(rule.en, rule.am)}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
