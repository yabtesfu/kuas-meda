"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, AlertTriangle, Check, CheckCircle2, Loader2, X, type LucideIcon } from "lucide-react";
import { HoldButton } from "@/components/ui/action-buttons";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const CloseContext = createContext<() => void>(() => {});

// Several layers can be open at once (a form and its discard check), so the page unlocks after the last.
let locks = 0;
function lockPage() {
  if (locks++ === 0) {
    const root = document.documentElement;
    root.style.setProperty("--kf-gap", `${window.innerWidth - root.clientWidth}px`);
    root.classList.add("kf-locked");
  }
  return () => {
    if (--locks === 0) document.documentElement.classList.remove("kf-locked");
  };
}

/**
 * The fixed layer every dialog sits in: portalled to the body so the admin canvas zoom and any
 * scrolling card never move it, centred on the viewport, the page locked behind it, Tab kept
 * inside and focus handed back on close.
 */
function Layer({
  role = "dialog",
  labelledBy,
  describedBy,
  onDismiss,
  className,
  top = false,
  children,
}: {
  role?: "dialog" | "alertdialog";
  labelledBy: string;
  describedBy?: string;
  onDismiss: () => void;
  className?: string;
  top?: boolean;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted) return;
    const back = document.activeElement as HTMLElement | null;
    const unlock = lockPage();
    const node = box.current;
    const first =
      node?.querySelector<HTMLElement>("[data-autofocus]") ??
      node?.querySelector<HTMLElement>(`.kf-body :is(${FOCUSABLE})`) ??
      node;
    first?.focus({ preventScroll: true });
    return () => {
      unlock();
      back?.focus?.({ preventScroll: true });
    };
  }, [mounted]);

  function onKeyDown(e: KeyboardEvent) {
    // A layer opened from inside another one keeps its keys to itself.
    e.stopPropagation();
    if (e.key === "Escape") {
      onDismiss();
      return;
    }
    if (e.key !== "Tab" || !box.current) return;
    const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  if (!mounted) return null;
  return createPortal(
    <div
      className={cn("kf-layer", top && "kf-layer--top")}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onDismiss();
      }}
    >
      <div
        ref={box}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={className}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

/**
 * A form dialog: header with the symbol, title and close, optional steps, then the caller's form
 * built from DialogBody (scrolls) and DialogFoot (stays put). Closing after any edit asks first.
 */
export function FormDialog({
  title,
  description,
  icon: Icon,
  size = "md",
  steps,
  step = 0,
  dirty = false,
  busy = false,
  confirmClose = true,
  onClose,
  children,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  size?: "sm" | "md" | "lg";
  steps?: string[];
  step?: number;
  /** Changes the dialog cannot see as typing, such as picked photos. */
  dirty?: boolean;
  /** While saving, the dialog cannot be closed. */
  busy?: boolean;
  /** False once there is nothing left to lose, such as a finished wizard. */
  confirmClose?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useT();
  const id = useId();
  const [edited, setEdited] = useState(false);
  const [asking, setAsking] = useState(false);

  function leave() {
    if (busy) return;
    if (confirmClose && (dirty || edited)) setAsking(true);
    else onClose();
  }

  return (
    <Layer onDismiss={leave} labelledBy={`${id}-t`} describedBy={description ? `${id}-d` : undefined} className={cn("kf-dialog", `kf-dialog--${size}`)}>
      <header className="kf-head">
        {Icon && (
          <span className="kf-head__icon" aria-hidden>
            <Icon />
          </span>
        )}
        <div className="kf-head__text">
          <h2 id={`${id}-t`}>{title}</h2>
          {description && <p id={`${id}-d`}>{description}</p>}
        </div>
        <button type="button" className="kf-x" onClick={leave} disabled={busy} aria-label={t("Close")}>
          <X aria-hidden />
        </button>
      </header>
      {steps && (
        <ol className="kf-steps" aria-label={t(`Step ${step + 1} of ${steps.length}`)}>
          {steps.map((label, i) => (
            <li key={label} className={cn("kf-step", i < step && "is-done", i === step && "is-on")} aria-current={i === step ? "step" : undefined}>
              <span className="kf-step__n" aria-hidden>
                {i < step ? <Check /> : i + 1}
              </span>
              <span className="kf-step__label">{label}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="kf-frame" onChange={() => setEdited(true)} onSubmit={() => setEdited(false)}>
        <CloseContext.Provider value={leave}>{children}</CloseContext.Provider>
      </div>
      {asking && (
        <ConfirmDialog
          title={t("Discard your changes?")}
          body={t("What you entered in this form has not been saved and will be lost.")}
          confirmLabel={t("Discard")}
          cancelLabel={t("Keep editing")}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            onClose();
          }}
        />
      )}
    </Layer>
  );
}

/** Cancel in the action row: closes the same way as the X, asking first after an edit. */
export function DialogCancel({ label }: { label?: string }) {
  const t = useT();
  const leave = useContext(CloseContext);
  return (
    <button type="button" className="pk-btn kf-ghost" onClick={leave}>
      {label ?? t("Cancel")}
    </button>
  );
}

export function DialogBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("kf-body ax-scroll", className)}>{children}</div>;
}

/** The action row: `start` on the left (Cancel), the children on the right (Back, Continue, Save). */
export function DialogFoot({ start, children }: { start?: ReactNode; children: ReactNode }) {
  return (
    <footer className="kf-foot">
      <div className="kf-foot__start">{start}</div>
      <div className="kf-foot__end">{children}</div>
    </footer>
  );
}

export function FormSection({
  title,
  description,
  icon: Icon,
  children,
  hidden,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  children: ReactNode;
  hidden?: boolean;
}) {
  return (
    <section className={cn("kf-section", Icon && "kf-section--icon")} hidden={hidden}>
      {Icon && (
        <span className="kf-section__icon" aria-hidden>
          <Icon />
        </span>
      )}
      <h3 className="kf-section__title">{title}</h3>
      {description && <p className="kf-section__desc">{description}</p>}
      <div className="kf-grid">{children}</div>
    </section>
  );
}

export function FormField({
  label,
  htmlFor,
  optional,
  help,
  error,
  wide,
  children,
}: {
  label: string;
  htmlFor?: string;
  optional?: boolean;
  help?: ReactNode;
  error?: string | null;
  wide?: boolean;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div className={cn("kf-field", wide && "kf-wide", error && "is-invalid")}>
      <label className="kf-label" htmlFor={htmlFor}>
        {label}
        {optional && <span className="kf-label__opt">{t("Optional")}</span>}
      </label>
      {children}
      {error ? (
        <p className="kf-msg kf-msg--error" role="alert">
          <AlertCircle aria-hidden />
          {error}
        </p>
      ) : (
        help && <p className="kf-msg">{help}</p>
      )}
    </div>
  );
}

/** A birr amount: a number input with the currency set inside it. */
export function MoneyInput({
  id,
  name,
  defaultValue,
  min = 0,
  required,
}: {
  id: string;
  name: string;
  defaultValue?: number;
  min?: number;
  required?: boolean;
}) {
  return (
    <div className="kf-money">
      <input id={id} name={name} type="number" inputMode="numeric" min={min} step={1} defaultValue={defaultValue} required={required} />
      <span aria-hidden>Br</span>
    </div>
  );
}

export interface TileOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

/** A radio group drawn as tiles. Native radios underneath, so arrow keys and forms work as usual. */
export function RadioTiles<T extends string>({
  legend,
  name,
  value,
  onChange,
  options,
  columns = 4,
}: {
  legend: string;
  name: string;
  value: T;
  onChange: (value: T) => void;
  options: TileOption<T>[];
  columns?: number;
}) {
  return (
    <fieldset className="kf-field kf-wide kf-radios">
      <legend className="kf-label">{legend}</legend>
      <div className="kf-tiles" style={{ "--kf-cols": columns } as CSSProperties}>
        {options.map((o) => (
          <label key={o.value} className="kf-tile">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span className="kf-tile__face">
              <span className="kf-tile__mark" aria-hidden>
                <Check />
              </span>
              <b>{o.label}</b>
              {o.hint && <small>{o.hint}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The server's answer above a form: a failure or a saved note. */
export function FormNotice({ error, message }: { error?: string | null; message?: string | null }) {
  if (error) {
    return (
      <p role="alert" className="kf-notice kf-notice--error">
        <AlertCircle aria-hidden />
        <span>{error}</span>
      </p>
    );
  }
  if (message) {
    return (
      <p role="status" className="kf-notice kf-notice--ok">
        <CheckCircle2 aria-hidden />
        <span>{message}</span>
      </p>
    );
  }
  return null;
}

/** Asks before something that cannot be taken back. Focus starts on the safe choice. */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel,
  tone = "danger",
  icon: Icon = AlertTriangle,
  busy = false,
  busyLabel,
  hold = false,
  art,
  error,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  icon?: LucideIcon;
  busy?: boolean;
  /** The confirm button's words while the action runs. */
  busyLabel?: string;
  /** Confirm by pressing and holding, for what cannot be undone. */
  hold?: boolean;
  /** Drawn in the icon tile in place of `icon`, such as an animated mark. */
  art?: ReactNode;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  const id = useId();
  return (
    <Layer
      role="alertdialog"
      top
      labelledBy={`${id}-t`}
      describedBy={`${id}-d`}
      onDismiss={() => !busy && onCancel()}
      className={cn("kf-dialog kf-dialog--confirm", busy && "is-busy")}
    >
      <div className="kf-confirm">
        <span className={cn("kf-confirm__icon", tone === "danger" && "is-danger")} aria-hidden>
          {art ?? <Icon />}
        </span>
        <h2 id={`${id}-t`}>{title}</h2>
        <div id={`${id}-d`} className="kf-confirm__body">
          {body}
        </div>
        <FormNotice error={error} />
      </div>
      <footer className="kf-foot kf-foot--confirm">
        <button type="button" data-autofocus className="pk-btn pk-btn--secondary" disabled={busy} onClick={onCancel}>
          {cancelLabel ?? t("Cancel")}
        </button>
        {hold && !busy ? (
          <HoldButton label={confirmLabel} tone={tone === "danger" ? "danger" : "primary"} onConfirm={onConfirm} />
        ) : (
          <button type="button" className={cn("pk-btn", tone === "danger" ? "pk-btn--danger" : "pk-btn--primary")} disabled={busy} onClick={onConfirm}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {busy ? (busyLabel ?? confirmLabel) : confirmLabel}
          </button>
        )}
      </footer>
    </Layer>
  );
}
