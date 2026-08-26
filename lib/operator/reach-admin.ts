/**
 * What an operator may raise with the admin from the "Reach the admin" page.
 * Shared by the server action (validation) and the form (options), so it has
 * no "use server" or "use client" directive.
 */
export const REACH_ADMIN_TOPICS = [
  { value: "dispute", label: "Dispute between players", labelAm: "የተጫዋቾች አለመግባባት" },
  { value: "ban_appeal", label: "Ban appeal", labelAm: "የእገዳ ይግባኝ" },
  { value: "payment", label: "Payment conflict", labelAm: "የክፍያ ግጭት" },
  { value: "field", label: "Problem with my field", labelAm: "የሜዳዬ ችግር" },
] as const;

export type ReachAdminTopic = (typeof REACH_ADMIN_TOPICS)[number]["value"];

/** The prefix every "reach the admin" report carries in its reason. */
export const REACH_ADMIN_PREFIX = "Reach the admin: ";
