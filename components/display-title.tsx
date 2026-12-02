import { Fragment, type ElementType } from "react";
import { cn } from "@/lib/utils";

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
