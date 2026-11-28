"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  AlertCircle,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  Loader2,
  MapPin,
  Plus,
  X,
  type LucideIcon,
} from "lucide-react";
import { type CalendarEvent, type EventType } from "@/lib/mock-data";
import { getCalendarEvents } from "@/lib/supabase/queries";
import { supabase } from "@/lib/supabase/client";
import { cn, formatDate, formatTime } from "@/lib/utils";

// ============================================================
// CalendarView — day / week / month views + Add event form
// ============================================================

type CalendarViewMode = "day" | "week" | "month";
type LoadStatus = "loading" | "ready" | "error";

interface EventTypeStyle {
  bg: string;
  text: string;
  border: string;
  dot: string;
}

const EVENT_TYPE_STYLES: Record<EventType, EventTypeStyle> = {
  shift: {
    bg: "bg-emerald-500/10",
    text: "text-emerald-300",
    border: "border-emerald-500/30",
    dot: "bg-emerald-400",
  },
  lecture: {
    bg: "bg-blue-500/10",
    text: "text-blue-300",
    border: "border-blue-500/30",
    dot: "bg-blue-400",
  },
  appointment: {
    bg: "bg-purple-500/10",
    text: "text-purple-300",
    border: "border-purple-500/30",
    dot: "bg-purple-400",
  },
  personal: {
    bg: "bg-orange-500/10",
    text: "text-orange-300",
    border: "border-orange-500/30",
    dot: "bg-orange-400",
  },
  reminder: {
    bg: "bg-amber-500/10",
    text: "text-amber-300",
    border: "border-amber-500/30",
    dot: "bg-amber-400",
  },
};

const EVENT_TYPE_LABEL: Record<EventType, string> = {
  shift: "Shift",
  lecture: "Lecture",
  appointment: "Appointment",
  personal: "Personal",
  reminder: "Reminder",
};

// --- Date helpers ---------------------------------------------------------

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function startOfWeek(d: Date): Date {
  const x = startOfDay(d);
  const day = x.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  x.setDate(x.getDate() + diff);
  return x;
}

function startOfMonth(d: Date): Date {
  const x = new Date(d);
  x.setDate(1);
  x.setHours(0, 0, 0, 0);
  return x;
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function addMonths(d: Date, n: number): Date {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatHourLabel(hour: number): string {
  if (hour === 12) return "12 PM";
  if (hour > 12) return `${hour - 12} PM`;
  return `${hour} AM`;
}

function toDateTimeLocal(date: Date): string {
  const offset = date.getTimezoneOffset() * 60000;
  const local = new Date(date.getTime() - offset);
  return local.toISOString().slice(0, 16);
}

// --- Main component -------------------------------------------------------

export function CalendarView() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [viewMode, setViewMode] = useState<CalendarViewMode>("week");
  const [focusDate, setFocusDate] = useState<Date>(new Date());
  const [showAddModal, setShowAddModal] = useState(false);

  const fetchEvents = useCallback(async () => {
    setStatus("loading");
    const data = await getCalendarEvents();
    setEvents(data);
    setStatus("ready");
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleCreateEvent = useCallback(
    async (data: {
      title: string;
      type: EventType;
      startTime: string;
      endTime: string;
      location: string | null;
      note: string | null;
    }) => {
      const { error } = await supabase.from("calendar_events").insert({
        title: data.title,
        type: data.type,
        start_time: data.startTime,
        end_time: data.endTime,
        location: data.location,
        note: data.note,
      });

      if (error) {
        console.error("[NEGM OS] createEvent error:", error.message);
        return false;
      }

      await supabase.from("activity_log").insert({
        kind: "calendar",
        description: `New event: ${data.title}`,
      });

      await fetchEvents();
      return true;
    },
    [fetchEvents],
  );

  const goPrev = () => {
    if (viewMode === "day") setFocusDate((d) => addDays(d, -1));
    else if (viewMode === "week") setFocusDate((d) => addDays(d, -7));
    else setFocusDate((d) => addMonths(d, -1));
  };
  const goNext = () => {
    if (viewMode === "day") setFocusDate((d) => addDays(d, 1));
    else if (viewMode === "week") setFocusDate((d) => addDays(d, 7));
    else setFocusDate((d) => addMonths(d, 1));
  };
  const goToday = () => setFocusDate(new Date());

  const title = useMemo(() => {
    if (viewMode === "month") {
      return formatDate(focusDate, { month: "long", year: "numeric" });
    }
    if (viewMode === "week") {
      const start = startOfWeek(focusDate);
      const end = addDays(start, 6);
      return `${formatDate(start, { month: "short", day: "numeric" })} – ${formatDate(end, { month: "short", day: "numeric", year: "numeric" })}`;
    }
    return formatDate(focusDate, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }, [viewMode, focusDate]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6 sm:p-10">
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
          Calendar
        </h1>
        <p className="flex items-center gap-2 text-[13px] text-ink-tertiary">
          <span className="inline-block h-1 w-1 rounded-full bg-emerald-400/60" />
          Synced with Supabase · Events persist
        </p>
      </motion.section>

      {/* Toolbar */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col gap-3 rounded-xl border border-line-subtle bg-surface-panel/40 p-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-1 rounded-lg border border-line-subtle bg-surface-base/60 p-1">
          <ViewTab
            active={viewMode === "day"}
            onClick={() => setViewMode("day")}
            icon={Clock}
            label="Day"
          />
          <ViewTab
            active={viewMode === "week"}
            onClick={() => setViewMode("week")}
            icon={Columns3}
            label="Week"
          />
          <ViewTab
            active={viewMode === "month"}
            onClick={() => setViewMode("month")}
            icon={CalendarRange}
            label="Month"
          />
        </div>

        <p className="flex-1 text-center text-[13px] font-medium text-ink-primary">
          {title}
        </p>

        <div className="flex items-center justify-center gap-2 sm:justify-end">
          <button
            onClick={goPrev}
            aria-label="Previous"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-line-subtle bg-surface-panel/60 text-ink-tertiary transition-colors hover:bg-surface-elevated hover:text-ink-primary"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            onClick={goToday}
            className="rounded-md border border-line-subtle bg-surface-panel/60 px-3 py-1.5 text-[11px] font-medium uppercase tracking-widest text-ink-secondary transition-colors hover:border-emerald-500/30 hover:bg-emerald-500/10 hover:text-emerald-300"
          >
            Today
          </button>
          <button
            onClick={goNext}
            aria-label="Next"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-line-subtle bg-surface-panel/60 text-ink-tertiary transition-colors hover:bg-surface-elevated hover:text-ink-primary"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium uppercase tracking-widest text-emerald-300 transition-all hover:bg-emerald-500/20 hover:shadow-glow-sm"
          >
            <Plus className="h-3 w-3" strokeWidth={1.5} />
            Add
          </button>
        </div>
      </motion.section>

      {/* View content */}
      {status === "loading" ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-line-subtle bg-surface-panel/40 py-16 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-ink-tertiary" strokeWidth={1.5} />
          <p className="text-[13px] text-ink-tertiary">Loading events…</p>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={viewMode}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          >
            {viewMode === "day" && (
              <DayView focusDate={focusDate} events={events} />
            )}
            {viewMode === "week" && (
              <WeekView focusDate={focusDate} events={events} />
            )}
            {viewMode === "month" && (
              <MonthView focusDate={focusDate} events={events} />
            )}
          </motion.div>
        </AnimatePresence>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 px-1">
        <span className="font-mono text-[10px] uppercase tracking-widest text-ink-quaternary">
          Legend
        </span>
        {(Object.keys(EVENT_TYPE_STYLES) as EventType[]).map((type) => {
          const styles = EVENT_TYPE_STYLES[type];
          return (
            <span
              key={type}
              className="inline-flex items-center gap-1.5 text-[11px] text-ink-tertiary"
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", styles.dot)} />
              {EVENT_TYPE_LABEL[type]}
            </span>
          );
        })}
      </div>

      {/* Add event modal */}
      <AnimatePresence>
        {showAddModal && (
          <AddEventModal
            onClose={() => setShowAddModal(false)}
            onSubmit={handleCreateEvent}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// --- View tab -------------------------------------------------------------

function ViewTab({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: LucideIcon;
  label: string;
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
      <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
      {label}
    </button>
  );
}

// --- Day view -------------------------------------------------------------

function DayView({
  focusDate,
  events,
}: {
  focusDate: Date;
  events: CalendarEvent[];
}) {
  const dayStart = startOfDay(focusDate);
  const dayEnd = addDays(dayStart, 1);

  const dayEvents = events
    .filter((e) => {
      const start = new Date(e.start);
      return start >= dayStart && start < dayEnd;
    })
    .sort(
      (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
    );

  const hours = Array.from({ length: 17 }, (_, i) => i + 7);

  return (
    <div className="rounded-xl border border-line-subtle bg-surface-panel/40 p-4">
      {dayEvents.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
          <CalendarDays
            className="h-6 w-6 text-ink-quaternary"
            strokeWidth={1.5}
          />
          <p className="text-[13px] text-ink-tertiary">
            No events scheduled for this day.
          </p>
        </div>
      ) : (
        <div className="flex flex-col">
          {hours.map((hour) => {
            const hourStart = new Date(dayStart);
            hourStart.setHours(hour, 0, 0, 0);
            const hourEnd = new Date(dayStart);
            hourEnd.setHours(hour + 1, 0, 0, 0);

            const eventsInHour = dayEvents.filter((e) => {
              const start = new Date(e.start);
              return start >= hourStart && start < hourEnd;
            });

            return (
              <div
                key={hour}
                className="flex gap-4 border-t border-line-subtle/50 py-2 first:border-t-0"
              >
                <div className="w-14 shrink-0 pt-1">
                  <span className="font-mono text-[10px] uppercase tabular text-ink-quaternary">
                    {formatHourLabel(hour)}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1.5">
                  {eventsInHour.length === 0 ? (
                    <div className="h-8" />
                  ) : (
                    eventsInHour.map((event) => (
                      <EventCard key={event.id} event={event} />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// --- Week view ------------------------------------------------------------

function WeekView({
  focusDate,
  events,
}: {
  focusDate: Date;
  events: CalendarEvent[];
}) {
  const weekStart = startOfWeek(focusDate);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const today = new Date();

  return (
    <div className="rounded-xl border border-line-subtle bg-surface-panel/40 p-2">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-7">
        {days.map((day) => {
          const dayStart = startOfDay(day);
          const dayEnd = addDays(dayStart, 1);
          const dayEvents = events
            .filter((e) => {
              const start = new Date(e.start);
              return start >= dayStart && start < dayEnd;
            })
            .sort(
              (a, b) =>
                new Date(a.start).getTime() - new Date(b.start).getTime(),
            );
          const isToday = isSameDay(day, today);

          return (
            <div
              key={day.toISOString()}
              className={cn(
                "flex min-h-[140px] flex-col gap-1.5 rounded-lg border p-2",
                isToday
                  ? "border-emerald-500/30 bg-emerald-500/5"
                  : "border-line-subtle bg-surface-base/40",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-widest text-ink-tertiary">
                  {formatDate(day, { weekday: "short" })}
                </span>
                <span
                  className={cn(
                    "font-mono text-[12px] tabular",
                    isToday
                      ? "font-medium text-emerald-300"
                      : "text-ink-secondary",
                  )}
                >
                  {day.getDate()}
                </span>
              </div>
              {dayEvents.length === 0 ? (
                <div className="flex-1" />
              ) : (
                <div className="flex flex-col gap-1">
                  {dayEvents.map((event) => (
                    <WeekEventPill key={event.id} event={event} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// --- Month view -----------------------------------------------------------

function MonthView({
  focusDate,
  events,
}: {
  focusDate: Date;
  events: CalendarEvent[];
}) {
  const monthStart = startOfMonth(focusDate);
  const today = new Date();

  const gridStart = startOfWeek(monthStart);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  return (
    <div className="rounded-xl border border-line-subtle bg-surface-panel/40 p-3">
      <div className="grid grid-cols-7 gap-1 border-b border-line-subtle pb-2">
        {weekdays.map((day) => (
          <div
            key={day}
            className="text-center font-mono text-[10px] uppercase tracking-widest text-ink-tertiary"
          >
            {day}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 pt-1">
        {days.map((day) => {
          const dayStart = startOfDay(day);
          const dayEnd = addDays(dayStart, 1);
          const dayEvents = events.filter((e) => {
            const start = new Date(e.start);
            return start >= dayStart && start < dayEnd;
          });
          const inMonth = day.getMonth() === focusDate.getMonth();
          const isToday = isSameDay(day, today);

          return (
            <div
              key={day.toISOString()}
              className={cn(
                "flex min-h-[80px] flex-col gap-1 rounded-md border p-1.5",
                isToday
                  ? "border-emerald-500/40 bg-emerald-500/5"
                  : inMonth
                    ? "border-line-subtle/50 bg-surface-base/30"
                    : "border-transparent bg-transparent opacity-40",
              )}
            >
              <span
                className={cn(
                  "font-mono text-[11px] tabular",
                  isToday
                    ? "font-medium text-emerald-300"
                    : inMonth
                      ? "text-ink-secondary"
                      : "text-ink-quaternary",
                )}
              >
                {day.getDate()}
              </span>
              {dayEvents.length > 0 && (
                <div className="flex flex-col gap-0.5">
                  {dayEvents.slice(0, 3).map((event) => {
                    const styles = EVENT_TYPE_STYLES[event.type];
                    return (
                      <div
                        key={event.id}
                        className={cn(
                          "flex items-center gap-1 rounded px-1 py-0.5 text-[9px]",
                          styles.bg,
                          styles.text,
                        )}
                      >
                        <span
                          className={cn(
                            "h-1 w-1 shrink-0 rounded-full",
                            styles.dot,
                          )}
                        />
                        <span className="truncate">{event.title}</span>
                      </div>
                    );
                  })}
                  {dayEvents.length > 3 && (
                    <span className="px-1 text-[9px] text-ink-quaternary">
                      +{dayEvents.length - 3} more
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// --- Event card (Day view) -----------------------------------------------

function EventCard({ event }: { event: CalendarEvent }) {
  const styles = EVENT_TYPE_STYLES[event.type];
  const start = new Date(event.start);
  const end = new Date(event.end);

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg border p-3",
        styles.bg,
        styles.border,
      )}
    >
      <div
        className={cn(
          "mt-1 h-1.5 w-1.5 shrink-0 rounded-full",
          styles.dot,
        )}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p
            className={cn(
              "truncate text-[13px] font-medium",
              styles.text,
            )}
          >
            {event.title}
          </p>
          <span
            className={cn(
              "shrink-0 font-mono text-[9px] uppercase tracking-widest opacity-70",
              styles.text,
            )}
          >
            {EVENT_TYPE_LABEL[event.type]}
          </span>
        </div>
        <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] tabular text-ink-tertiary">
          <Clock className="h-3 w-3" strokeWidth={1.5} />
          {formatTime(start)} – {formatTime(end)}
        </p>
        {event.location && (
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-tertiary">
            <MapPin className="h-3 w-3" strokeWidth={1.5} />
            {event.location}
          </p>
        )}
      </div>
    </div>
  );
}

// --- Week event pill -----------------------------------------------------

function WeekEventPill({ event }: { event: CalendarEvent }) {
  const styles = EVENT_TYPE_STYLES[event.type];
  const start = new Date(event.start);

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 rounded border px-1.5 py-1",
        styles.bg,
        styles.border,
      )}
      title={`${event.title} · ${formatTime(start)}`}
    >
      <span
        className={cn("h-1 w-1 shrink-0 rounded-full", styles.dot)}
      />
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "truncate text-[10px] font-medium leading-tight",
            styles.text,
          )}
        >
          {event.title}
        </p>
        <p className="font-mono text-[9px] tabular leading-tight text-ink-tertiary">
          {formatTime(start)}
        </p>
      </div>
    </div>
  );
}

// --- Add event modal ----------------------------------------------------

interface AddEventData {
  title: string;
  type: EventType;
  startTime: string;
  endTime: string;
  location: string | null;
  note: string | null;
}

function AddEventModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (data: AddEventData) => Promise<boolean>;
}) {
  const now = new Date();
  const defaultStart = new Date(now.getTime() + 60 * 60 * 1000);
  const defaultEnd = new Date(now.getTime() + 2 * 60 * 60 * 1000);

  const [title, setTitle] = useState("");
  const [type, setType] = useState<EventType>("personal");
  const [startTime, setStartTime] = useState(toDateTimeLocal(defaultStart));
  const [endTime, setEndTime] = useState(toDateTimeLocal(defaultEnd));
  const [location, setLocation] = useState("");
  const [note, setNote] = useState("");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      setError("Title is required.");
      return;
    }

    if (!startTime || !endTime) {
      setError("Start and end times are required.");
      return;
    }

    const startMs = new Date(startTime).getTime();
    const endMs = new Date(endTime).getTime();

    if (endMs <= startMs) {
      setError("End time must be after start time.");
      return;
    }

    setProcessing(true);
    setError(null);

    const success = await onSubmit({
      title: title.trim(),
      type,
      startTime: new Date(startTime).toISOString(),
      endTime: new Date(endTime).toISOString(),
      location: location.trim() || null,
      note: note.trim() || null,
    });

    setProcessing(false);

    if (success) {
      onClose();
    } else {
      setError("Failed to create event. Try again.");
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
              Add Event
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
          <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto px-5 py-5">
            {/* Title */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="event-title"
                className="font-mono text-[10px] uppercase tracking-widest text-ink-tertiary"
              >
                Title <span className="text-status-danger">*</span>
              </label>
              <input
                id="event-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What's the event?"
                autoFocus
                disabled={processing}
                className="rounded-lg border border-line-subtle bg-surface-panel/60 px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-quaternary focus:border-emerald-500/40 focus:outline-none focus:bg-surface-panel/80 disabled:opacity-60"
                style={{ boxShadow: "none" }}
              />
            </div>

            {/* Type */}
            <div className="flex flex-col gap-1.5">
              <label className="font-mono text-[10px] uppercase tracking-widest text-ink-tertiary">
                Type
              </label>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {(Object.keys(EVENT_TYPE_LABEL) as EventType[]).map((t) => {
                  const styles = EVENT_TYPE_STYLES[t];
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setType(t)}
                      disabled={processing}
                      className={cn(
                        "rounded-md border px-2 py-1.5 text-[10px] font-medium uppercase tracking-widest transition-all disabled:opacity-60",
                        type === t
                          ? cn(styles.bg, styles.text, styles.border)
                          : "border-line-subtle text-ink-tertiary hover:border-line-strong hover:text-ink-secondary",
                      )}
                    >
                      {EVENT_TYPE_LABEL[t]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Start time */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="event-start"
                className="font-mono text-[10px] uppercase tracking-widest text-ink-tertiary"
              >
                Start <span className="text-status-danger">*</span>
              </label>
              <input
                id="event-start"
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                disabled={processing}
                className="rounded-lg border border-line-subtle bg-surface-panel/60 px-3 py-2 text-[13px] text-ink-primary focus:border-emerald-500/40 focus:outline-none focus:bg-surface-panel/80 disabled:opacity-60 [color-scheme:dark]"
                style={{ boxShadow: "none" }}
              />
            </div>

            {/* End time */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="event-end"
                className="font-mono text-[10px] uppercase tracking-widest text-ink-tertiary"
              >
                End <span className="text-status-danger">*</span>
              </label>
              <input
                id="event-end"
                type="datetime-local"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                disabled={processing}
                className="rounded-lg border border-line-subtle bg-surface-panel/60 px-3 py-2 text-[13px] text-ink-primary focus:border-emerald-500/40 focus:outline-none focus:bg-surface-panel/80 disabled:opacity-60 [color-scheme:dark]"
                style={{ boxShadow: "none" }}
              />
            </div>

            {/* Location */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="event-location"
                className="font-mono text-[10px] uppercase tracking-widest text-ink-tertiary"
              >
                Location <span className="text-ink-quaternary">(optional)</span>
              </label>
              <div className="flex items-center gap-2 rounded-lg border border-line-subtle bg-surface-panel/60 px-3 py-2 focus-within:border-emerald-500/40 focus-within:bg-surface-panel/80">
                <MapPin className="h-3.5 w-3.5 text-ink-tertiary" strokeWidth={1.5} />
                <input
                  id="event-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Where?"
                  disabled={processing}
                  className="flex-1 bg-transparent text-[13px] text-ink-primary placeholder:text-ink-quaternary focus:outline-none disabled:opacity-60"
                  style={{ boxShadow: "none" }}
                />
              </div>
            </div>

            {/* Note */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="event-note"
                className="font-mono text-[10px] uppercase tracking-widest text-ink-tertiary"
              >
                Note <span className="text-ink-quaternary">(optional)</span>
              </label>
              <textarea
                id="event-note"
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
                  Create event
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
