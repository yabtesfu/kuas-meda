"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PickOption<T extends string> {
  value: T;
  label: string;
  /** One short line under the label. */
  hint?: string;
  icon?: LucideIcon;
  /** The option's own hue, an RGB triple such as "56, 189, 248"; hues label kinds, never a second accent. */
  hue?: string;
}

type Place = { left: number; width: number; top?: number; bottom?: number; maxHeight: number };

/**
 * The console's single choice menu: a pill that names the choice, and a list
 * of options with an icon, a hint and a radio mark. It is portalled into the
 * console root so a scrolling filter row never clips it, follows the arrow
 * keys, Home, End, Enter and Escape, and gives focus back to the pill.
 */
export function PickMenu<T extends string>({
  label,
  title,
  value,
  options,
  onChange,
  icon: Icon,
  quiet,
  className,
  showLabel = false,
  disabled = false,
}: {
  /** Names the control for assistive tech, and shows before the value with `showLabel`. */
  label: string;
  /** The heading over the list, a short question. */
  title?: string;
  value: T;
  options: PickOption<T>[];
  onChange: (v: T) => void;
  icon?: LucideIcon;
  /** The value that means "no filter", drawn quieter than a chosen one. */
  quiet?: T;
  className?: string;
  showLabel?: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState<Place | null>(null);
  const [host, setHost] = useState<Element | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === value) ?? options[0];
  const chosen = quiet !== undefined && value !== quiet;

  const measure = useCallback(() => {
    const el = trigger.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const width = Math.max(r.width, 264);
    const left = Math.min(Math.max(8, r.left), window.innerWidth - width - 8);
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const want = Math.min(420, options.length * 52 + (title ? 44 : 12));
    if (below >= Math.min(want, 260) || below >= above) setPlace({ left, width, top: r.bottom + 6, maxHeight: Math.min(want, below) });
    else setPlace({ left, width, bottom: window.innerHeight - r.top + 6, maxHeight: Math.min(want, above) });
  }, [options.length, title]);

  const openMenu = () => {
    if (disabled) return;
    setHost(trigger.current?.closest(".pk") ?? document.body);
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    measure();
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  };
  const pick = (i: number) => {
    const o = options[i];
    if (!o) return;
    onChange(o.value);
    close();
  };

  useLayoutEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.focus();
  }, [open, active]);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!list.current?.contains(t) && !trigger.current?.contains(t)) close(false);
    };
    const away = (e: Event) => {
      if (list.current && e.target instanceof Node && list.current.contains(e.target)) return;
      close(false);
    };
    document.addEventListener("pointerdown", down);
    window.addEventListener("resize", away);
    window.addEventListener("scroll", away, true);
    return () => {
      document.removeEventListener("pointerdown", down);
      window.removeEventListener("resize", away);
      window.removeEventListener("scroll", away, true);
    };
  }, [open]);

  const onListKey = (e: React.KeyboardEvent) => {
    const last = options.length - 1;
    if (e.key === "ArrowDown") setActive((a) => (a >= last ? 0 : a + 1));
    else if (e.key === "ArrowUp") setActive((a) => (a <= 0 ? last : a - 1));
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(last);
    else if (e.key === "Enter" || e.key === " ") pick(active);
    else if (e.key === "Escape") close();
    else if (e.key === "Tab") close(false);
    else return;
    e.preventDefault();
  };

  const TriggerIcon = Icon ?? current?.icon;
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={cn("pk-pick", chosen && "is-chosen", open && "is-open", className)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={`${label}: ${current?.label ?? ""}`}
        disabled={disabled}
        onClick={() => (open ? close(false) : openMenu())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            openMenu();
          }
        }}
      >
        {TriggerIcon && (
          <span className="pk-pick__ic" aria-hidden>
            <TriggerIcon className="h-3.5 w-3.5" strokeWidth={2} />
          </span>
        )}
        {showLabel && <span className="pk-pick__label">{label}</span>}
        <span className="pk-pick__value">{current?.label}</span>
        <ChevronDown className="pk-pick__chev h-3.5 w-3.5" aria-hidden />
      </button>
      {open &&
        place &&
        host &&
        createPortal(
          <div
            ref={list}
            id={id}
            role="listbox"
            aria-label={title ?? label}
            className="pk-pickmenu"
            style={{ left: place.left, width: place.width, top: place.top, bottom: place.bottom, maxHeight: place.maxHeight, transformOrigin: place.top !== undefined ? "top" : "bottom" } as CSSProperties}
            onKeyDown={onListKey}
          >
            {title && <p className="pk-pickmenu__title">{title}</p>}
            {options.map((o, i) => {
              const OIcon = o.icon;
              const on = o.value === value;
              return (
                <div
                  key={o.value}
                  role="option"
                  aria-selected={on}
                  tabIndex={i === active ? 0 : -1}
                  data-i={i}
                  className={cn("pk-pickmenu__opt", on && "is-on")}
                  onClick={() => pick(i)}
                  onMouseMove={() => i !== active && setActive(i)}
                >
                  {OIcon && (
                    <span className="pk-pickmenu__chip" style={o.hue ? ({ "--hue": o.hue } as CSSProperties) : undefined} aria-hidden>
                      <OIcon className="h-4 w-4" strokeWidth={1.9} />
                    </span>
                  )}
                  <span className="pk-pickmenu__text">
                    <b>{o.label}</b>
                    {o.hint && <small>{o.hint}</small>}
                  </span>
                  <span className="pk-pickmenu__radio" aria-hidden>
                    {on && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                </div>
              );
            })}
          </div>,
          host,
        )}
    </>
  );
}
