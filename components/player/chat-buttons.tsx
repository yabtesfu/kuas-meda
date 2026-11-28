"use client";

import { useState, useTransition } from "react";
import { Check, Clock3, Loader2, MessageCircle, UserCheck, UserPlus, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  acceptFriendRequest,
  openDirectChat,
  openGroupChat,
  removeFriendship,
  sendFriendRequest,
} from "@/app/messages/actions";
import type { FriendState } from "@/lib/data/messages";

/** Opens the direct chat with a player; the database decides whether it may. */
export function MessageButton({
  otherId,
  label,
  className = "pk-btn pk-btn--secondary pk-btn--sm",
}: {
  otherId: string;
  label?: string;
  className?: string;
}) {
  const t = useT();
  const [pending, start] = useTransition();
  return (
    <button type="button" className={className} disabled={pending} onClick={() => start(() => openDirectChat(otherId))}>
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MessageCircle className="h-3.5 w-3.5" />}
      {label ?? t("Message")}
    </button>
  );
}

/** Opens a group's squad chat for its organizer and members. */
export function GroupChatButton({ groupId, className = "pk-btn pk-btn--primary pk-btn--sm" }: { groupId: string; className?: string }) {
  const t = useT();
  const [pending, start] = useTransition();
  return (
    <button type="button" className={className} disabled={pending} onClick={() => start(() => openGroupChat(groupId))}>
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MessageCircle className="h-3.5 w-3.5" />}
      {t("Squad chat")}
    </button>
  );
}

/**
 * Add friend, Requested, Accept and Friends, by where the two players stand.
 * The state moves locally the moment an action succeeds.
 */
export function FriendButton({
  otherId,
  state: initialState,
  friendshipId: initialId,
  className,
  statusPill = false,
}: {
  otherId: string;
  state: FriendState;
  friendshipId: string | null;
  className?: string;
  /** Show a sent request as a Pending status pill beside its own cancel button. */
  statusPill?: boolean;
}) {
  const t = useT();
  const [state, setState] = useState(initialState);
  const [id, setId] = useState(initialId);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const cls = cn("pk-btn pk-btn--sm", state === "friends" ? "pk-btn--secondary" : "pk-btn--primary", className);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, next: FriendState) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        setState(next);
        setError(null);
      } else setError(res.error ?? null);
    });

  if (state === "incoming" && id) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <button type="button" className="pk-btn pk-btn--primary pk-btn--sm" disabled={pending} onClick={() => run(() => acceptFriendRequest(id), "friends")}>
          <Check className="h-3.5 w-3.5" />
          {t("Accept")}
        </button>
        <button type="button" className="pk-btn pk-btn--secondary pk-btn--sm" disabled={pending} onClick={() => run(() => removeFriendship(id), "none")} aria-label={t("Decline")}>
          <X className="h-3.5 w-3.5" />
        </button>
      </span>
    );
  }
  if (statusPill && state === "pending" && id) {
    return (
      <span className="inline-flex flex-col items-end gap-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="pk-pill pk-pill--warn pk-pill--status">
            <Clock3 className="h-3 w-3" aria-hidden />
            {t("Pending")}
          </span>
          <button type="button" className="pk-btn pk-btn--secondary pk-btn--sm pk-btn--icon" disabled={pending} onClick={() => run(() => removeFriendship(id), "none")} aria-label={t("Cancel request")} title={t("Cancel request")}>
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
          </button>
        </span>
        {error && <small className="pk-fd__error">{error}</small>}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        className={cls}
        disabled={pending}
        onClick={() => {
          if (state === "none") {
            start(async () => {
              const res = await sendFriendRequest(otherId);
              if (res.ok) {
                setState("pending");
                setId(res.id ?? null);
                setError(null);
              } else setError(res.error ?? null);
            });
          } else if (id) run(() => removeFriendship(id), "none");
        }}
        title={state === "friends" ? t("Remove friend") : state === "pending" ? t("Cancel request") : undefined}
      >
        {pending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : state === "friends" ? (
          <UserCheck className="h-3.5 w-3.5" />
        ) : (
          <UserPlus className="h-3.5 w-3.5" />
        )}
        {state === "friends" ? t("Friends") : state === "pending" ? t("Pending") : t("Add friend")}
      </button>
      {error && <small className="pk-fd__error">{error}</small>}
    </span>
  );
}
