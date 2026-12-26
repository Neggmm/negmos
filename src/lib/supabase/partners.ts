import { supabase } from "./client";

export type PartnerCategory = "personal" | "professional" | "both";
export type InteractionType = "call" | "meeting" | "message" | "email" | "other";
export type FollowupStatus = "pending" | "completed" | "cancelled";
export type FollowupPriority = "low" | "medium" | "high" | "urgent";
export type PartnerProjectStatus =
  | "planned"
  | "active"
  | "on_hold"
  | "completed"
  | "cancelled";

export interface Partner {
  id: string;
  user_id: string;
  display_name: string;
  category: PartnerCategory;
  relationship_type: string | null;
  company: string | null;
  job_title: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  location: string | null;
  birthday: string | null;
  closeness: number;
  rating: number | null;
  tags: string[];
  notes: string;
  avatar_url: string | null;
  is_favorite: boolean;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PartnerInteraction {
  id: string;
  user_id: string;
  partner_id: string;
  interaction_type: InteractionType;
  title: string;
  summary: string;
  outcome: string | null;
  occurred_at: string;
  duration_minutes: number | null;
  created_at: string;
}

export interface PartnerFollowup {
  id: string;
  user_id: string;
  partner_id: string;
  title: string;
  description: string;
  due_at: string;
  status: FollowupStatus;
  priority: FollowupPriority;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PartnerProject {
  id: string;
  user_id: string;
  partner_id: string;
  name: string;
  description: string;
  status: PartnerProjectStatus;
  start_date: string | null;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

export type PartnerInput = Pick<Partner, "display_name"> &
  Partial<Omit<Partner, "id" | "user_id" | "created_at" | "updated_at">>;

export type InteractionInput = Pick<
  PartnerInteraction,
  "partner_id" | "title"
> &
  Partial<
    Pick<
      PartnerInteraction,
      | "interaction_type"
      | "summary"
      | "outcome"
      | "occurred_at"
      | "duration_minutes"
    >
  >;

export type FollowupInput = Pick<
  PartnerFollowup,
  "partner_id" | "title" | "due_at"
> &
  Partial<
    Pick<
      PartnerFollowup,
      "description" | "status" | "priority" | "completed_at"
    >
  >;

export type PartnerProjectInput = Pick<
  PartnerProject,
  "partner_id" | "name"
> &
  Partial<
    Pick<
      PartnerProject,
      "description" | "status" | "start_date" | "due_date"
    >
  >;

async function getCurrentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();

  if (error) throw error;
  if (!data.user) throw new Error("You must be signed in.");

  return data.user.id;
}

// ============================================================
// PARTNERS
// ============================================================

export async function getPartners(includeArchived = false): Promise<Partner[]> {
  let query = supabase
    .from("partners")
    .select("*")
    .order("is_favorite", { ascending: false })
    .order("display_name", { ascending: true });

  if (!includeArchived) {
    query = query.is("archived_at", null);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []) as Partner[];
}

export async function createPartner(input: PartnerInput): Promise<Partner> {
  const userId = await getCurrentUserId();

  const { data, error } = await supabase
    .from("partners")
    .insert({
      ...input,
      user_id: userId,
      display_name: input.display_name.trim(),
      category: input.category ?? "personal",
    })
    .select("*")
    .single();

  if (error) throw error;
  return data as Partner;
}

export async function updatePartner(
  id: string,
  input: Partial<PartnerInput>,
): Promise<void> {
  const payload = { ...input };

  if (payload.display_name !== undefined) {
    payload.display_name = payload.display_name.trim();
  }

  const { error } = await supabase
    .from("partners")
    .update(payload)
    .eq("id", id);

  if (error) throw error;
}

export async function deletePartner(id: string): Promise<void> {
  const { error } = await supabase
    .from("partners")
    .delete()
    .eq("id", id);

  if (error) throw error;
}

export async function togglePartnerFavorite(
  id: string,
  isFavorite: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("partners")
    .update({ is_favorite: isFavorite })
    .eq("id", id);

  if (error) throw error;
}

export async function archivePartner(
  id: string,
  archived: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("partners")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", id);

  if (error) throw error;
}

// ============================================================
// INTERACTIONS
// ============================================================

export async function getPartnerInteractions(
  partnerId: string,
): Promise<PartnerInteraction[]> {
  const { data, error } = await supabase
    .from("partner_interactions")
    .select("*")
    .eq("partner_id", partnerId)
    .order("occurred_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as PartnerInteraction[];
}

export async function createPartnerInteraction(
  input: InteractionInput,
): Promise<PartnerInteraction> {
  const userId = await getCurrentUserId();

  const { data, error } = await supabase
    .from("partner_interactions")
    .insert({
      user_id: userId,
      interaction_type: "message",
      summary: "",
      ...input,
    })
    .select("*")
    .single();

  if (error) throw error;
  return data as PartnerInteraction;
}

export async function deletePartnerInteraction(id: string): Promise<void> {
  const { error } = await supabase
    .from("partner_interactions")
    .delete()
    .eq("id", id);

  if (error) throw error;
}

// ============================================================
// FOLLOW-UPS
// ============================================================

export async function getPartnerFollowups(
  partnerId?: string,
): Promise<PartnerFollowup[]> {
  let query = supabase
    .from("partner_followups")
    .select("*")
    .order("due_at", { ascending: true });

  if (partnerId) query = query.eq("partner_id", partnerId);

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []) as PartnerFollowup[];
}

export async function createPartnerFollowup(
  input: FollowupInput,
): Promise<PartnerFollowup> {
  const userId = await getCurrentUserId();

  const { data, error } = await supabase
    .from("partner_followups")
    .insert({
      user_id: userId,
      description: "",
      priority: "medium",
      status: "pending",
      ...input,
    })
    .select("*")
    .single();

  if (error) throw error;
  return data as PartnerFollowup;
}

export async function updatePartnerFollowup(
  id: string,
  input: Partial<FollowupInput>,
): Promise<void> {
  const { error } = await supabase
    .from("partner_followups")
    .update(input)
    .eq("id", id);

  if (error) throw error;
}

// ============================================================
// PROJECTS
// ============================================================

export async function getPartnerProjects(
  partnerId?: string,
): Promise<PartnerProject[]> {
  let query = supabase
    .from("partner_projects")
    .select("*")
    .order("created_at", { ascending: false });

  if (partnerId) query = query.eq("partner_id", partnerId);

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []) as PartnerProject[];
}

export async function createPartnerProject(
  input: PartnerProjectInput,
): Promise<PartnerProject> {
  const userId = await getCurrentUserId();

  const { data, error } = await supabase
    .from("partner_projects")
    .insert({
      user_id: userId,
      description: "",
      status: "planned",
      ...input,
    })
    .select("*")
    .single();

  if (error) throw error;
  return data as PartnerProject;
}

export async function updatePartnerProject(
  id: string,
  input: Partial<PartnerProjectInput>,
): Promise<void> {
  const { error } = await supabase
    .from("partner_projects")
    .update(input)
    .eq("id", id);

  if (error) throw error;
}

export async function deletePartnerProject(id: string): Promise<void> {
  const { error } = await supabase
    .from("partner_projects")
    .delete()
    .eq("id", id);

  if (error) throw error;
}
