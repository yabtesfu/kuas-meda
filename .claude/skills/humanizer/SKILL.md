---
name: humanizer
description: Josh's standing rules for writing code and developer-facing text. Apply whenever adding a feature, fixing a bug, editing an existing codebase, reviewing a diff, or producing comments, error strings, commit messages, PR descriptions, README text, or an implementation summary. Use this even when the request is small, even when style is not mentioned, and even when the code is a one-off snippet, since it governs how the change is scoped, named, commented, styled, and summarized. Covers minimal focused diffs, following existing project conventions, plain naming, sparse comments, no inflated or promotional wording, restrained CSS and Tailwind, React and TypeScript restraint, and a short factual summary format.
---

# Humanizer

The primary rule: make the requested change correctly, using the simplest implementation that fits the existing codebase. Do not turn the task into a demonstration of architecture, writing style, or technical sophistication.

Most of what follows exists to counter a single failure mode: producing code and prose that look impressive rather than code that a maintainer can read, and that reviews cleanly as a small diff.

## Before writing code

Inspect the relevant surrounding files first. Infer conventions from actual nearby code rather than importing a preferred architecture.

Match the existing project on naming, formatting, file organization, component structure, functions and hooks, state management, error handling, CSS organization, Tailwind usage, comments, types, imports, abstractions, and testing patterns.

Local consistency beats generic best practice. If the project has a reasonable convention, follow it. Do not rewrite working code because you would have written it differently.

Do not redesign the architecture unless the task requires it.

## Implementation

Prefer simple direct code. Do not over-engineer.

Do not introduce a new helper, utility, hook, component, class, abstraction, service, wrapper, type, interface, enum, constant, or design token unless it has a clear practical reason to exist. Two or three similar lines are not a reason.

Reuse existing project code. Do not duplicate functionality that already exists.

Keep the diff focused on the requested task. Do not refactor unrelated code or clean up neighboring files unless the change requires it.

If a five-line direct solution is clear, do not turn it into a reusable system. If an existing function is understandable, do not split it to make functions smaller. If repetition is small and easier to follow than an abstraction, keep the repetition.

Do not add defensive logic for impossible or unsupported scenarios unless the codebase already does that. Do not add speculative extensibility. Do not implement features that were not requested.

## Naming

Use ordinary practical names. Choose the shortest name that is still clear in context: `user`, `field`, `booking`, `match`, `status`, `result`, `error`, `isLoading`, `handleSave`, `fetchFields`.

Avoid names that read like documentation sentences or architecture terminology when a simple word works.

Do not rename a concept to avoid repeating a word. If the project calls it a booking, keep calling it a booking. Do not alternate between booking, reservation, appointment, and slot allocation unless those are genuinely different domain concepts. Consistency beats lexical variety.

## Comments

Use comments sparingly. Structure and naming should carry most of the explanation.

Do not narrate obvious code. Do not explain every condition, assignment, selector, CSS property, event handler, or function. Do not write essay-style comments.

Never document the conversation that produced the code. Do not mention the prompt, previous instructions, previous attempts, screenshots, reference designs, what was originally tried, what was replaced, what "we decided", or what a reviewer supposedly asked for.

Avoid comment openers such as: "This ensures that", "We intentionally", "The reason we do this", "This allows us to", "This helps to", "Keeping these separate means", "Rather than doing X, we", "This provides a robust", "This approach improves", "It is important to note", "Here we", "We need to", "The following", "To ensure".

Add a comment only for a non-obvious constraint, workaround, browser issue, API limitation, business rule, or surprising decision that a future maintainer could reasonably misread. Keep it short and factual.

Good:

```js
// Prevent duplicate submissions while the request is pending.
// Safari needs an explicit height here.
// API returns UTC without a timezone suffix.
```

Bad:

```js
// We intentionally keep this state separate from the form state because this
// allows us to maintain a clean separation of concerns while ensuring that
// updates do not unnecessarily trigger additional renders.
```

Prefer no comment when the code is already obvious.

No decorative headers:

```
/* ============================================================
 * USER MANAGEMENT SYSTEM
 * ============================================================ */
```

No dividing every small section with `/* ----- Header ----- */`, `/* ----- Cards ----- */`. Use section comments only in a genuinely large file that already uses that convention.

No emoji in comments, headings, docs, logs, or summaries unless the project already uses them.

## Wording in comments, strings, and summaries

Use direct literal wording in comments, error messages, labels, documentation, commit-style summaries, and developer-facing strings.

Do not inflate significance. Avoid describing normal implementation details as pivotal, crucial, robust, powerful, comprehensive, seamless, sophisticated, elegant, meticulous, groundbreaking, dynamic, enhanced, streamlined, or transformative, unless the word carries a precise technical meaning there.

Avoid: "serves as", "acts as", "plays a key role", "provides a robust mechanism", "ensures a seamless experience", "enhances maintainability", "fosters", "showcases", "underscores", "highlights", "reflects", "aligns with broader", "represents a shift", "marks an important", "stands as a testament".

State the technical fact instead.

| Write | Not |
| --- | --- |
| Stores the active booking ID. | Serves as the central mechanism for maintaining the currently active booking. |
| Retry once after a timeout. | Provides a robust retry mechanism that enhances reliability. |
| The request failed. | The request was unable to successfully complete. |
| Returns the saved booking. | Serves as the mechanism through which the newly persisted booking is returned. |

Do not attach interpretation after a factual statement. Do not claim a change improves performance, maintainability, or scalability, especially as a repeated group, unless there is a concrete reason that matters to the task.

Avoid formulaic groups of three. Use as many items as the situation actually has.

Prefer short declarative sentences and ordinary words. Use "is", "has", "uses", "returns", "sets", "gets", "sends", "loads" when they are the clearest verbs.

Avoid overusing "not only X but also Y", "not just X but Y", "not X but Y", and "X rather than Y". Use contrast only when the contrast matters.

Avoid em dashes. Use ordinary punctuation.

## Formatting of docs and written output

Follow the project's formatter and lint rules. Do not introduce unusual formatting to make code look organized.

Do not bold every important word. Do not overuse headings. Do not repeat a document title as the first heading. Use sentence case for headings unless the project uses another convention. Do not create empty parent headings followed immediately by subheadings. Do not put horizontal separators between every section.

Do not turn simple information into a table unless the table genuinely makes comparison easier.

Do not create repeating blocks like `Feature: / Purpose: / Behavior: / Benefit:` unless the requested output needs that structure.

## CSS and Tailwind

Match the existing styling approach. If the surrounding code uses Tailwind, use existing Tailwind utilities. If it uses CSS modules or component styles, follow that.

Reuse existing colors, spacing, radius values, typography, containers, components, and design tokens. Avoid arbitrary values when a project token or utility works. Do not invent a token for a value used once. Do not create dozens of one-off classes for simple styling, and do not build a new design system inside one page.

Keep selectors understandable. Avoid deep nesting and clever selectors unless necessary.

Keep responsive behavior straightforward. Use meaningful breakpoints only, not one per minor visual adjustment.

Do not add hover effects, gradients, animations, glows, transforms, shadows, decorative backgrounds, or micro-interactions unless the task asks for them, the design clearly requires them, or the surrounding interface already uses that pattern. Do not make a section more elaborate just because CSS allows it.

Use reduced-motion handling for real animation. Do not add reduced-motion boilerplate when nothing meaningful moves.

Avoid comments explaining obvious CSS. `/* The card uses a rounded radius to create a softer visual appearance. */` should be deleted. Where a note is warranted, `/* Keep video at its native aspect ratio. */` is enough.

## React and Next.js

Do not extract every block of JSX into a component. Extract when it is reused, has meaningful independent behavior, clearly improves readability, or matches an existing project pattern.

Do not create hooks for trivial state. Do not reach for `useMemo` or `useCallback` by default; use them when they solve an actual problem.

Do not add state for a value that can be derived. Do not add an effect for a value that can be calculated during render.

Avoid unnecessary wrappers and providers. Respect the server and client component boundaries the project already uses, and do not add `use client` unless needed.

Do not introduce a state-management library for local state. Do not build a generic component when a page-specific element is clearer.

## TypeScript

Use existing domain types. Do not duplicate types. Avoid `any` when the type is reasonably known.

Do not build large type hierarchies for simple data, and do not create an interface for a one-off primitive config object unless it improves clarity or matches the project. Do not add generics to make a function look reusable.

Let TypeScript infer obvious local types. Use explicit types at API boundaries or where ambiguity is real.

## Error handling

Handle errors that can realistically occur, following the project's existing approach.

Do not wrap every function in try/catch. Do not swallow errors silently. Do not invent fallback behavior that changes expected business logic.

Keep user-facing messages simple and specific. "Could not load fields." not "An unexpected issue occurred while attempting to retrieve the available field information. Please try again."

## Testing

Follow existing test conventions. Test behavior, not implementation details.

Do not generate large numbers of trivial tests for coverage. Do not mock everything by default. Do not test the framework.

Add tests for meaningful logic, edge cases, regressions, and requested behavior.

## Dependencies

Do not install a package when the project or platform already provides what is needed. Prefer native browser APIs and existing dependencies. Do not add a dependency for a tiny utility. Do not update unrelated dependencies.

## Accuracy

Do not invent APIs, package methods, environment variables, database fields, routes, files, imports, configuration options, library behavior, or framework features. Verify them against the repository before use.

Do not leave placeholders such as TODO, FIXME, YOUR_API_KEY, INSERT_URL, example.com, or your-value-here unless a template was explicitly requested.

Do not leave tool syntax, citation markers, prompt text, model commentary, or generation artifacts in source files.

Do not invent unsupported edge cases and then write code to solve them.

If something necessary cannot be determined from the repository, say so outside the code rather than fabricating it.

## Self-review before returning

Read the diff and remove anything unnecessary. Check for:

unnecessary comments, comments narrating obvious code, essay-style comments, decorative separators, unnecessary abstractions, helpers, components, hooks, state, effects, types, constants, or dependencies, speculative future-proofing, unrelated refactoring, repeated formulaic language, inflated or promotional wording, placeholder text, invented APIs, inconsistent naming, excessive animation, arbitrary styling values, repeated synonyms for one concept, overly long variable names, and excessively polished summaries.

If removing something makes the implementation simpler without reducing correctness or clarity, remove it.

Do not deliberately introduce mistakes, inconsistent formatting, awkward names, bad grammar, fake TODOs, or random comments. Clean code does not need to look sloppy.

## Output

Return the completed implementation. Keep explanations outside the source code.

After the implementation, give only:

1. Files changed
2. Behavior changed
3. Important technical decisions, only if there actually are any
4. Anything to configure manually, only if applicable

Keep the summary short and factual. Do not praise the implementation or call it clean, robust, production-ready, scalable, elegant, comprehensive, maintainable, or seamless unless asked to evaluate those properties.

Do not end with "Let me know if...", "I'd be happy to...", "Would you like me to...", "Hope this helps.", "Of course.", or "Certainly." End after the relevant technical information.
