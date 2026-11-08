"use client";

// ---------------------------------------------------------------------------
// The two bare story surfaces, no card chrome around either.
//
// StoryRail is the overview's right hand column: a plus ring that goes
// straight to the picker and into the editor, then the live stories.
//
// AddStoryBadge is the plus on the profile photo that posts a story.
//
// HighlightsRow is the profile's row under the stats (shown only when it has
// reels or live stories), Instagram's shape: New
// opens a name prompt and then the owner's whole story archive to choose
// from; each named reel stands as a circle with its cover and name, and live
// stories follow. Viewing reuses the story viewer that already existed.
// ---------------------------------------------------------------------------

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { StoryViewer } from "@/components/profile-stories";
import { StoryEditor } from "@/components/player/story-editor";
import { createHighlight } from "@/app/profile/actions";
import { shrinkImage } from "@/lib/images";
import type { Story } from "@/types/database";

/** The overview rail: post from here, watch from here. */
export function StoryRail({ stories }: { stories: Story[] }) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<File | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);

  const live = stories.filter((s) => !s.is_highlight);

  return (
    <div className="pk-storycol">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) setDraft(await shrinkImage(f, 1600, 0.9));
        }}
      />
      <div className="pk-story">
        <button
          type="button"
          aria-label={t("Add story")}
          onClick={() => inputRef.current?.click()}
          className="pk-story__add"
        >
          <Plus className="h-[18px] w-[18px]" />
        </button>
        <span className="pk-story__label">{t("Add story")}</span>
      </div>

      {live.map((story, i) => (
        <div key={story.id} className="pk-story">
          <button
            type="button"
            className="pk-story__ring"
            onClick={() => setViewing(i)}
            aria-label={story.caption || t("Story")}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={story.image_url} alt="" />
          </button>
          <span className="pk-story__label">{story.caption || timeAgo(story.created_at, t)}</span>
        </div>
      ))}

      {draft && <StoryEditor file={draft} onClose={() => setDraft(null)} />}
      {viewing != null && live[viewing] && (
        <StoryViewer
          stories={live}
          index={viewing}
          onIndex={setViewing}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

/** The plus on the profile photo: pick a picture, then the story editor. */
export function AddStoryBadge() {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<File | null>(null);
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) setDraft(await shrinkImage(f, 1600, 0.9));
        }}
      />
      <button type="button" className="pk-pf__addstory" aria-label={t("Add story")} onClick={() => inputRef.current?.click()}>
        <Plus className="h-4 w-4" strokeWidth={3} />
      </button>
      {draft && <StoryEditor file={draft} onClose={() => setDraft(null)} />}
    </>
  );
}

/** The profile row: named highlight reels first, then whatever is live. */
export function HighlightsRow({
  stories,
  archive,
}: {
  stories: Story[];
  archive: Story[];
}) {
  const t = useT();
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState<{ list: Story[]; index: number } | null>(null);

  const live = stories.filter((s) => !s.is_highlight);
  const reels = useMemo(() => {
    const byName = new Map<string, Story[]>();
    for (const s of stories) {
      if (!s.is_highlight) continue;
      const name = s.highlight_name?.trim() || t("Highlights");
      byName.set(name, [...(byName.get(name) ?? []), s]);
    }
    return [...byName.entries()].map(([name, list]) => ({ name, list }));
  }, [stories, t]);

  // Nothing to show: no empty row with a lone New circle.
  if (reels.length === 0 && live.length === 0) return null;

  return (
    <div className="pk-storybar">
      <div className="pk-story">
        <button
          type="button"
          aria-label={t("New highlight")}
          onClick={() => setCreating(true)}
          className="pk-story__add"
        >
          <Plus className="h-[18px] w-[18px]" />
        </button>
        <span className="pk-story__label">{t("New")}</span>
      </div>

      {reels.map((reel) => (
        <div key={reel.name} className="pk-story">
          <button
            type="button"
            className="pk-story__ring pk-story__ring--reel"
            onClick={() => setViewing({ list: reel.list, index: 0 })}
            aria-label={reel.name}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={reel.list[0].image_url} alt="" />
          </button>
          <span className="pk-story__label">{reel.name}</span>
        </div>
      ))}

      {live.map((story, i) => (
        <div key={story.id} className="pk-story">
          <button
            type="button"
            className="pk-story__ring"
            onClick={() => setViewing({ list: live, index: i })}
            aria-label={story.caption || t("Story")}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={story.image_url} alt="" />
          </button>
          <span className="pk-story__label">{story.caption || timeAgo(story.created_at, t)}</span>
        </div>
      ))}

      {creating && <NewHighlightModal archive={archive} onClose={() => setCreating(false)} />}
      {viewing && viewing.list[viewing.index] && (
        <StoryViewer
          stories={viewing.list}
          index={viewing.index}
          onIndex={(index) => setViewing({ list: viewing.list, index })}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

/** Name first, then the archive to pick from: Instagram's two step flow. */
function NewHighlightModal({ archive, onClose }: { archive: Story[]; onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const [step, setStep] = useState<"name" | "pick">("name");
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const save = () => {
    setError(null);
    startSaving(async () => {
      const res = await createHighlight(name, [...picked]);
      if (!res.ok) {
        setError(res.error ?? t("Could not save."));
        return;
      }
      router.refresh();
      onClose();
    });
  };

  return (
    <div className="pk-modal" role="dialog" aria-modal="true">
      <div className="pk-modal__box pk-hlm">
        <div className="pk-hlm__bar">
          <button type="button" className="pk-modal__close" onClick={onClose} aria-label={t("Close")}>
            <X className="h-[15px] w-[15px]" />
          </button>
          <h2 className="pk-hlm__title">
            {step === "name" ? t("New highlight") : t("Stories")}
          </h2>
          <span className="w-[34px]" />
        </div>

        {step === "name" ? (
          <>
            <input
              className="pk-input"
              value={name}
              maxLength={30}
              autoFocus
              placeholder={t("Highlight name")}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && name.trim() && setStep("pick")}
            />
            <button
              type="button"
              className="pk-btn pk-btn--primary pk-hlm__next"
              disabled={!name.trim()}
              onClick={() => setStep("pick")}
            >
              {t("Next")}
            </button>
          </>
        ) : (
          <>
            {archive.length === 0 ? (
              <div className="pk-empty pk-empty--soft">
                <p>{t("Post a story first, then build a highlight from it.")}</p>
              </div>
            ) : (
              <div className="pk-hlm__grid">
                {archive.map((s) => {
                  const on = picked.has(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`pk-hlm__cell ${on ? "is-on" : ""}`}
                      onClick={() => toggle(s.id)}
                      aria-pressed={on}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.image_url} alt="" />
                      <span className="pk-hlm__date">{shortDate(s.created_at)}</span>
                      <span className="pk-hlm__tick">{on && <Check className="h-3 w-3" strokeWidth={3} />}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {error && <p className="pk-help pk-help--error">{error}</p>}
            <button
              type="button"
              className="pk-btn pk-btn--primary pk-hlm__next"
              disabled={saving || picked.size === 0}
              onClick={save}
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {t("Done")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function shortDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
}

function timeAgo(iso: string, t: (en: string) => string): string {
  const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 60) return t(`${mins}m ago`);
  const hours = Math.round(mins / 60);
  return t(`${hours}h ago`);
}
