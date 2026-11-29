"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { Check, Clock, Copy, ImagePlus, Landmark, Loader2, ShieldCheck, Smartphone } from "lucide-react";
import { useT } from "@/lib/i18n";
import { formatBirr } from "@/lib/utils";
import { cancelTransfer, submitReceipt, type ReceiptState } from "@/app/payments/actions";
import { readReceiptInput, type ReceiptInput } from "@/lib/payments/receipts";

type Account = { number: string; name: string; telebirr: string | null };

const BANK = { cbe: "CBE receipt", "cbe-ft": "CBE reference", telebirr: "Telebirr transaction" } as const;

/** The hold's end as Addis Ababa wall clock, the same on the server and in the browser. */
const holdUntil = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Addis_Ababa" });

/** Reads the QR code in a screenshot: the browser's own detector where it has one, else jsQR. */
async function readQr(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  try {
    const Detector = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect(i: ImageBitmap): Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (Detector) {
      const found = await new Detector({ formats: ["qr_code"] }).detect(bitmap).catch(() => []);
      if (found[0]?.rawValue) return found[0].rawValue;
    }
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, w, h);
    const { default: jsQR } = await import("jsqr");
    return jsQR(ctx.getImageData(0, 0, w, h).data, w, h)?.data ?? null;
  } finally {
    bitmap.close();
  }
}

/** What the textarea should hold for a receipt found in a QR: the reference, or CBE's link. */
const asText = (r: ReceiptInput) => (r.bank === "cbe" ? `https://mbreciept.cbe.com.et/${r.ref}` : r.ref);

function CopyButton({ value, label }: { value: string; label: string }) {
  const t = useT();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="pk-xfer__copy"
      aria-label={t(`Copy ${label}`)}
      onClick={() => {
        navigator.clipboard?.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }, () => undefined);
      }}
    >
      {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      {done ? t("Copied") : t("Copy")}
    </button>
  );
}

function Countdown({ expiresAt }: { expiresAt: string }) {
  const t = useT();
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);
  const ended = left === 0;
  return (
    <span className={`pk-pill ${ended ? "pk-pill--bad" : "pk-pill--warn"} pk-xfer__hold`}>
      <Clock className="h-3.5 w-3.5" aria-hidden />
      {left === null
        ? t(`Held until ${holdUntil(expiresAt)}`)
        : ended
          ? t("Hold ended")
          : t(`Held ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`)}
    </span>
  );
}

export default function TransferClient({
  reference,
  code,
  amountSantim,
  description,
  expiresAt,
  account,
  backHref,
}: {
  reference: string;
  code: string;
  amountSantim: number;
  description: string;
  expiresAt: string;
  account: Account | null;
  backHref: string;
}) {
  const t = useT();
  const [state, action, checking] = useActionState<ReceiptState, FormData>(submitReceipt, { ok: false });
  const [text, setText] = useState("");
  const [scan, setScan] = useState<{ busy: boolean; note: string | null; bad: boolean }>({ busy: false, note: null, bad: false });
  const file = useRef<HTMLInputElement>(null);
  const amount = formatBirr(amountSantim / 100);
  const found = text ? readReceiptInput(text) : null;

  async function onScreenshot(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    setScan({ busy: true, note: null, bad: false });
    try {
      const qr = await readQr(picked);
      const receipt = qr ? readReceiptInput(qr) : null;
      if (receipt) {
        // The line under the field names what was found, so no note repeats it.
        setText(asText(receipt));
        setScan({ busy: false, note: null, bad: false });
      } else {
        setScan({
          busy: false,
          bad: true,
          note: qr
            ? t("That QR code is not a CBE or Telebirr receipt.")
            : t("No QR code found. Crop the screenshot around the receipt's QR code, or paste the link or SMS."),
        });
      }
    } catch {
      setScan({ busy: false, bad: true, note: t("That image could not be read. Paste the link or SMS instead.") });
    }
  }

  if (!account) {
    return (
      <section className="pk-card max-w-xl">
        <h2 className="pk-card__title">{t("Bank transfer isn't set up yet")}</h2>
        <p className="pk-card__desc">{t("Pay at the pitch for now.")}</p>
        <Link href={backHref} className="pk-btn pk-btn--secondary pk-btn--sm mt-4">{t("Back")}</Link>
      </section>
    );
  }

  return (
    <div className="pk-xfer">
      <section className="pk-card pk-xfer__send" aria-labelledby="xfer-send">
        <div className="pk-xfer__top">
          <div className="min-w-0">
            <p className="pk-xfer__eyebrow">{t("Amount to send")}</p>
            <p className="pk-xfer__amount">{amount}</p>
            <p className="pk-card__desc">{description}</p>
          </div>
          <Countdown expiresAt={expiresAt} />
        </div>

        <ol className="pk-xfer__steps">
          <li>
            <h2 id="xfer-send" className="pk-xfer__step">{t(`Send exactly ${amount} to this account`)}</h2>
            <dl className="pk-xfer__rows">
              <div>
                <dt><Landmark className="h-4 w-4" aria-hidden />{t("Bank")}</dt>
                <dd>{t("Commercial Bank of Ethiopia")}</dd>
              </div>
              <div>
                <dt>{t("Account")}</dt>
                <dd><span className="pk-xfer__mono pk-xfer__num">{account.number}</span><CopyButton value={account.number} label={t("account number")} /></dd>
              </div>
              <div>
                <dt>{t("Name")}</dt>
                <dd>{account.name}</dd>
              </div>
              {account.telebirr ? (
                <div>
                  <dt><Smartphone className="h-4 w-4" aria-hidden />{t("Or Telebirr")}</dt>
                  <dd><span className="pk-xfer__mono pk-xfer__num">{account.telebirr}</span><CopyButton value={account.telebirr} label={t("Telebirr number")} /></dd>
                </div>
              ) : null}
            </dl>
            <p className="pk-xfer__hint">{t("From Telebirr, choose Transfer to bank, then Commercial Bank of Ethiopia.")}</p>
          </li>
          <li>
            <h2 className="pk-xfer__step">{t("Write this code as the reason")}</h2>
            <p className="pk-xfer__code">
              <span className="pk-xfer__mono">{code}</span>
              <CopyButton value={code} label={t("payment code")} />
            </p>
          </li>
        </ol>
      </section>

      <section className="pk-card pk-xfer__proof" aria-labelledby="xfer-proof">
        <h2 id="xfer-proof" className="pk-xfer__step">{t("Hand in the receipt")}</h2>
        <p className="pk-card__desc">{t("Paste the receipt link, the SMS or the transaction number, or add a screenshot with the receipt's QR code.")}</p>
        <form action={action} className="mt-4">
          <input type="hidden" name="ref" value={reference} />
          <label htmlFor="xfer-receipt" className="pk-label">{t("Receipt")}</label>
          <textarea
            id="xfer-receipt"
            name="receipt"
            className="pk-input pk-input--area"
            rows={3}
            maxLength={4096}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("https://mbreciept.cbe.com.et/... or DKT6SPTX9M")}
            autoComplete="off"
            spellCheck={false}
          />
          <p className={`pk-xfer__found ${found ? "is-on" : ""}`} aria-live="polite">
            {found ? <><ShieldCheck className="h-3.5 w-3.5" aria-hidden />{t(`${BANK[found.bank]} ${found.ref}`)}</> : null}
          </p>

          <div className="pk-xfer__actions">
            <input ref={file} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={onScreenshot} />
            <button type="button" className="pk-btn pk-btn--secondary pk-btn--sm" onClick={() => file.current?.click()} disabled={scan.busy}>
              {scan.busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <ImagePlus className="h-4 w-4" aria-hidden />}
              {t("Add a screenshot")}
            </button>
            <button type="submit" className="pk-btn pk-btn--primary pk-btn--sm" disabled={checking || !found}>
              {checking ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {checking ? t("Asking the bank...") : t("Check receipt")}
            </button>
          </div>
          {scan.note ? <p className={`pk-xfer__scan ${scan.bad ? "is-bad" : ""}`} role="status">{scan.note}</p> : null}
          {state.error ? <p className="pk-alert mt-3" role="alert">{state.error}</p> : null}
        </form>
        <p className="pk-xfer__trust">
          <ShieldCheck className="h-4 w-4" aria-hidden />
          {t("We confirm every receipt with the bank itself, so a screenshot alone never pays.")}
        </p>
      </section>

      <form action={cancelTransfer} className="pk-xfer__cancel">
        <input type="hidden" name="ref" value={reference} />
        <button type="submit" className="pk-btn pk-btn--secondary pk-btn--sm">{t("Cancel and free the slot")}</button>
        <span>{t("Only if you haven't sent the money.")}</span>
      </form>
    </div>
  );
}
