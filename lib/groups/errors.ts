import { formatBirr } from "@/lib/utils";

type T = (en: string) => string;

/**
 * The database's refusals (migration-lasting-groups-2.sql) as copy a player
 * can act on. Anything unrecognised falls back to a plain retry line.
 */
export function groupErrorCopy(message: string | undefined, t: T, lang: string): string {
  const m = message ?? "";

  const due = m.match(/unpaid due: ([\d.]+) (\d{4}-\d{2})/);
  if (due) {
    const month = new Date(`${due[2]}-01T12:00:00Z`).toLocaleDateString("en-US", {
      month: "long",
      timeZone: "UTC",
    });
    const amount = formatBirr(Number(due[1]));
    return t(`Pay your ${amount} for ${month} first.`);
  }

  const copy: [string, string][] = [
    ["group full", "This group is full."],
    ["already in a group", "You're already in a group. Leave it to join another."],
    ["owner must hand over first", "Hand the group to an admin before you leave."],
    ["close the group instead", "The owner still has players. Close the group instead of removing them."],
    ["a rating keeps its player and match", "A saved review stays with its player and match."],
    ["owner deletes the group instead", "You're the last one here. Delete the group instead."],
    ["title does not match", "Type the group's name exactly to delete it."],
    ["group deleted", "This group has been closed down."],
    ["not accepting applications", "This group isn't taking applications right now."],
    ["not friends", "You can only invite your friends."],
    ["already a member", "They're already in this group."],
    ["slot not available", "That slot was just taken. Pick another."],
    ["slot in the past", "That slot has already started."],
    ["match started", "This match has already started."],
    ["not a member", "You're not in this group."],
    ["a reason is required", "Give a reason. The player sees it."],
    ["application already answered", "This application was already answered."],
    ["invite already answered", "This invite was already answered."],
    ["not allowed", "Only the owner or an admin can do that."],
  ];
  for (const [key, en] of copy) if (m.includes(key)) return t(en);
  return t("That didn't go through. Try again.");
}
