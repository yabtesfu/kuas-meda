"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectMenuOption {
  value: string;
  label: string;
  /** Quieter text after the label, such as an operator's sub city. */
  hint?: string;
}

type Placement = {
  left: number;
  width: number;
  maxHeight: number;
  top?: number;
  bottom?: number;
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
  "aria-label"?: string;
}) {
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value ?? "");
  const current = value ?? inner;
  const selected = options.find((o) => o.value === current);

  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<Placement | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  function close(refocus: boolean) {
    setOpen(false);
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
    const r = triggerRef.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const up = below < 200 && above > below;
    const width = Math.max(r.width, menuMinWidth);
    setPlace({
      left: Math.max(12, Math.min(r.left, window.innerWidth - width - 12)),
      width,
      maxHeight: Math.min(288, up ? above : below),
      ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
    });
  }, [open, menuMinWidth]);

  // Focus lands on the chosen option, scrolled into view.
  useEffect(() => {
    if (!place) return;
    const list = listRef.current;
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
    } else if (e.key === "Home" || e.key === "End") {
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
          "flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-left text-sm transition-colors hover:border-pitch/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50",
          open && "border-pitch/60",
          className,
        )}
      >
        <span className="min-w-0 truncate">
          {selected?.label}
          {hintInTrigger && selected?.hint && (
            <span className="text-muted-foreground"> · {selected.hint}</span>
          )}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180 text-pitch",
          )}
        />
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
            style={place}
            className="km-menu-pop ad-scroll fixed z-[70] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-1.5 text-foreground shadow-[0_24px_60px_-24px_rgba(11,18,32,0.45)] dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)]"
          >
            {options.map((o) => {
              const on = o.value === current;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => pick(o.value)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[0.84rem] font-semibold outline-none transition-colors hover:bg-muted focus-visible:bg-muted",
                    on && "text-pitch-dark dark:text-pitch-light",
                  )}
                >
                  <span className="min-w-0 truncate">
                    {o.label}
                    {o.hint && (
                      <span className="font-normal text-muted-foreground"> · {o.hint}</span>
                    )}
                  </span>
                  {on && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
