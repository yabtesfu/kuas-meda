export type UserRole = "player" | "field_operator" | "admin";
export type SkillLevel = "beginner" | "intermediate" | "advanced" | "mixed";
export const FIELD_TYPES = [
  "4v4",
  "5v5",
  "6v6",
  "7v7",
  "8v8",
  "9v9",
  "10v10",
  "11v11",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

/** What a field operator can set their pitch to. */
export type FieldStatus =
  | "available"
  | "unavailable"
  | "out_of_service"
  | "under_construction"
  | "booked";

export type SlotStatus = "available" | "booked" | "blocked";
/** recruiting and closed are the lasting group; open, full, completed and cancelled are older rows. */
export type GroupStatus = "recruiting" | "closed" | "deleted" | "open" | "full" | "completed" | "cancelled";
/** captain is the owner; admins are members the owner promotes. */
export type GroupRole = "captain" | "admin" | "player";
export type MemberStatus = "active" | "removed" | "left";
export type ApplicationStatus = "pending" | "accepted" | "rejected" | "expired" | "withdrawn";
/** "held": being paid for online; it keeps the slot but is not yet a request. */
export type BookingStatus = "held" | "pending" | "approved" | "cancelled" | "completed" | "no_show";
export type PaymentStatus = "unpaid" | "partially_paid" | "paid" | "refunded";
export type DuesStatus = "unpaid" | "paid" | "waived";
export type AccountStatus = "active" | "banned";
export type OperatorStatus =
  | "none"
  | "pending"
  | "approved"
  | "rejected"
  | "suspended";
export type ReportStatus = "pending" | "reviewed" | "dismissed" | "resolved";
export type ReportTarget = "player" | "operator";
export type AdminAction =
  | "none"
  | "warning"
  | "suspended_operator"
  | "banned_user"
  | "dismissed";

/** Sub-cities of Addis Ababa the platform covers. */
export const SUB_CITIES = [
  "Addis Ketema",
  "Akaky Kaliti",
  "Arada",
  "Bole",
  "Gulele",
  "Kirkos",
  "Kolfe Keranio",
  "Lemi Kura",
  "Lideta",
  "Nifas Silk-Lafto",
  "Yeka",
] as const;
export type SubCity = (typeof SUB_CITIES)[number];

/** Football positions, for players' preferences and a group's open spots. */
export const POSITIONS = ["goalkeeper", "defender", "midfielder", "forward"] as const;
export type Position = (typeof POSITIONS)[number];

/** Parts of the day, split as the fields page splits them. */
export const PLAY_TIMES = ["morning", "afternoon", "evening"] as const;
export type PlayTime = (typeof PLAY_TIMES)[number];

/** A player's private football preferences (player_preferences). */
export interface PlayerPreferences {
  field_size: FieldType | null;
  sub_cities: string[];
  play_times: PlayTime[];
  max_distance_km: number;
}

export const AVAILABILITY_STATUSES = ["available", "busy", "away"] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

export interface Profile {
  id: string;
  full_name: string;
  /**
   * Not a profiles column: filled from profile_contacts where the database
   * lets the reader see it (the person, admins, friends, their group's owner
   * and admins). Absent everywhere else.
   */
  phone_number?: string | null;
  /** Unique public handle (Instagram/Telegram-style), lowercase. */
  username?: string | null;
  /** When the username was last changed; the 15-day cooldown clock. */
  username_changed_at?: string | null;
  role: UserRole;
  skill_level: SkillLevel;
  /** Public, shown under the player's name. Null until they pick one. */
  preferred_position?: Position | null;
  secondary_position?: Position | null;
  rating: number; // 0 - 5
  rating_count: number;
  reliability_score: number; // 0 - 100
  avatar_url?: string | null;
  /** Banner photo behind the player hero. */
  cover_url?: string | null;
  /** Free-text blurb shown on the public profile. Empty until they write one. */
  bio?: string;
  /** Whether work can be routed to them right now. */
  availability?: AvailabilityStatus;
  /** Stories, games and stats show to friends only. */
  is_private?: boolean;
  /** Whether someone with the exact phone or email can find this player. */
  find_by_contact?: boolean;
  account_status: AccountStatus;
  ban_reason: string | null;
  banned_at: string | null;
  banned_by: string | null;
  /** 'none' unless this profile is a field operator. */
  operator_status: OperatorStatus;
  /** The sub-city an operator is responsible for. */
  operator_sub_city: string | null;
  created_at: string;
}

/** A 24-hour story on the owner's profile dashboard. */
export interface Story {
  id: string;
  user_id: string;
  image_url: string;
  caption: string;
  /** Starred by the owner: permanent on the profile, never expires. */
  is_highlight: boolean;
  /** The named reel this story belongs to, when it is a highlight. */
  highlight_name?: string | null;
  created_at: string;
  expires_at: string;
}

export interface Field {
  id: string;
  /** Null until an admin assigns the field to an operator. */
  operator_id: string | null;
  /** The admin who registered the field. */
  created_by: string | null;
  name: string;
  description: string;
  location_name: string;
  city: string;
  sub_city: string;
  /** The neighbourhood or locality id from lib/locations, null until an admin sets it. */
  area: string | null;
  latitude: number | null;
  longitude: number | null;
  price_per_hour: number;
  /** What each player in a group owes this field per month. */
  monthly_fee_per_player: number;
  /** The largest size the pitch takes; cards and sorting read this one. */
  field_type: FieldType;
  /**
   * Every size the pitch can be set up for, field_type among them. Absent or
   * empty before supabase/migration-field-offer.sql, read through fieldSizes().
   */
  field_sizes?: FieldType[] | null;
  /** Optional prices; null means the field does not sell that way. */
  price_per_player?: number | null;
  price_per_day?: number | null;
  price_per_month?: number | null;
  price_per_year?: number | null;
  status: FieldStatus;
  image_url: string | null;
  rating: number;
  rating_count: number;
  created_at: string;
}

export interface FieldImage {
  id: string;
  field_id: string;
  url: string;
  sort_order: number;
  created_at: string;
}

export interface FieldSlot {
  id: string;
  field_id: string;
  date: string; // ISO date (yyyy-mm-dd)
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  price: number;
  status: SlotStatus;
  created_at: string;
}

export interface Group {
  id: string;
  field_id: string;
  /** The one slot an older group was created with; matches carry slots now. */
  slot_id: string | null;
  created_by: string;
  title: string;
  description: string;
  skill_level: SkillLevel;
  max_players: number;
  current_players: number;
  price_per_player: number;
  status: GroupStatus;
  /** Open spots by position, such as { goalkeeper: 1 }; empty when any position will do. */
  positions_needed?: Partial<Record<Position, number>> | null;
  created_at: string;
  deleted_at?: string | null;
}

export interface GroupMember {
  id: string;
  group_id: string;
  player_id: string;
  role_in_group: GroupRole;
  status: MemberStatus;
  removed_at: string | null;
  removed_by: string | null;
  removal_reason: string | null;
  joined_at: string;
}

export interface GroupInvite {
  id: string;
  group_id: string;
  player_id: string;
  invited_by: string;
  status: "pending" | "accepted" | "declined" | "cancelled";
  created_at: string;
  responded_at: string | null;
  player?: Profile | null;
  group?: GroupWithRelations | null;
}

export type MatchStatus = "scheduled" | "played" | "cancelled";

/** One match a group plays: a slot, the booking that holds it, the call up. */
export interface GroupMatch {
  id: string;
  group_id: string;
  slot_id: string;
  booking_id: string | null;
  status: MatchStatus;
  created_by: string | null;
  created_at: string;
  slot?: FieldSlot | null;
  field?: Field | null;
  booking?: Pick<Booking, "id" | "status"> | null;
  responses?: MatchResponse[];
}

export interface MatchResponse {
  match_id: string;
  player_id: string;
  response: "in" | "out";
  updated_at: string;
}

export interface GroupApplication {
  id: string;
  group_id: string;
  player_id: string;
  message: string;
  status: ApplicationStatus;
  created_at: string;
}

export interface Booking {
  id: string;
  group_id: string;
  field_id: string;
  slot_id: string;
  booked_by: string;
  status: BookingStatus;
  payment_status: PaymentStatus;
  created_at: string;
}

/** One player's dues for one group, for one month. */
export interface GroupDue {
  id: string;
  group_id: string;
  field_id: string;
  player_id: string;
  /** Always the 1st of the month (yyyy-mm-01). */
  period_month: string;
  amount: number;
  status: DuesStatus;
  note: string;
  marked_by: string | null;
  marked_at: string | null;
  created_at: string;
}

/** What a booking or a due owes online. Amounts are in santim. */
export interface Payment {
  id: string;
  payer_id: string | null;
  booking_id: string | null;
  due_id: string | null;
  field_id: string | null;
  amount_santim: number;
  currency: "ETB";
  status: PaymentState;
  description: string;
  paid_santim: number | null;
  method: string | null;
  /** True once this payment marked its booking or due paid. */
  applied: boolean;
  /** Money owed back to the payer; refunds against it are in payment_refunds. */
  refund_due_santim: number;
  failure_reason: string | null;
  metadata: Record<string, unknown>;
  expires_at: string;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export type PaymentState =
  | "created"
  | "pending"
  | "under_review"
  | "paid"
  | "failed"
  | "expired"
  | "cancelled"
  | "refunded"
  | "partially_refunded";

/** A bank transfer receipt handed in for a payment, with what the bank said. */
export interface PaymentReceipt {
  id: string;
  payment_id: string;
  attempt_id: string;
  submitted_by: string | null;
  bank: "cbe" | "telebirr";
  receipt_ref: string;
  transaction_ref: string | null;
  status: "verified" | "under_review" | "rejected";
  amount_santim: number | null;
  payer_name: string | null;
  receiver_name: string | null;
  receiver_account: string | null;
  paid_at: string | null;
  note: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

/** One provider checkout under a payment. */
export interface PaymentAttempt {
  id: string;
  payment_id: string;
  provider: "payo" | "chapa" | "transfer";
  reference: string;
  provider_order_id: string | null;
  status: Exclude<PaymentState, "refunded" | "partially_refunded">;
  checkout_url: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentReconciliation {
  id: number;
  ran_at: string;
  checked: number;
  drifted: number;
  remaining: number;
  details: { tx_ref: string; ledger: string; gateway: string; note: string }[];
}

/** A player reviewing a team-mate. */
export interface Rating {
  id: string;
  group_id: string;
  rated_player_id: string;
  rated_by: string;
  attendance_score: number;
  behavior_score: number;
  teamwork_score: number;
  payment_score: number;
  comment: string;
  created_at: string;
  /** The played match the review is for. */
  match_id?: string | null;
}

/** A player reviewing a field. Comments here are shown publicly. */
export interface FieldRating {
  id: string;
  field_id: string;
  player_id: string;
  score: number;
  comment: string;
  created_at: string;
}

/**
 * A player reviewing a field operator. The score is public (it rolls up into
 * the operator's profile rating); the comment is visible only to its author
 * and to admins.
 */
export interface OperatorRating {
  id: string;
  operator_id: string;
  field_id: string | null;
  player_id: string;
  score: number;
  comment: string;
  created_at: string;
}

export interface Report {
  id: string;
  target_type: ReportTarget;
  reported_player_id: string | null;
  reported_operator_id: string | null;
  reported_by: string;
  group_id: string | null;
  field_id: string | null;
  reason: string;
  description: string;
  status: ReportStatus;
  action_taken: AdminAction;
  resolution_note: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

// Convenience "joined" shapes used by the UI ------------------------------

export interface FieldWithOperator extends Field {
  operator?: Profile | null;
  slots?: FieldSlot[];
  images?: FieldImage[];
}

export interface GroupWithRelations extends Group {
  field?: Field;
  slot?: FieldSlot;
  organizer?: Profile;
  members?: (GroupMember & { player?: Profile })[];
  applications?: (GroupApplication & { player?: Profile })[];
  match_score?: number; // computed placeholder, see lib/match-score.ts
}

export interface ApplicationWithRelations extends GroupApplication {
  group?: GroupWithRelations;
  player?: Profile;
}

export interface BookingWithRelations extends Booking {
  field?: Field | null;
  slot?: FieldSlot | null;
  group?: Group | null;
}

export interface GroupDueWithPlayer extends GroupDue {
  player?: Profile | null;
}

export interface FieldRatingWithPlayer extends FieldRating {
  player?: Profile | null;
}

export interface OperatorRatingWithRelations extends OperatorRating {
  player?: Profile | null;
  operator?: Profile | null;
  field?: Field | null;
}

export interface ReportWithRelations extends Report {
  reported_player?: Profile | null;
  reported_operator?: Profile | null;
  reporter?: Profile | null;
  group?: Group | null;
  field?: Field | null;
}

/**
 * A message filed through the public support form. Anyone can create one
 * (signed in or not); only admins can read them, and they surface in the
 * console's notification bell.
 */
export interface SupportRequest {
  id: string;
  /** KM-YYMMDD-NNNN code echoed back to the sender. */
  reference: string;
  topic: string;
  full_name: string;
  email: string;
  phone: string;
  reporter_role: string;
  message: string;
  status: "new" | "read" | "closed";
  user_id: string | null;
  created_at: string;
}

/** A friend request from `requester_id` to `addressee_id`; accepted rows are friendships. */
export interface Friendship {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted";
  created_at: string;
  responded_at: string | null;
  requester?: Profile | null;
  addressee?: Profile | null;
}

/** A direct chat between two players, or a squad chat tied to a group. */
export interface Conversation {
  id: string;
  kind: "direct" | "group";
  group_id: string | null;
  created_by: string | null;
  created_at: string;
  last_message_at: string;
  pinned_message_id?: string | null;
}

export interface ConversationMember {
  conversation_id: string;
  player_id: string;
  joined_at: string;
  last_read_at: string;
  player?: Profile | null;
}

export interface Message {
  id: string;
  conversation_id: string;
  /** Null for the events and call ups the database posts. */
  sender_id: string | null;
  /** Events and call ups are written as "English|Amharic"; the app shows the English half. */
  body: string;
  kind: "text" | "event" | "callup";
  /** The match a call up or a match event is about. */
  ref_id: string | null;
  created_at: string;
}

/** One row of a player's bell, written by the database (friendships for now). */
export interface Notification {
  id: number;
  user_id: string;
  kind:
    | "friend_request"
    | "friend_accepted"
    | "group_invite"
    | "application_accepted"
    | "application_declined"
    | "application_withdrawn"
    | "member_removed"
    | "match_booked"
    | "callup_reminder";
  actor_id: string | null;
  /** The friendship id for both kinds. */
  ref_id: string | null;
  read_at: string | null;
  created_at: string;
  actor?: Pick<Profile, "id" | "full_name" | "username" | "avatar_url"> | null;
  /** For group kinds: the group the row is about (resolved from ref_id). */
  group?: { id: string; title: string } | null;
}
