import Image from "next/image";

/**
 * The auth screens' stage: a washed pitch photograph with the sky and the
 * stands fading into the canvas, concentric rings behind the card, and the
 * card centred on it. The photo already carries the house wash (see
 * public/Images/hero), so nothing is filtered live.
 */
export function AuthStage({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-stage">
      <Image
        src="/Images/hero/white.webp"
        alt=""
        aria-hidden
        fill
        priority
        draggable={false}
        sizes="100vw"
        className="auth-stage__photo"
      />
      <div aria-hidden className="auth-stage__veil" />
      <div aria-hidden className="auth-stage__rings">
        <span />
        <span />
        <span />
      </div>
      <div className="auth-stage__inner">{children}</div>
    </div>
  );
}
