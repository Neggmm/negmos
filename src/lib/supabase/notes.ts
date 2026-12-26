import { supabase } from "./client";

export type NoteColor =
  | "default"
  | "emerald"
  | "blue"
  | "purple"
  | "orange"
  | "amber"
  | "red";

export interface Note {
  id: string;
  user_id: string;
  title: string | null;
  content: string;
  tags: string[];
  color: NoteColor;
  pinned: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateNoteInput {
  title: string;
  content: string;
  tags: string[];
  color: NoteColor;
}

export type UpdateNoteInput = Partial<CreateNoteInput>;

export async function getNotes(): Promise<Note[]> {
  const { data, error } = await supabase
    .from("notes")
    .select("*")
    .order("pinned", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as Note[];
}

export async function createNote(input: CreateNoteInput): Promise<Note> {
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    throw authError ?? new Error("You must be signed in.");
  }

  const { data, error } = await supabase
    .from("notes")
    .insert({
      user_id: authData.user.id,
      title: input.title.trim() || null,
      content: input.content,
      tags: input.tags,
      color: input.color,
    })
    .select("*")
    .single();

  if (error) throw error;
  return data as Note;
}

export async function updateNote(
  id: string,
  input: UpdateNoteInput,
): Promise<void> {
  const payload: Record<string, unknown> = {};

  if (input.title !== undefined) {
    payload.title = input.title.trim() || null;
  }
  if (input.content !== undefined) payload.content = input.content;
  if (input.tags !== undefined) payload.tags = input.tags;
  if (input.color !== undefined) payload.color = input.color;

  const { error } = await supabase
    .from("notes")
    .update(payload)
    .eq("id", id);

  if (error) throw error;
}

export async function toggleNotePinned(
  id: string,
  pinned: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("notes")
    .update({ pinned })
    .eq("id", id);

  if (error) throw error;
}

export async function deleteNote(id: string): Promise<void> {
  const { error } = await supabase
    .from("notes")
    .delete()
    .eq("id", id);

  if (error) throw error;
}
