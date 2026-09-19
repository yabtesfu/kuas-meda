import type { ReactNode } from "react";

export interface LegalSection {
  heading: string;
  body: ReactNode;
}

/** The frame the privacy policy and the terms share: one readable column. */
export function LegalPage({
  eyebrow,
  title,
  updated,
  intro,
  sections,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <div className="kx-canvas-light">
      <article className="container max-w-3xl py-16 sm:py-24">
        <span className="kx-eyebrow">{eyebrow}</span>
        <h1 className="kx-display mt-5">{title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">{updated}</p>
        <p className="kx-lead mt-6">{intro}</p>

        <div className="mt-10 space-y-9">
          {sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-xl font-bold tracking-tight">{section.heading}</h2>
              <div className="mt-3 text-[0.95rem] leading-7 text-muted-foreground [&_a]:font-semibold [&_a]:text-pitch [&_li]:mt-1.5 [&_p+p]:mt-3 [&_strong]:text-foreground [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
                {section.body}
              </div>
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
