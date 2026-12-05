"use client";

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * A save button that changes in place: its label, Saving with a spinner, then Saved with a check
 * for a moment. Every label sits in the same cell, so the widest sets the width and nothing moves.
 */
export function StatusButton({
  pending,
  saved,
  label,
  busyLabel,
  doneLabel,
  icon,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  pending: boolean;
  /** A new truthy value (a fresh result object) shows the done state. */
  saved?: unknown;
  label: string;
  busyLabel?: string;
  doneLabel?: string;
  icon?: ReactNode;
}) {
  const t = useT();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!saved) return;
    setDone(true);
    const id = window.setTimeout(() => setDone(false), 1800);
    return () => window.clearTimeout(id);
  }, [saved]);
  const state = pending ? "busy" : done ? "done" : "idle";

  return (
    <button {...props} disabled={pending || props.disabled} data-state={state} className={cn("pk-btn pk-btn--primary kb-status", className)}>
      <span className="kb-status__stack" aria-live="polite">
        <span className="kb-status__face" data-face="idle">
          {icon}
          {label}
        </span>
        <span className="kb-status__face" data-face="busy">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {busyLabel ?? t("Saving")}
        </span>
        <span className="kb-status__face" data-face="done">
          <Check className="h-4 w-4" aria-hidden />
          {doneLabel ?? t("Saved")}
        </span>
      </span>
    </button>
  );
}

/**
 * Hold to confirm, for actions that cannot be taken back. The fill runs while the pointer or
 * Space/Enter is held; letting go early shakes the button and nothing happens.
 */
export function HoldButton({
  label,
  holdingLabel,
  duration = 1500,
  tone = "danger",
  disabled,
  onConfirm,
  className,
}: {
  label: string;
  holdingLabel?: string;
  duration?: number;
  tone?: "danger" | "primary";
  disabled?: boolean;
  onConfirm: () => void;
  className?: string;
}) {
  const t = useT();
  const [holding, setHolding] = useState(false);
  const [shake, setShake] = useState(false);
  const timer = useRef<number | null>(null);
  const started = useRef(0);

  function start() {
    if (disabled || timer.current) return;
    started.current = Date.now();
    setHolding(true);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setHolding(false);
      onConfirm();
    }, duration);
  }
  function stop() {
    if (!timer.current) return;
    window.clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
    if (Date.now() - started.current > 120) {
      setShake(true);
      window.setTimeout(() => setShake(false), 420);
    }
  }
  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={`${label}. ${t("Press and hold to confirm")}`}
      onPointerDown={(e) => {
        if (e.button === 0) start();
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") stop();
      }}
      onContextMenu={(e) => e.preventDefault()}
      style={{ "--kb-hold": `${duration}ms` } as React.CSSProperties}
      className={cn("pk-btn kb-hold", tone === "danger" ? "kb-hold--danger" : "kb-hold--primary", holding && "is-holding", shake && "is-shake", className)}
    >
      <span className="kb-hold__fill" aria-hidden />
      <span className="kb-hold__label">{holding ? (holdingLabel ?? t("Keep holding")) : label}</span>
    </button>
  );
}

/** Copies a value and says so for a moment; the icon swaps, the size never changes. */
export function CopyButton({ value, label, className }: { value: string; label: string; className?: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(id);
  }, [copied]);

  return (
    <button
      type="button"
      className={cn("kb-copy", copied && "is-copied", className)}
      aria-label={copied ? t("Copied") : label}
      title={copied ? t("Copied") : label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
        } catch {
          // Clipboard refused (an insecure origin or a denied permission): nothing to show.
        }
      }}
    >
      <Copy className="kb-copy__icon" aria-hidden />
      <Check className="kb-copy__icon kb-copy__icon--done" aria-hidden />
      <span className="kb-copy__tip" aria-hidden>
        {t("Copied")}
      </span>
    </button>
  );
}

/** The primary action with a glint that crosses it on each press. */
export function GlintButton({ children, className, onClick, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const [run, setRun] = useState(0);
  return (
    <button
      type="button"
      {...props}
      onClick={(e) => {
        setRun((n) => n + 1);
        onClick?.(e);
      }}
      className={cn("pk-btn pk-btn--primary kb-glint", className)}
    >
      {run > 0 && <span key={run} className="kb-glint__sweep" aria-hidden />}
      {children}
    </button>
  );
}
