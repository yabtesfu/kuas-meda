// ---------------------------------------------------------------------------
// Kuas Meda - shared domain & database types
// These mirror the Supabase SQL schema (see supabase/schema.sql) so the mock
// layer and a future real Supabase layer share the exact same shapes.
// ---------------------------------------------------------------------------

export type UserRole = "player" | "field_operator" | "admin";
export type SkillLevel = "beginner" | "intermediate" | "advanced" | "mixed";
export type FieldType = "5v5" | "7v7" | "11v11";
export type FieldStatus = "active" | "inactive";
export type SlotStatus = "available" | "booked" | "blocked";
export type GroupStatus = "open" | "full" | "completed" | "cancelled";
export type GroupRole = "captain" | "player";
export type ApplicationStatus = "pending" | "accepted" | "rejected";
export type BookingStatus = "pending" | "approved" | "cancelled" | "completed";
export type PaymentStatus = "unpaid" | "partially_paid" | "paid";
export type ReportStatus = "pending" | "reviewed" | "dismissed";
export type PlayerPosition =
  | "goalkeeper"
  | "defender"
  | "midfielder"
  | "forward"
  | "any";

export interface Profile {
  id: string;
  full_name: string;
  phone_number: string | null;
  role: UserRole;
  preferred_position: PlayerPosition;
  skill_level: SkillLevel;
  rating: number; // 0 - 5
  reliability_score: number; // 0 - 100
  avatar_url?: string | null;
  created_at: string;
}

export interface Field {
  id: string;
  operator_id: string;
  name: string;
  description: string;
  location_name: string;
  city: string;
  sub_city: string;
  latitude: number | null;
  longitude: number | null;
  price_per_hour: number;
  field_type: FieldType;
  status: FieldStatus;
  image_url: string | null;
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
  slot_id: string;
  created_by: string;
  title: string;
  description: string;
  skill_level: SkillLevel;
  max_players: number;
  current_players: number;
  price_per_player: number;
  status: GroupStatus;
  positions_needed: PlayerPosition[];
  created_at: string;
}

export interface GroupMember {
  id: string;
  group_id: string;
  player_id: string;
  role_in_group: GroupRole;
  joined_at: string;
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
}

export interface Report {
  id: string;
  reported_player_id: string;
  reported_by: string;
  group_id: string | null;
  reason: string;
  description: string;
  status: ReportStatus;
  created_at: string;
}

// Convenience "joined" shapes used by the UI ------------------------------

export interface FieldWithOperator extends Field {
  operator?: Profile;
  slots?: FieldSlot[];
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
}
