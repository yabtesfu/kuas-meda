"use client";

// ---------------------------------------------------------------------------
// ProfileStories - Instagram/Telegram-style stories on the owner's profile
// dashboard, plus permanent highlights.
//
// Two ringed rows: green-ringed stories that live for 24 hours, and
// amber-ringed HIGHLIGHTS that stay on the profile forever. "+ Add story"
// opens a composer (photo + optional caption, previewed before posting, with
// a "keep as highlight" switch). Tiles open a fullscreen viewer with
// per-story progress bars, 5s auto-advance, tap/arrow navigation, a star
// button to promote/demote a highlight, and delete.
// ---------------------------------------------------------------------------

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ImagePlus,
  Loader2,
  Plus,
  Send,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { Story } from "@/types/database";
import { shrinkImage } from "@/lib/images";
import {
  postStory,
  deleteStory,
  toggleStoryHighlight,
  type StoryActionState,
} from "@/app/profile/actions";

const INITIAL: StoryActionState = { ok: false };
const STORY_MS = 5000;

export function ProfileStories({ stories }: { stories: Story[] }) {
  const t = useT();
  const [composing, setComposing] = useState(false);
  const [viewing, setViewing] = useState<{ list: Story[]; index: number } | null>(null);

  const highlights = stories.filter((s) => s.is_highlight);
  const live = stories.filter((s) => !s.is_highlight);

  const tile = (story: Story, list: Story[], index: number, ring: string) => (
    <button
      key={story.id}
      type="button"
      onClick={() => setViewing({ list, index })}
      className="flex w-20 shrink-0 flex-col items-center gap-1.5"
    >
      <span className={cn("rounded-full p-[3px]", ring)}>
        <span className="block overflow-hidden rounded-full border-2 border-background">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={story.image_url}
            alt={story.caption || t("Story", "ታሪክ")}
            className="h-16 w-16 object-cover"
          />
        </span>
      </span>
      <span className="text-xs text-muted-foreground">
        {story.is_highlight ? (
          <Star className="mx-auto h-3 w-3 fill-amber-400 text-amber-400" />
        ) : (
          timeAgo(story.created_at, t)
        )}
      </span>
    </button>
  );

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{t("Your story", "የእርስዎ ታሪክ")}</h2>
          <span className="text-xs text-muted-foreground">
            {t("Stories last 24 hours, highlights stay", "ታሪኮች ለ24 ሰዓታት ይቆያሉ፣ ማድመቂያዎች ይቀራሉ")}
          </span>
        </div>

        <div className="mt-4 flex gap-4 overflow-x-auto pb-1">
          {/* Add tile */}
          <button
            type="button"
            onClick={() => setComposing(true)}
            className="flex w-20 shrink-0 flex-col items-center gap-1.5"
          >
            <span className="grid h-[72px] w-[72px] place-items-center rounded-full border-2 border-dashed border-pitch/60 text-pitch transition-colors hover:border-pitch hover:bg-pitch/10">
              <Plus className="h-6 w-6" />
            </span>
            <span className="text-xs font-medium text-muted-foreground">
              {t("Add story", "ታሪክ ጨምር")}
            </span>
          </button>

          {live.map((story, i) =>
            tile(story, live, i, "bg-gradient-to-tr from-pitch via-emerald-400 to-lime-300"),
          )}
        </div>

        {highlights.length > 0 && (
          <>
            <h3 className="mt-5 flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-muted-foreground">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {t("Highlights", "ማድመቂያዎች")}
            </h3>
            <div className="mt-3 flex gap-4 overflow-x-auto pb-1">
              {highlights.map((story, i) =>
                tile(story, highlights, i, "bg-gradient-to-tr from-amber-500 via-amber-300 to-yellow-200"),
              )}
            </div>
          </>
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
      </CardContent>
    </Card>
  );
}

// --- Composer ---------------------------------------------------------------

export function StoryComposer({ onClose }: { onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState(postStory, INITIAL);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (state.ok) {
      router.refresh();
      onClose();
    }
  }, [state, router, onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-background p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">{t("New story", "አዲስ ታሪክ")}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          action={async (fd: FormData) => {
            if (file) fd.set("story_image", await shrinkImage(file, 1600, 0.87));
            formAction(fd);
          }}
          className="mt-4 space-y-3"
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className={cn(
              "relative block w-full overflow-hidden rounded-xl border-2 border-dashed text-muted-foreground transition-colors",
              preview ? "border-transparent" : "border-border hover:border-pitch/60",
            )}
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="aspect-[9/12] w-full object-cover" />
            ) : (
              <span className="flex aspect-[9/12] flex-col items-center justify-center gap-2 text-sm">
                <ImagePlus className="h-7 w-7" />
                {t("Pick a photo", "ፎቶ ይምረጡ")}
              </span>
            )}
          </button>

          <Input
            name="caption"
            maxLength={200}
            placeholder={t("Caption (optional)", "መግለጫ (አማራጭ)")}
            autoComplete="off"
          />

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border p-2.5 text-sm">
            <input type="checkbox" name="is_highlight" className="h-4 w-4 accent-amber-500" />
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            <span>
              {t("Keep as a highlight", "እንደ ማድመቂያ አቆይ")}{" "}
              <span className="text-muted-foreground">
                {t("(stays on your profile forever)", "(በመገለጫዎ ላይ ለዘላለም ይቆያል)")}
              </span>
            </span>
          </label>

          {state.error && (
            <p
              role="alert"
              className="flex items-start gap-1.5 text-sm text-red-600 dark:text-red-400"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {state.error}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={pending || !file}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {t("Share story", "ታሪክ አጋራ")}
          </Button>
        </form>
      </div>
    </div>
  );
}

// --- Viewer -----------------------------------------------------------------

export function StoryViewer({
  stories,
  index,
  onIndex,
  onClose,
}: {
  stories: Story[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const [progress, setProgress] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [starring, setStarring] = useState(false);
  const story = stories[index];

  // 5s auto-advance driven by rAF so the bar moves smoothly and pauses die
  // with the component.
  useEffect(() => {
    setProgress(0);
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = (now - start) / STORY_MS;
      if (p >= 1) {
        if (index < stories.length - 1) onIndex(index + 1);
        else onClose();
        return;
      }
      setProgress(p);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [index, stories.length, onIndex, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && index < stories.length - 1) onIndex(index + 1);
      if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, stories.length, onIndex, onClose]);

  if (!story) return null;

  const hoursLeft = Math.max(
    0,
    Math.ceil((new Date(story.expires_at).getTime() - Date.now()) / 3_600_000),
  );

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4">
      <div className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-black">
        {/* Progress bars */}
        <div className="absolute inset-x-2 top-2 z-10 flex gap-1">
          {stories.map((s, i) => (
            <span key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
              <span
                className="block h-full rounded-full bg-white"
                style={{
                  width: i < index ? "100%" : i === index ? `${progress * 100}%` : "0%",
                }}
              />
            </span>
          ))}
        </div>

        {/* Top-right controls */}
        <div className="absolute right-2 top-5 z-10 flex gap-1.5">
          <button
            type="button"
            disabled={starring}
            onClick={async () => {
              setStarring(true);
              const res = await toggleStoryHighlight(story.id, !story.is_highlight);
              setStarring(false);
              if (res.ok) {
                router.refresh();
                onClose();
              }
            }}
            title={
              story.is_highlight
                ? t("Remove from highlights", "ከማድመቂያዎች አስወግድ")
                : t("Keep as highlight", "እንደ ማድመቂያ አቆይ")
            }
            className="rounded-full bg-black/50 p-2 text-white hover:bg-amber-500"
          >
            {starring ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Star
                className={cn("h-4 w-4", story.is_highlight && "fill-amber-400 text-amber-400")}
              />
            )}
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={async () => {
              setDeleting(true);
              const res = await deleteStory(story.id);
              setDeleting(false);
              if (res.ok) {
                router.refresh();
                if (stories.length <= 1) onClose();
                else onIndex(Math.max(0, index - 1));
              }
            }}
            title={t("Delete story", "ታሪክ ሰርዝ")}
            className="rounded-full bg-black/50 p-2 text-white hover:bg-red-600"
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-black/50 p-2 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={story.image_url}
          alt={story.caption || t("Story", "ታሪክ")}
          className="aspect-[9/14] w-full object-contain"
        />

        {/* Tap zones */}
        {index > 0 && (
          <button
            type="button"
            aria-label={t("Previous story", "የቀደመ ታሪክ")}
            onClick={() => onIndex(index - 1)}
            className="absolute inset-y-0 left-0 z-[5] flex w-1/3 items-center justify-start p-2 text-white/0 hover:text-white/70"
          >
            <ChevronLeft className="h-7 w-7" />
          </button>
        )}
        {index < stories.length - 1 && (
          <button
            type="button"
            aria-label={t("Next story", "ቀጣይ ታሪክ")}
            onClick={() => onIndex(index + 1)}
            className="absolute inset-y-0 right-0 z-[5] flex w-1/3 items-center justify-end p-2 text-white/0 hover:text-white/70"
          >
            <ChevronRight className="h-7 w-7" />
          </button>
        )}

        {/* Caption + lifetime */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-4 pt-10">
          {story.caption && <p className="text-sm text-white">{story.caption}</p>}
          <p className="mt-1 flex items-center gap-1 text-xs text-white/60">
            {story.is_highlight ? (
              <>
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                {t("Highlight, stays on your profile", "ማድመቂያ፣ በመገለጫዎ ላይ ይቆያል")}
              </>
            ) : (
              <>
                <Clock3 className="h-3 w-3" />
                {t(`${hoursLeft}h left`, `${hoursLeft} ሰዓት ቀርቷል`)}
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

// --- helpers ----------------------------------------------------------------

function timeAgo(iso: string, t: (en: string, am: string) => string): string {
  const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 60) return t(`${mins}m`, `${mins}ደ`);
  const hours = Math.round(mins / 60);
  return t(`${hours}h`, `${hours}ሰ`);
}
