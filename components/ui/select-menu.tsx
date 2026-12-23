"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, type LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn, pageZoom } from "@/lib/utils";

export interface SelectMenuOption {
  value: string;
  label: string;
  /** Quieter text after the label, such as an operator's sub city. */
  hint?: string;
  /** Drawn in a tile before the label; a menu gives every option one or none. */
  icon?: LucideIcon;
  /** The tile's own hue as an RGB triple ("56, 189, 248"); hues label kinds, never a second accent. */
  hue?: string;
}

type Placement = {
  left: number;
  width: number;
  maxHeight: number;
  top?: number;
  bottom?: number;
  up: boolean;
};

/**
 * A select whose option list is drawn by the page, not the operating system.
 *
 * Controlled through `value` and `onChange`, or left to keep its own value
 * from `defaultValue`. With `name` it posts like a native select. The list
 * is portalled to the body and placed against the trigger, so a scrolling
 * card or dialog never clips it, and it opens upwards when the room is above.
 */
export function SelectMenu({
  id,
  name,
  value,
  defaultValue,
  options,
  onChange,
  disabled,
  className,
  hintInTrigger = true,
  menuMinWidth = 176,
  title,
  "aria-label": ariaLabel,
}: {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  options: SelectMenuOption[];
  onChange?: (value: string) => void;
  disabled?: boolean;
  className?: string;
  /** False keeps a narrow trigger to the label alone, such as a dial code. */
  hintInTrigger?: boolean;
  /** The list is at least this wide, and never narrower than the trigger. */
  menuMinWidth?: number;
  /** A short heading over the options, such as "Pick a pitch size". */
  title?: string;
  "aria-label"?: string;
}) {
  const t = useT();
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value ?? "");
  const current = value ?? inner;
  const selected = options.find((o) => o.value === current);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState<Placement | null>(null);
  const searchable = options.length > 8;
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(q)) : options;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  function close(refocus: boolean) {
    setOpen(false);
    setQuery("");
    if (refocus) triggerRef.current?.focus();
  }

  function pick(next: string) {
    if (value === undefined) setInner(next);
    onChange?.(next);
    close(true);
  }

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) {
      setPlace(null);
      return;
    }
    // The list is fixed inside a page that may be zoomed (the guest pages run at 85%), so
    // the trigger's screen position is divided into the page's own px.
    const z = pageZoom();
    const b = triggerRef.current.getBoundingClientRect();
    const r = { left: b.left / z, top: b.top / z, bottom: b.bottom / z, width: b.width / z };
    const vw = window.innerWidth / z;
    const vh = window.innerHeight / z;
    const below = vh - r.bottom - 12;
    const above = r.top - 12;
    const up = below < 200 && above > below;
    const width = Math.max(r.width, menuMinWidth);
    setPlace({
      left: Math.max(12, Math.min(r.left, vw - width - 12)),
      width,
      maxHeight: Math.min(320, up ? above : below),
      up,
      ...(up ? { bottom: vh - r.top + 6 } : { top: r.bottom + 6 }),
    });
  }, [open, menuMinWidth]);

  // Focus lands on the chosen option, scrolled into view.
  useEffect(() => {
    if (!place) return;
    const list = listRef.current;
    if (searchable) {
      list?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
      list?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
      return;
    }
    const target =
      list?.querySelector<HTMLElement>('[aria-selected="true"]') ??
      list?.querySelector<HTMLElement>('[role="option"]');
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  }, [place]);

  // The list is fixed to where the trigger was, so anything that moves the
  // trigger closes it: a scroll outside the list, a resize, a click elsewhere.
  useEffect(() => {
    if (!open) return;
    const inside = (node: EventTarget | null) =>
      node instanceof Node &&
      (listRef.current?.contains(node) || triggerRef.current?.contains(node));
    const onDown = (e: PointerEvent) => {
      if (!inside(e.target)) setOpen(false);
    };
    const onScroll = (e: Event) => {
      if (!(e.target instanceof Node && listRef.current?.contains(e.target))) {
        setOpen(false);
      }
    };
    const onResize = () => setOpen(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  function onListKey(e: React.KeyboardEvent) {
    const items = [
      ...(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []),
    ];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      items[(at + step + items.length) % items.length]?.focus();
    } else if ((e.key === "Home" || e.key === "End") && at >= 0) {
      e.preventDefault();
      items[e.key === "Home" ? 0 : items.length - 1]?.focus();
    } else if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      // A dialog around this select listens for Escape too; only the list closes.
      e.stopPropagation();
      close(true);
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel ? `${ariaLabel}: ${selected?.label ?? ""}` : undefined}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={cn(
          "kx-sel flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-left text-sm transition-colors hover:border-pitch/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50",
          open && "is-open border-pitch/60",
          className,
        )}
      >
        <span className="min-w-0 truncate">
          {selected?.label}
          {hintInTrigger && selected?.hint && <span className="kx-sel__hint">{selected.hint}</span>}
        </span>
        <span className="kx-sel__chev" aria-hidden>
          <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180")} />
        </span>
      </button>
      {name && <input type="hidden" name={name} value={current} />}

      {open &&
        place &&
        createPortal(
          <div
            ref={listRef}
            role="listbox"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabel ? undefined : id}
            onKeyDown={onListKey}
            style={{ left: place.left, width: place.width, maxHeight: place.maxHeight, top: place.top, bottom: place.bottom }}
            data-side={place.up ? "up" : "down"}
            className={cn("km-menu-pop kx-sel__list", options.some((o) => o.icon) && "has-icons")}
          >
            {title && <p className="kx-sel__title">{title}</p>}
            {searchable && (
              <label className="kx-sel__search">
                <Search className="h-4 w-4 shrink-0" aria-hidden />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      e.stopPropagation();
                      listRef.current?.querySelector<HTMLElement>('[role="option"]')?.focus();
                    } else if (e.key === "Enter" && shown[0]) {
                      e.preventDefault();
                      pick(shown[0].value);
                    }
                  }}
                  placeholder={t("Search")}
                  aria-label={t("Search the list")}
                />
              </label>
            )}
            <div className="kx-sel__scroll ax-scroll">
              {shown.map((o) => {
                const on = o.value === current;
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => pick(o.value)}
                    className="kx-sel__opt"
                    style={o.hue ? ({ "--hue": o.hue } as CSSProperties) : undefined}
                  >
                    {o.icon && (
                      <span className="kx-sel__tile" aria-hidden>
                        <o.icon />
                      </span>
                    )}
                    <span className="kx-sel__text">
                      <span>{o.label}</span>
                      {o.hint && <small>{o.hint}</small>}
                    </span>
                    <span className="kx-sel__tick" aria-hidden>
                      <Check />
                    </span>
                  </button>
                );
              })}
              {shown.length === 0 && <p className="kx-sel__none">{t("Nothing matches")}</p>}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
