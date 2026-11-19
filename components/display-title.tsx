import { Fragment, type ElementType } from "react";
import { cn } from "@/lib/utils";

/**
 * The Anton editorial heading, our seven brand-voice titles and nothing else.
 *
 * The signature is the dotted capital İ: CSS `text-transform: uppercase` is
 * language-sensitive, so under `lang="tr"` a lowercase "i" uppercases to U+0130
 * (İ) instead of "I". That gives us BUİLT / PİTCH / MATCHİNG for free, straight
 * from the normal sentence-case source string, no hand-typed glyphs to keep in
 * sync with the Amharic translations.
 *
 * The catch: `lang="tr"` also tells a screen reader "read this as Turkish",
 * which would mangle every English heading on the site. So the visual layer is
 * `aria-hidden` and a `sr-only` twin carries the real text in the page's own
 * language. Assistive tech hears English; eyes see the İ.
 */
export function DisplayTitle({
  text,
  accent,
  as: Tag = "h2" as ElementType,
  className,
  accentClassName,
  id,
  split = false,
  dottedI = true,
}: {
  /** Sentence-case source. Uppercasing is done in CSS, not here. */
  text: string;
  /** Optional trailing clause, coloured differently (e.g. the green half). */
  accent?: string;
  as?: ElementType;
  className?: string;
  accentClassName?: string;
  id?: string;
  /** Wrap each word as `.kx-word > span`, numbered by `--w`, for a word by word entrance. */
  split?: boolean;
  /** Off for a face without İ (Walpay), so the i stays a plain I. */
  dottedI?: boolean;
}) {
  const spoken = accent ? `${text} ${accent}` : text;

  const words = (source: string, offset: number) =>
    source.split(" ").map((word, i) => (
      <Fragment key={i}>
        {i > 0 ? " " : null}
        <span className="kx-word" style={{ ["--w" as string]: offset + i }}>
          <span>{word}</span>
        </span>
      </Fragment>
    ));

  return (
    <Tag id={id} className={cn("kx-editorial", className)}>
      <span aria-hidden lang={dottedI ? "tr" : undefined}>
        {split ? words(text, 0) : text}
        {accent ? (
          <>
            {" "}
            <span className={cn("kx-editorial__accent", accentClassName)}>
              {split ? words(accent, text.split(" ").length) : accent}
            </span>
          </>
        ) : null}
      </span>
      <span className="sr-only">{spoken}</span>
    </Tag>
  );
}
