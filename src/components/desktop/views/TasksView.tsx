"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  ListTodo,
  Loader2,
  Plus,
  X,
} from "lucide-react";
import { type Task, type TaskPriority } from "@/lib/mock-data";
import {
  getTasks,
  toggleTask as toggleTaskInDb,
} from "@/lib/supabase/queries";
import { supabase } from "@/lib/supabase/client";
import { cn, formatRelativeTime, isToday } from "@/lib/utils";

// ============================================================
// TasksView — tasks and reminders (real Supabase data + Add form)
// ============================================================

type FilterMode = "all" | "pending" | "completed";
type LoadStatus = "loading" | "ready" | "error";

interface PriorityStyle {
  bg: string;
  text: string;
  border: string;
}

const PRIORITY_STYLES: Record<TaskPriority, PriorityStyle> = {
  urgent: {
    bg: "bg-red-500/10",
    text: "text-red-300",
    border: "border-red-500/20",
  },
  high: {
    bg: "bg-orange-500/10",
    text: "text-orange-300",
    border: "border-orange-500/20",
  },
  medium: {
    bg: "bg-blue-500/10",
    text: "text-blue-300",
    border: "border-blue-500/20",
  },
  low: {
    bg: "bg-surface-elevated",
    text: "text-ink-tertiary",
    border: "border-line-subtle",
  },
};

const PRIORITY_LABEL: Record<TaskPriority, string> = {
  urgent: "Urgent",
  high: "High",
  medium: "Medium",
  low: "Low",
};

const PRIORITY_ORDER: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export function TasksView() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [filter, setFilter] = useState<FilterMode>("pending");
  const [showAddModal, setShowAddModal] = useState(false);

  const fetchTasks = useCallback(async () => {
    setStatus("loading");
    const data = await getTasks();
    setTasks(data);
    setStatus("ready");
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const filtered = useMemo(() => {
    let list = tasks;
    if (filter === "pending") list = tasks.filter((t) => !t.completed);
    else if (filter === "completed") list = tasks.filter((t) => t.completed);

    if (filter === "completed") {
      return [...list].sort((a, b) => {
        const aTime = a.dueDate ? new Date(a.dueDate).getTime() : 0;
        const bTime = b.dueDate ? new Date(b.dueDate).getTime() : 0;
        return bTime - aTime;
      });
    }
    return [...list].sort((a, b) => {
      const aPrio = PRIORITY_ORDER[a.priority];
      const bPrio = PRIORITY_ORDER[b.priority];
      if (aPrio !== bPrio) return aPrio - bPrio;
      const aTime = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
      const bTime = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
      return aTime - bTime;
    });
  }, [tasks, filter]);

  const counts = useMemo(
    () => ({
      all: tasks.length,
      pending: tasks.filter((t) => !t.completed).length,
      completed: tasks.filter((t) => t.completed).length,
    }),
    [tasks],
  );

  const handleToggle = useCallback(
    async (id: string, currentCompleted: boolean) => {
      const newCompleted = !currentCompleted;
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, completed: newCompleted } : t,
        ),
      );
      const success = await toggleTaskInDb(id, newCompleted);
      if (!success) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === id ? { ...t, completed: currentCompleted } : t,
          ),
        );
      }
    },
    [],
  );

  const handleCreateTask = useCallback(
    async (data: {
      title: string;
      priority: TaskPriority;
      dueDate: string | null;
      note: string | null;
    }) => {
      const { error } = await supabase.from("tasks").insert({
        title: data.title,
        priority: data.priority,
        due_date: data.dueDate,
        note: data.note,
      });

      if (error) {
        console.error("[NEGM OS] createTask error:", error.message);
        return false;
      }

      await fetchTasks();
      return true;
    },
    [fetchTasks],
  );

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-6 sm:p-10">
      {/* Header */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col gap-2"
      >
        <p className="font-mono text-[10px] uppercase tracking-widest text-ink-quaternary">
          Section
        </p>
        <h1 className="text-3xl font-light tracking-tight text-ink-primary sm:text-4xl">
          Tasks
        </h1>
        <p className="flex items-center gap-2 text-[13px] text-ink-tertiary">
          <span className="inline-block h-1 w-1 rounded-full bg-emerald-400/60" />
          Synced with Supabase · Toggles and creates persist
        </p>
      </motion.section>

      {/* Toolbar */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        className="flex items-center justify-between gap-3 rounded-xl border border-line-subtle bg-surface-panel/40 p-3"
      >
        <div className="flex items-center gap-1 rounded-lg border border-line-subtle bg-surface-base/60 p-1">
          <FilterTab
            active={filter === "all"}
            onClick={() => setFilter("all")}
            label="All"
            count={counts.all}
          />
          <FilterTab
            active={filter === "pending"}
            onClick={() => setFilter("pending")}
            label="Pending"
            count={counts.pending}
          />
          <FilterTab
            active={filter === "completed"}
            onClick={() => setFilter("completed")}
            label="Completed"
            count={counts.completed}
          />
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-300 transition-all hover:bg-emerald-500/20 hover:shadow-glow-sm"
        >
          <Plus className="h-3 w-3" strokeWidth={1.5} />
          Add task
        </button>
      </motion.section>

      {/* Task list */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col rounded-xl border border-line-subtle bg-surface-panel/40 p-2"
      >
        {status === "loading" && (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <Loader2 className="h-5 w-5 animate-spin text-ink-tertiary" strokeWidth={1.5} />
            <p className="text-[12px] text-ink-tertiary">Loading tasks…</p>
          </div>
        )}

        {status === "ready" && filtered.length === 0 && (
          <EmptyState filter={filter} />
        )}

        {status === "ready" && filtered.length > 0 && (
          <ul className="flex flex-col">
            <AnimatePresence initial={false}>
              {filtered.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  onToggle={() => handleToggle(task.id, task.completed)}
                />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </motion.section>

      <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-ink-quaternary">
        <span className="inline-block h-1 w-1 rounded-full bg-emerald-400/60" />
        Click the circle to toggle · Click Add task to create
      </p>

      {/* Add task modal */}
      <AnimatePresence>
        {showAddModal && (
          <AddTaskModal
            onClose={() => setShowAddModal(false)}
            onSubmit={handleCreateTask}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// --- Filter tab -----------------------------------------------------------

function FilterTab({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-all",
        active
          ? "bg-emerald-500/10 text-emerald-300 shadow-glow-sm"
          : "text-ink-tertiary hover:text-ink-secondary",
      )}
    >
      {label}
      <span
        className={cn(
          "font-mono text-[10px] tabular",
          active ? "text-emerald-300/70" : "text-ink-quaternary",
        )}
      >
        {count}
      </span>
    </button>
  );
}

// --- Task row -------------------------------------------------------------

function TaskRow({
  task,
  onToggle,
}: {
  task: Task;
  onToggle: () => void;
}) {
  const priority = PRIORITY_STYLES[task.priority];
  const due = task.dueDate ? new Date(task.dueDate) : null;
  const dueLabel = due ? formatRelativeTime(due.toISOString()) : null;
  const overdue = due !== null && !task.completed && due.getTime() < Date.now();
  const dueToday = due !== null && isToday(due.toISOString());

  const duePrefix = overdue
    ? "Overdue · "
    : dueToday && !task.completed
      ? "Today · "
      : "";

  return (
    <motion.li
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="flex items-start gap-3 border-t border-line-subtle/50 px-3 py-3 transition-colors first:border-t-0 hover:bg-surface-hover/30"
    >
      <button
        onClick={onToggle}
        aria-label={task.completed ? "Mark as pending" : "Mark as completed"}
        className={cn(
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all",
          task.completed
            ? "border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20"
            : "border-line-strong hover:border-emerald-500/40 hover:bg-emerald-500/5",
        )}
      >
        {task.completed && (
          <Check className="h-2.5 w-2.5 text-emerald-300" strokeWidth={2.5} />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p
            className={cn(
              "text-[13px] leading-snug",
              task.completed
                ? "text-ink-tertiary line-through"
                : "text-ink-primary",
            )}
          >
            {task.title}
          </p>
          <span
            className={cn(
              "shrink-0 rounded-full border px-2 py-0.5 text-[9px] uppercase tracking-widest",
              priority.bg,
              priority.text,
              priority.border,
            )}
          >
            {PRIORITY_LABEL[task.priority]}
          </span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-tertiary">
          {dueLabel && (
            <span
              className={cn(
                "inline-flex items-center gap-1 font-mono tabular",
                overdue
                  ? "text-status-danger"
                  : dueToday && !task.completed
                    ? "text-amber-300"
                    : "text-ink-tertiary",
              )}
            >
              <CalendarClock className="h-3 w-3" strokeWidth={1.5} />
              {duePrefix}
              {dueLabel}
            </span>
          )}
          {task.note && (
            <>
              <span className="text-ink-quaternary">·</span>
              <span className="truncate text-ink-tertiary">{task.note}</span>
            </>
          )}
        </div>
      </div>
    </motion.li>
  );
}

// --- Empty state ---------------------------------------------------------

function EmptyState({ filter }: { filter: FilterMode }) {
  const message =
    filter === "completed"
      ? "No completed tasks yet."
      : filter === "pending"
        ? "No pending tasks. You're all caught up."
        : "No tasks. Add one to get started.";

  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      {filter === "pending" ? (
        <CheckCircle2
          className="h-6 w-6 text-emerald-300/60"
          strokeWidth={1.5}
        />
      ) : (
        <ListTodo className="h-6 w-6 text-ink-quaternary" strokeWidth={1.5} />
      )}
      <p className="text-[13px] text-ink-tertiary">{message}</p>
    </div>
  );
}

// --- Add task modal ------------------------------------------------------

interface AddTaskData {
  title: string;
  priority: TaskPriority;
  dueDate: string | null;
  note: string | null;
}

function AddTaskModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (data: AddTaskData) => Promise<boolean>;
}) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }

    setProcessing(true);
    setError(null);

    const success = await onSubmit({
      title: title.trim(),
      priority,
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      note: note.trim() || null,
    });

    setProcessing(false);

    if (success) {
      onClose();
    } else {
      setError("Failed to create task. Try again.");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && !processing) {
      onClose();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        aria-hidden
        onClick={() => !processing && onClose()}
        className="absolute inset-0 bg-surface-void/70 backdrop-blur-sm"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-md overflow-hidden rounded-xl border border-line-default bg-surface-panel/95 shadow-elev-4 backdrop-blur-xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line-subtle px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10">
              <Plus className="h-3.5 w-3.5 text-emerald-300" strokeWidth={1.5} />
            </div>
            <h3 className="text-[13px] font-medium text-ink-primary">
              Add Task
            </h3>
          </div>
          <button
            onClick={onClose}
            disabled={processing}
            className="flex h-7 w-7 items-center justify-center rounded-md text-ink-tertiary transition-colors hover:bg-surface-hover hover:text-ink-primary disabled:opacity-40"
            aria-label="Close"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} onKeyDown={handleKeyDown}>
          <div className="flex flex-col gap-4 px-5 py-5">
            {/* Title */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="task-title"
                className="font-mono text-[10px] uppercase tracking-widest text-ink-tertiary"
              >
                Title <span className="text-status-danger">*</span>
              </label>
              <input
                id="task-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What needs to be done?"
                autoFocus
                disabled={processing}
                className="rounded-lg border border-line-subtle bg-surface-panel/60 px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-quaternary focus:border-emerald-500/40 focus:outline-none focus:bg-surface-panel/80 disabled:opacity-60"
                style={{ boxShadow: "none" }}
              />
            </div>

            {/* Priority */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="task-priority"
                className="font-mono text-[10px] uppercase tracking-widest text-ink-tertiary"
              >
                Priority
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(Object.keys(PRIORITY_LABEL) as TaskPriority[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    disabled={processing}
                    className={cn(
                      "rounded-md border px-2 py-1.5 text-[11px] font-medium uppercase tracking-widest transition-all disabled:opacity-60",
                      priority === p
                        ? cn(PRIORITY_STYLES[p].bg, PRIORITY_STYLES[p].text, PRIORITY_STYLES[p].border)
                        : "border-line-subtle text-ink-tertiary hover:border-line-strong hover:text-ink-secondary",
                    )}
                  >
                    {PRIORITY_LABEL[p]}
                  </button>
                ))}
              </div>
            </div>

            {/* Due date */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="task-due"
                className="font-mono text-[10px] uppercase tracking-widest text-ink-tertiary"
              >
                Due date <span className="text-ink-quaternary">(optional)</span>
              </label>
              <input
                id="task-due"
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                disabled={processing}
                className="rounded-lg border border-line-subtle bg-surface-panel/60 px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-quaternary focus:border-emerald-500/40 focus:outline-none focus:bg-surface-panel/80 disabled:opacity-60 [color-scheme:dark]"
                style={{ boxShadow: "none" }}
              />
            </div>

            {/* Note */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="task-note"
                className="font-mono text-[10px] uppercase tracking-widest text-ink-tertiary"
              >
                Note <span className="text-ink-quaternary">(optional)</span>
              </label>
              <textarea
                id="task-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Additional context…"
                rows={2}
                disabled={processing}
                className="resize-none rounded-lg border border-line-subtle bg-surface-panel/60 px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-quaternary focus:border-emerald-500/40 focus:outline-none focus:bg-surface-panel/80 disabled:opacity-60"
                style={{ boxShadow: "none" }}
              />
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 rounded-md border border-status-danger/20 bg-status-danger/5 px-3 py-2">
                <AlertCircle className="h-3 w-3 shrink-0 text-status-danger" strokeWidth={1.5} />
                <p className="text-[11px] text-status-danger">{error}</p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-line-subtle px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              disabled={processing}
              className="rounded-md border border-line-subtle bg-surface-panel/60 px-3 py-1.5 text-[12px] text-ink-secondary transition-colors hover:bg-surface-elevated hover:text-ink-primary disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={processing || !title.trim()}
              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-[12px] font-medium text-emerald-300 transition-all hover:bg-emerald-500/20 hover:shadow-glow-sm disabled:opacity-60"
            >
              {processing ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.5} />
                  Saving…
                </>
              ) : (
                <>
                  <Check className="h-3 w-3" strokeWidth={1.5} />
                  Create task
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
