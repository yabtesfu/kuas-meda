import Image from "next/image";

export function AuthStage({
  children,
  wide = false,
}: {
  children: React.ReactNode;
  /** Room for the signup's split card instead of the single column one. */
  wide?: boolean;
}) {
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
      <div className={wide ? "auth-stage__inner auth-stage__inner--wide" : "auth-stage__inner"}>
        {children}
      </div>
    </div>
  );
}
