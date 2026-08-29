# CLAUDE.md

Kuas Meda (ኳስ ሜዳ) is a football field booking and player matching platform for
Addis Ababa: bilingual (English / አማርኛ), three roles (player, field operator,
admin) that never share a surface, Supabase auth and Postgres with RLS as the
security boundary. The architecture, the schema and the role rules live in
README.md; read it before structural work. The live reference is
https://kuas-meda.vercel.app.

## Rules that are never broken

**Git belongs to the user.** Never run `git commit`, `git push`, or open a PR,
even when asked to finish up. When the work is done, hand over exactly two
things: a `git add` line naming the changed files, and a commit message for the
user to paste. The message never credits Claude in any way: no Co-Authored-By
trailer, no "Generated with" line, no assistant mention. Match the log's voice:
one long prose paragraph as the subject, sometimes behind a `fix(scope):` or
`feat(scope):` prefix, saying what changed and why it changed that way.

**The skills are obeyed at all cost.** Every skill installed under
`.claude/skills/` is binding, not advisory. Before any change, invoke each skill
whose description fits the task and follow it exactly; before handing over,
check the work against it again. Never rationalize around a skill, never skip
one because the task looks small, and when this file and a skill seem to
disagree, the skill wins. This holds for every Claude session in this
directory, not just the one that first read it.

**No dashes in prose.** Copy, code comments and commit messages are written
without dashes (see commit db6bde9): use commas, colons, parentheses or a new
sentence. File names, CSS classes, flags and URLs keep their hyphens, those are
addresses, not prose.

**The bar is high.** This is a portfolio grade product with a seven thousand
line globals.css and per section motion choreography. Ship designed work, not
the minimum that satisfies the ask. Anything visual is verified in a real
browser before it is called done: both themes, a phone width, and the actual
interaction, not just a clean compile.

## Skills

- **humanizer** (`.claude/skills/humanizer`) runs on every change, code or
  prose, whether or not style was mentioned. It governs diff discipline (only
  the requested change, no new abstraction without a practical reason), plain
  naming, sparse factual comments and wording without inflation. It also
  says local convention beats generic practice, which is how the house
  comment voice and the design system's motion survive: through the skill,
  never against it.
- **llm-council** (`.claude/skills/llm-council`) runs when the user asks to
  consult other models, which is the trigger its own description sets. It
  calls external LLM APIs and needs the keys from its `.env.template`.
- **clean-user-facing-text** (`.claude/skills/clean-user-facing-text`) is
  installed and binding; read it before writing any copy.
- Any other skill that appears under `.claude/skills/` is bound by the same
  rule from the moment it is installed.

## Design system

The full system lives in `Kuas Meda design system/` at the repo root
(gitignored, machine local). When that folder is present, its readme.md is the
authority; read it before designing anything. The laws that govern either way:

- **One accent.** Pitch green `#16a34a` (hover `#15803d`, light `#22c55e`,
  glow `#4ade80` on dark, vivid `#2fd66f` on photography). Ink navy `#0b1220`
  is the dark canvas; the footer is always `#080d18` in both themes. Status
  colors are emerald, amber and red; pitch green is never a success indicator.
- **Three faces.** Space Grotesk carries all running text (weights 300 to 700,
  never faked heavier). Anton is reserved for the uppercase editorial tier
  (`.kx-editorial`), built as an `aria-hidden` `lang="tr"` span so a lowercase
  i uppercases to İ (BUİLT, PİTCH), with a `.sr-only` English twin for
  assistive tech; never hand type İ, never put Anton on card titles or body.
  Balderas (`--font-ethiopic`) renders all Amharic. Buttons speak Inter 900
  through `--font-heavy`; marketing CTAs (hero pair, final CTA, about) take
  `.kx-btn-wise` in Jost, and every button size runs off one dial,
  `--kx-btn-scale`, raised only by those containers (commits 99d76c6, 866d7f0).
- **Shape.** Every action is a pill (`border-radius: 999px`); containers keep
  quiet radii (about 1rem to 1.25rem). Never a sharp corner on anything
  interactive.
- **Copy is bilingual at the call site**: `t("English", "አማርኛ")` pairs
  everywhere, sentence case, verbs first, themed around fairness. Fixed
  glossary: field ሜዳ, group ቡድን, player ተጫዋች, book ማስያዝ, available ክፍት,
  get started ይጀምሩ, Addis Ababa አዲስ አበባ.
- **Icons are lucide only. No emoji anywhere in the product.** Unicode arrows
  (↗ → ↓) are the house micro glyphs in buttons and cues.
- **Photography is washed**: `saturate(0.72) brightness(0.8) contrast(1.08)`,
  a `#1c7a44` soft light tint at half opacity, and a dark scrim under any type
  that sits on it.
- **Motion**: the house ease is `cubic-bezier(0.16, 1, 0.3, 1)`. Hover lifts
  (buttons 2px, cards 4px), press settles back at `scale(0.98)`, icons pop on
  a spring. Everything respects `prefers-reduced-motion`, and remember that
  legibility is never a motion preference.
- **Focus** is always the 2px pitch green ring, never the browser default.
  At most two canvases per page: light `#f5faf6` and navy. Dark mode is a
  `.dark` class on `<html>`, first class, styled on every new surface.
- Money reads through `formatBirr`; numbers read as facts ("3 slots open",
  "1,400 birr/hr").
- Chrome colors itself by the surface it sits on, not by the theme it is in;
  the landing header over photography is the worked example.

## Working here

- `npm run typecheck` must pass before handing anything over. For UI work,
  `npm run dev` and verify in the browser at desktop and 390px, in light and
  dark, exercising the real interaction.
- Local auth needs `.env.local` filled (from Vercel, `vercel env pull`, or the
  previous machine). The unfilled template leaves Supabase off, so no session
  can exist locally; auth flows are then only verifiable on the deployed site.
- Roles are enforced in the database (triggers and RLS); middleware redirects
  are UX, not the boundary. Keep it that way.
- The three consoles ship their own chrome. The marketing header stands down on
  console paths and, for a signed in user, on the auth screens.
