"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  Loader2,
  Pin,
  Plus,
  Search,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import {
  createNote,
  deleteNote,
  getNotes,
  toggleNotePinned,
  updateNote,
  type Note,
  type NoteColor,
} from "@/lib/supabase/notes";
import { cn } from "@/lib/utils";

const COLORS: { value: NoteColor; label: string; className: string }[] = [
  { value: "default", label: "Default", className: "bg-surface-elevated" },
  { value: "emerald", label: "Emerald", className: "bg-emerald-500/20" },
  { value: "blue", label: "Blue", className: "bg-blue-500/20" },
  { value: "purple", label: "Purple", className: "bg-purple-500/20" },
  { value: "orange", label: "Orange", className: "bg-orange-500/20" },
  { value: "amber", label: "Amber", className: "bg-amber-500/20" },
  { value: "red", label: "Red", className: "bg-red-500/20" },
];

const COLOR_BORDERS: Record<NoteColor, string> = {
  default: "border-line-subtle",
  emerald: "border-emerald-500/30",
  blue: "border-blue-500/30",
  purple: "border-purple-500/30",
  orange: "border-orange-500/30",
  amber: "border-amber-500/30",
  red: "border-red-500/30",
};

type FilterMode = "all" | "pinned";

export function NotesView() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getNotes();
      setNotes(result);
    } catch (err) {
      console.error("[NEGM OS] getNotes:", err);
      setError("Unable to load notes. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchNotes();
  }, [fetchNotes]);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();

    return notes.filter((note) => {
      if (filter === "pinned" && !note.pinned) return false;
      if (!q) return true;

      return [
        note.title ?? "",
        note.content,
        ...(note.tags ?? []),
      ].join(" ").toLowerCase().includes(q);
    });
  }, [notes, query, filter]);

  const handleSave = async (input: {
    title: string;
    content: string;
    tags: string[];
    color: NoteColor;
  }) => {
    try {
      if (editingNote) {
        await updateNote(editingNote.id, input);
      } else {
        await createNote(input);
      }

      setEditorOpen(false);
      setEditingNote(null);
      await fetchNotes();
    } catch (err) {
      console.error("[NEGM OS] saveNote:", err);
      throw err;
    }
  };

  const handlePin = async (note: Note) => {
    const nextPinned = !note.pinned;
    setNotes((current) =>
      current.map((item) =>
        item.id === note.id ? { ...item, pinned: nextPinned } : item,
      ),
    );

    try {
      await toggleNotePinned(note.id, nextPinned);
    } catch (err) {
      console.error("[NEGM OS] pinNote:", err);
      await fetchNotes();
      setError("Could not update the pinned status.");
    }
  };

  const handleDelete = async (note: Note) => {
    if (!window.confirm(`Delete "${note.title || "Untitled note"}"?`)) return;

    try {
      await deleteNote(note.id);
      setNotes((current) => current.filter((item) => item.id !== note.id));
    } catch (err) {
      console.error("[NEGM OS] deleteNote:", err);
      setError("Could not delete this note.");
    }
  };

  const openNew = () => {
    setEditingNote(null);
    setEditorOpen(true);
  };

  const openEdit = (note: Note) => {
    setEditingNote(note);
    setEditorOpen(true);
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6 sm:p-10">
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-2"
      >
        <p className="font-mono text-[10px] uppercase tracking-widest text-ink-quaternary">
          Personal workspace
        </p>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-light tracking-tight text-ink-primary sm:text-4xl">
              Notes
            </h1>
            <p className="mt-2 text-[13px] text-ink-tertiary">
              Capture ideas, thoughts and important information.
            </p>
          </div>

          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-[12px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
          >
            <Plus className="h-3.5 w-3.5" />
            New note
          </button>
        </div>
        <p className="mt-1 flex items-center gap-2 text-[11px] text-ink-tertiary">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Synced with Supabase · {notes.length} notes
        </p>
      </motion.section>

      <section className="flex flex-wrap items-center gap-3 rounded-xl border border-line-subtle bg-surface-panel/40 p-3">
        <div className="flex min-w-[180px] flex-1 items-center gap-2 rounded-lg border border-line-subtle bg-surface-base/60 px-3 py-2">
          <Search className="h-3.5 w-3.5 text-ink-tertiary" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes..."
            className="w-full bg-transparent text-[12px] text-ink-primary outline-none placeholder:text-ink-quaternary"
          />
        </div>

        <div className="flex rounded-lg border border-line-subtle bg-surface-base/60 p-1">
          <FilterButton
            active={filter === "all"}
            onClick={() => setFilter("all")}
          >
            All notes
          </FilterButton>
          <FilterButton
            active={filter === "pinned"}
            onClick={() => setFilter("pinned")}
          >
            <Pin className="mr-1 inline h-3 w-3" />
            Pinned
          </FilterButton>
        </div>
      </section>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-status-danger/20 bg-status-danger/5 px-4 py-3 text-[12px] text-status-danger">
          <AlertCircle className="h-4 w-4" />
          {error}
          <button onClick={() => void fetchNotes()} className="ml-auto underline">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center gap-3 py-20 text-ink-tertiary">
          <Loader2 className="h-5 w-5 animate-spin" />
          <p className="text-[12px]">Loading your notes...</p>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line-subtle py-16 text-center">
          <StickyNote className="h-8 w-8 text-ink-quaternary" />
          <p className="text-[13px] text-ink-secondary">
            {query ? "No matching notes found." : "No notes here yet."}
          </p>
          {!query && (
            <button
              onClick={openNew}
              className="text-[12px] text-emerald-300 hover:text-emerald-200"
            >
              Create your first note
            </button>
          )}
        </div>
      ) : (
        <motion.div layout className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {filteredNotes.map((note) => (
              <motion.article
                layout
                key={note.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className={cn(
                  "group flex min-h-[190px] flex-col rounded-xl border bg-surface-panel/50 p-4 transition-colors hover:bg-surface-panel",
                  COLOR_BORDERS[note.color] ?? COLOR_BORDERS.default,
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    onClick={() => openEdit(note)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <h3 className="truncate text-[14px] font-medium text-ink-primary">
                      {note.title || "Untitled note"}
                    </h3>
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => void handlePin(note)}
                      title={note.pinned ? "Unpin note" : "Pin note"}
                      className={cn(
                        "rounded-md p-1.5 transition-colors hover:bg-surface-hover",
                        note.pinned ? "text-emerald-300" : "text-ink-quaternary",
                      )}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => void handleDelete(note)}
                      title="Delete note"
                      className="rounded-md p-1.5 text-ink-quaternary transition-colors hover:bg-red-500/10 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <button
                  onClick={() => openEdit(note)}
                  className="mt-3 flex-1 text-left"
                >
                  <p className="line-clamp-5 whitespace-pre-wrap text-[12px] leading-relaxed text-ink-secondary">
                    {note.content || "No content"}
                  </p>
                </button>

                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {(note.tags ?? []).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-line-subtle bg-surface-base/60 px-2 py-0.5 text-[9px] text-ink-tertiary"
                    >
                      {tag}
                    </span>
                  ))}
                  <span className="ml-auto font-mono text-[9px] text-ink-quaternary">
                    {new Date(note.updated_at).toLocaleDateString()}
                  </span>
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      <AnimatePresence>
        {editorOpen && (
          <NoteEditor
            key={editingNote?.id ?? "new"}
            note={editingNote}
            onClose={() => {
              setEditorOpen(false);
              setEditingNote(null);
            }}
            onSave={handleSave}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-md px-3 py-1.5 text-[11px] transition-colors",
        active
          ? "bg-emerald-500/10 text-emerald-300"
          : "text-ink-tertiary hover:text-ink-primary",
      )}
    >
      {children}
    </button>
  );
}

function NoteEditor({
  note,
  onClose,
  onSave,
}: {
  note: Note | null;
  onClose: () => void;
  onSave: (input: {
    title: string;
    content: string;
    tags: string[];
    color: NoteColor;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState(note?.title ?? "");
  const [content, setContent] = useState(note?.content ?? "");
  const [tagsText, setTagsText] = useState((note?.tags ?? []).join(", "));
  const [color, setColor] = useState<NoteColor>(note?.color ?? "default");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      await onSave({
        title,
        content,
        tags: tagsText.split(",").map((tag) => tag.trim()).filter(Boolean),
        color,
      });
    } catch {
      setError("Could not save the note. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
    >
      <button
        aria-label="Close editor"
        onClick={() => !saving && onClose()}
        className="absolute inset-0 bg-surface-void/75 backdrop-blur-sm"
      />

      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.98 }}
        className="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-line-default bg-surface-panel shadow-elev-4"
      >
        <div className="flex items-center justify-between border-b border-line-subtle px-5 py-4">
          <h2 className="text-[14px] font-medium text-ink-primary">
            {note ? "Edit note" : "New note"}
          </h2>
          <button
            onClick={onClose}
            disabled={saving}
            className="rounded-md p-1.5 text-ink-tertiary hover:bg-surface-hover"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="flex flex-col gap-4 p-5">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Note title"
              className="w-full border-b border-line-subtle bg-transparent pb-3 text-lg text-ink-primary outline-none placeholder:text-ink-quaternary"
              autoFocus
            />

            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Start writing..."
              rows={9}
              className="w-full resize-y bg-transparent text-[13px] leading-relaxed text-ink-secondary outline-none placeholder:text-ink-quaternary"
            />

            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Tags (comma separated)"
              className="w-full rounded-lg border border-line-subtle bg-surface-base/60 px-3 py-2 text-[12px] text-ink-primary outline-none placeholder:text-ink-quaternary"
            />

            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[10px] uppercase tracking-widest text-ink-tertiary">
                Color
              </span>
              {COLORS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  title={item.label}
                  onClick={() => setColor(item.value)}
                  className={cn(
                    "h-6 w-6 rounded-full border-2",
                    item.className,
                    color === item.value
                      ? "border-emerald-300 ring-2 ring-emerald-500/20"
                      : "border-transparent",
                  )}
                />
              ))}
            </div>

            {error && (
              <p className="text-[11px] text-status-danger">{error}</p>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-line-subtle px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-md px-3 py-2 text-[12px] text-ink-secondary hover:bg-surface-hover"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-[12px] font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3 w-3 animate-spin" />}
              {saving ? "Saving..." : "Save note"}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
