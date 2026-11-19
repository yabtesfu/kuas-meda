import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Clock, MapPin, ShieldCheck, Star, Users } from "lucide-react";
import { LogoMark } from "@/components/logo";
import type { LandingField } from "@/lib/landing-content";
import { getServerT } from "@/lib/i18n-server";
import { cn, formatBirr } from "@/lib/utils";
import styles from "./landing.module.css";

/**
 * Get the app: a frosted card over a slowly drifting pitch, with the store
 * buttons, a QR code to the site and two phones showing a real field and the
 * sign in screen.
 */
export async function LandingApp({ field }: { field: LandingField }) {
  const { t } = await getServerT();
  const times = field.slots.filter((s) => s.day === field.slots[0]?.day).slice(0, 3);
  const amenities = [
    field.slots.length > 0 && { icon: Clock, label: `${field.slots.length} ${t("open hours")}`, dark: true },
    { icon: Users, label: field.field_type },
    { icon: MapPin, label: field.sub_city ?? "Addis Ababa" },
    { icon: ShieldCheck, label: t("Fair queue"), dark: true },
  ].filter((a) => a !== false);

  return (
    <section id="app" className={styles.app}>
      <div aria-hidden className={styles.appStage}>
        <span className={cn(styles.flow, styles.flowA)} />
        <span className={cn(styles.flow, styles.flowB)} />
        <span className={cn(styles.flow, styles.flowC)} />
        <span className={cn(styles.ripple, styles.rippleA)} />
        <span className={cn(styles.ripple, styles.rippleB)} />
        <span className={styles.pitchLines}>
          <span />
          <span />
        </span>
        <span className={styles.vignette} />
      </div>

      <div className={styles.appCard}>
        <span aria-hidden className={styles.appBand} />
        <div className={styles.appCopy}>
          <h2 className={cn(styles.display, styles.appTitle)}>
            <span>{t("One smart app")}</span>
            <span>{t("For every")}</span>
            <span>{t("Match")}</span>
          </h2>
          <p className={styles.promisesLede}>
            {t("Find a pitch, book the hour and split it with your group, all from your phone.")}
          </p>
          <div className={styles.appActions}>
            <div className={styles.stores}>
              <Link href="/signup" className={styles.store}>
                <svg width="22" height="24" viewBox="0 0 22 24" aria-hidden>
                  <path d="M1.2.6 12.6 12 1.2 23.4c-.4-.3-.7-.8-.7-1.4V2c0-.6.3-1.1.7-1.4z" fill="#4ade80" />
                  <path d="M16.4 8.2 12.6 12 1.2.6c.3-.2.8-.3 1.3 0z" fill="#67e8f9" />
                  <path d="M16.4 15.8 2.5 23.4c-.5.3-1 .2-1.3 0L12.6 12z" fill="#fdba74" />
                  <path d="m16.4 8.2 4.3 2.4c1 .6 1 2.2 0 2.8l-4.3 2.4-3.8-3.8z" fill="#facc15" />
                </svg>
                <span className={styles.storeText}>
                  <span>{t("Get it on")}</span>
                  <strong>Google Play</strong>
                </span>
              </Link>
              <Link href="/signup" className={styles.store}>
                <svg width="22" height="24" viewBox="0 0 24 24" aria-hidden>
                  <path
                    fill="#fff"
                    d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.65.8-3.33.8-.69 0-1.75-.78-2.88-.76-1.48.02-2.85.86-3.61 2.19-1.54 2.67-.39 6.62 1.11 8.79.73 1.06 1.6 2.25 2.74 2.21 1.1-.04 1.52-.71 2.85-.71 1.33 0 1.7.71 2.86.69 1.18-.02 1.93-1.08 2.65-2.15.84-1.23 1.18-2.42 1.2-2.48-.03-.01-2.3-.88-2.29-3.54zM14.2 6.13c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.65-1.05 1.68-.92 2.67.97.08 1.96-.49 2.56-1.22z"
                  />
                </svg>
                <span className={styles.storeText}>
                  <span>{t("Download on the")}</span>
                  <strong>App Store</strong>
                </span>
              </Link>
            </div>

            <div className={styles.scan}>
              <div className={styles.scanText}>
                <span className={styles.scanKicker}>
                  <span aria-hidden />
                  {t("Scan me")}
                </span>
                <strong>{t("Point your camera here")}</strong>
                <span>{t("Opens Kuas Meda on any phone")}</span>
                <span aria-hidden className={styles.scanArrow}>
                  <ArrowRight />
                </span>
              </div>
              <div className={styles.qr}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/landing/app-qr.svg" alt={t("QR code linking to Kuas Meda")} width={160} height={160} />
              </div>
            </div>
          </div>
        </div>

        <div aria-hidden className={styles.devices}>
          <div className={cn(styles.device, styles.deviceBack)}>
            <div className={cn(styles.screen, styles.signInScreen)}>
              <span className={styles.notch} />
              <span className={styles.statusBar}>
                <span>9:41</span>
                <span className={styles.battery} />
              </span>
              <div className={styles.signInHead}>
                <LogoMark idPrefix="km-phone" className={styles.phoneMark} />
                <span className={styles.phoneWord}>
                  Kuas<span>Meda</span>
                </span>
                <span>{t("Book fields fairly across Addis Ababa")}</span>
              </div>
              <div className={styles.signInPhotos}>
                <span style={{ backgroundImage: "url(/field-photos/cmc-football-pitch/1.webp)" }} />
                <span style={{ backgroundImage: "url(/field-photos/japan-bole-football-court/1.webp)" }} />
                <span style={{ backgroundImage: "url(/field-photos/friends-football-arena/2.webp)" }} />
              </div>
              <div className={styles.signInBtns}>
                <span>{t("Continue with Google")}</span>
                <span>{t("Use a passkey")}</span>
                <small>
                  {t("No account?")} <b>{t("Sign up")}</b>
                </small>
              </div>
            </div>
          </div>

          <div className={cn(styles.device, styles.deviceFront)}>
            <div className={cn(styles.screen, styles.fieldScreen)}>
              <span className={styles.notch} />
              <span className={cn(styles.statusBar, styles.statusLight)}>
                <span>9:41</span>
                <span className={styles.battery} />
              </span>
              <div className={styles.fieldPhoto}>
                <Image src={field.image_url} alt="" fill sizes="24rem" quality={90} className={styles.cover} />
                <span className={styles.phoneIconBtn}>
                  <ChevronLeft />
                </span>
                <span className={cn(styles.phoneIconBtn, styles.phoneStar)}>
                  <Star />
                </span>
                <span className={styles.openTag}>{times.length ? t("Open") : field.field_type}</span>
              </div>
              <div className={styles.fieldInfo}>
                <strong className={styles.fieldName}>{field.name}</strong>
                <span className={styles.fieldMeta}>
                  <span>
                    <MapPin />
                    {[field.sub_city, "Addis Ababa"].filter(Boolean).join(", ")}
                  </span>
                  <span>
                    <Star />
                    {field.rating_count > 0
                      ? `${field.rating.toFixed(1)} · ${field.rating_count} ${t("reviews")}`
                      : t("New on Kuas Meda")}
                  </span>
                </span>
                <b>{t("On this pitch")}</b>
                <span className={styles.amenities}>
                  {amenities.map(({ icon: Icon, label, dark }) => (
                    <span key={label} className={cn(styles.amenity, dark && styles.amenityDark)}>
                      <span>
                        <Icon />
                      </span>
                      {label}
                    </span>
                  ))}
                </span>
                {times.length > 0 && (
                  <>
                    <b>{t(times[0].day)}</b>
                    <span className={styles.times}>
                      {times.map((s, i) => (
                        <span key={s.start} className={cn(i === 0 && styles.timeOn)}>
                          {s.start}
                        </span>
                      ))}
                    </span>
                  </>
                )}
              </div>
              <div className={styles.fieldFoot}>
                <span>
                  <b>{formatBirr(field.price_per_hour)}</b> / {t("hour")}
                </span>
                <span className={styles.bookSlot}>
                  {t("Book slot")}
                  <ChevronRight />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
