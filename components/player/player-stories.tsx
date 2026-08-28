"use client";

// ---------------------------------------------------------------------------
// PlayerStories - the "Stories" card from the Player Profile artboard.
//
// A ringed "Add story" circle, then each live story as a 64px ring with its
// caption (or age) beneath, and a HIGHLIGHTS grid of 16:10 tiles with a
// caption overlay - or a dashed prompt when nothing is pinned yet. Posting,
// viewing, starring and deleting reuse the composer/viewer from
// components/profile-stories.tsx, so behaviour is identical to before.
//
// The overview asks for `compact`: the same strip, scrolling sideways instead
// of wrapping, with the highlights grid left to the profile.
// ---------------------------------------------------------------------------

import { useState } from "react";
import { Play, Plus } from "lucide-react";
import { useT } from "@/lib/i18n";
import { StoryComposer, StoryViewer } from "@/components/profile-stories";
import type { Story } from "@/types/database";

export function PlayerStories({
  stories,
  compact = false,
  wide = false,
  vertical = false,
}: {
  stories: Story[];
  compact?: boolean;
  /** Full width under the profile stats: horizontal strip, wide highlight grid. */
  wide?: boolean;
  /** The overview's right rail: a sticky column of rings, no highlights. */
  vertical?: boolean;
}) {
  const t = useT();
  const [composing, setComposing] = useState(false);
  const [viewing, setViewing] = useState<{ list: Story[]; index: number } | null>(null);

  const highlights = stories.filter((s) => s.is_highlight);
  const live = stories.filter((s) => !s.is_highlight);

  const trimmed = compact || vertical;
  return (
    <section className={vertical ? "pk-card pk-svert" : wide ? "pk-card pk-swide" : "pk-card"}>
      <div className="pk-card__head pk-card__head--between" style={{ marginBottom: "1rem" }}>
        <div>
          <span className="pk-card__icon">
            <Play className="h-3.5 w-3.5 fill-current" />
          </span>
          <h2 className="pk-card__title">{t("Stories", "ታሪኮች")}</h2>
        </div>
        <p className="m-0 text-[0.72rem] text-[var(--pk-faint)]">
          {t("Stories last 24 hours. Highlights stay.", "ታሪኮች ለ24 ሰዓታት ይቆያሉ። ድምቀቶች ይቀራሉ።")}
        </p>
      </div>

      <div
        className={
          vertical
            ? "pk-stories pk-stories--vert"
            : compact || wide
              ? "pk-stories pk-stories--strip"
              : "pk-stories"
        }
      >
        <div className="pk-story">
          <button
            type="button"
            aria-label={t("Add story", "ታሪክ ያክሉ")}
            onClick={() => setComposing(true)}
            className="pk-story__add"
          >
            <Plus className="h-[18px] w-[18px]" />
          </button>
          <span className="pk-story__label">{t("Add story", "ታሪክ ያክሉ")}</span>
        </div>
        {live.map((story, i) => (
          <div key={story.id} className="pk-story">
            <button
              type="button"
              className="pk-story__ring"
              onClick={() => setViewing({ list: live, index: i })}
              aria-label={story.caption || t("Story", "ታሪክ")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={story.image_url} alt="" />
            </button>
            <span className="pk-story__label">{story.caption || timeAgo(story.created_at, t)}</span>
          </div>
        ))}
      </div>

      {!trimmed && !(wide && highlights.length === 0) && (
        <p className="pk-stories__sub">{t("Highlights", "ድምቀቶች")}</p>
      )}
      {trimmed || (wide && highlights.length === 0) ? null : highlights.length > 0 ? (
        <div className={wide ? "pk-hl-grid pk-hl-grid--wide" : "pk-hl-grid"}>
          {highlights.map((story, i) => (
            <button
              key={story.id}
              type="button"
              className="pk-hl"
              onClick={() => setViewing({ list: highlights, index: i })}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={story.image_url} alt={story.caption || t("Highlight", "ድምቀት")} />
              <span className="pk-hl__cap">{story.caption || t("Highlight", "ድምቀት")}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="pk-empty pk-empty--soft">
          <p>
            {t(
              "Post a story and pin it here to build your highlight reel.",
              "ታሪክ ይለጥፉ እና ድምቀትዎን እዚህ ይገንቡ።",
            )}
          </p>
        </div>
      )}

      {composing && <StoryComposer onClose={() => setComposing(false)} />}
      {viewing && viewing.list[viewing.index] && (
        <StoryViewer
          stories={viewing.list}
          index={viewing.index}
          onIndex={(index) => setViewing({ list: viewing.list, index })}
          onClose={() => setViewing(null)}
        />
      )}
    </section>
  );
}

function timeAgo(iso: string, t: (en: string, am: string) => string): string {
  const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 60) return t(`${mins}m ago`, `ከ${mins}ደ በፊት`);
  const hours = Math.round(mins / 60);
  return t(`${hours}h ago`, `ከ${hours}ሰ በፊት`);
}
