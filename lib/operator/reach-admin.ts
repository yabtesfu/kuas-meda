export const REACH_ADMIN_TOPICS = [
  { value: "dispute", label: "Dispute between players", },
  { value: "ban_appeal", label: "Ban appeal", },
  { value: "payment", label: "Payment conflict", },
  { value: "field", label: "Problem with my field", },
] as const;

export type ReachAdminTopic = (typeof REACH_ADMIN_TOPICS)[number]["value"];

/** The prefix every "reach the admin" report carries in its reason. */
export const REACH_ADMIN_PREFIX = "Reach the admin: ";
