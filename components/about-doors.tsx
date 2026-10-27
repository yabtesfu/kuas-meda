import Link from "next/link";

type Door = { href: string; label: string };

/**
 * The closing block of a console's About page: one line on where the reader
 * goes from here and that role's two doors, in the console kit. Strings are
 * translated at the call site.
 */
export function AboutDoors({
  title,
  text,
  primary,
  secondary,
}: {
  title: string;
  text: string;
  primary: Door;
  secondary: Door;
}) {
  return (
    <section className="pk-card mt-6">
      <h2 className="pk-card__title text-base">{title}</h2>
      <p className="mt-1 text-sm text-[color:var(--pk-muted)]">{text}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={primary.href} className="pk-btn pk-btn--primary">
          {primary.label}
        </Link>
        <Link href={secondary.href} className="pk-btn pk-btn--secondary">
          {secondary.label}
        </Link>
      </div>
    </section>
  );
}
