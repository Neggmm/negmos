"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock3,
  ListTodo,
  Loader2,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  getTasks,
  getCalendarEvents,
  getActivityLog,
} from "@/lib/supabase/queries";
import type {
  Task,
  CalendarEvent,
  ActivityItem,
} from "@/lib/mock-data";
import { cn } from "@/lib/utils";

type LoadStatus = "loading" | "ready" | "error";

const PRIORITIES = [
  { key: "urgent", label: "Urgent", color: "bg-red-400" },
  { key: "high", label: "High", color: "bg-orange-400" },
  { key: "medium", label: "Medium", color: "bg-blue-400" },
  { key: "low", label: "Low", color: "bg-zinc-400" },
] as const;

function startOfDay(date: Date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  accent = "emerald",
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: typeof Activity;
  accent?: "emerald" | "amber" | "red" | "blue";
}) {
  const accents = {
    emerald: "text-emerald-300 bg-emerald-500/10 border-emerald-500/20",
    amber: "text-amber-300 bg-amber-500/10 border-amber-500/20",
    red: "text-red-300 bg-red-500/10 border-red-500/20",
    blue: "text-blue-300 bg-blue-500/10 border-blue-500/20",
  };

  return (
    <div className="rounded-xl border border-line-subtle bg-surface-panel/40 p-4">
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-ink-tertiary">{label}</p>
        <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg border", accents[accent])}>
          <Icon className="h-4 w-4" strokeWidth={1.5} />
        </span>
      </div>
      <p className="mt-4 text-3xl font-light tabular-nums text-ink-primary">{value}</p>
      <p className="mt-1 text-[11px] text-ink-tertiary">{detail}</p>
    </div>
  );
}

export function PerformanceView() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchData = useCallback(async () => {
    setStatus("loading");

    try {
      const [taskData, eventData, activityData] = await Promise.all([
        getTasks(),
        getCalendarEvents(),
        getActivityLog(100),
      ]);

      setTasks(taskData);
      setEvents(eventData);
      setActivity(activityData);
      setLastUpdated(new Date());
      setStatus("ready");
    } catch (error) {
      console.error("[NEGM OS] Performance data error:", error);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const metrics = useMemo(() => {
    const now = new Date();
    const today = startOfDay(now);
    const tomorrow = new Date(today.getTime() + 86400000);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 6);

    const completed = tasks.filter((task) => task.completed);
    const pending = tasks.filter((task) => !task.completed);

    const overdue = pending.filter((task) => {
      if (!task.dueDate) return false;
      const dueDate = new Date(task.dueDate);
      return !Number.isNaN(dueDate.getTime()) && dueDate < now;
    });

    const completionRate = tasks.length
      ? Math.round((completed.length / tasks.length) * 100)
      : 0;

    const todayEvents = events.filter((event) => {
      const start = new Date(event.start);
      return (
        !Number.isNaN(start.getTime()) &&
        start >= today &&
        start < tomorrow
      );
    });

    const scheduledMinutes = todayEvents.reduce((total, event) => {
      const start = new Date(event.start).getTime();
      const end = new Date(event.end).getTime();

      if (!Number.isFinite(start) || !Number.isFinite(end)) return total;

      const duration = (end - start) / 60000;
      return total + Math.max(0, Math.round(duration));
    }, 0);

    const weeklyActivity = activity.filter((item) => {
      const timestamp = new Date(item.timestamp).getTime();
      return (
        Number.isFinite(timestamp) &&
        timestamp >= weekAgo.getTime() &&
        timestamp <= now.getTime()
      );
    });

    const priorities = PRIORITIES.map((priority) => ({
      ...priority,
      count: pending.filter((task) => task.priority === priority.key).length,
    }));

    return {
      completed: completed.length,
      pending: pending.length,
      overdue: overdue.length,
      completionRate,
      todayEvents: todayEvents.length,
      scheduledMinutes,
      weeklyActivity: weeklyActivity.length,
      priorities,
    };
  }, [tasks, events, activity]);

  if (status === "loading") {
    return (
      <div className="flex min-h-full items-center justify-center">
        <div className="flex items-center gap-3 text-ink-tertiary">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-sm">Analyzing your performance...</span>
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="mx-auto max-w-5xl p-8">
        <p className="text-sm text-red-300">
          Could not load performance data. Please refresh and try again.
        </p>
        <button onClick={() => void fetchData()} className="mt-4 text-sm text-emerald-300">
          Retry
        </button>
      </div>
    );
  }

  const scheduledHours = Math.floor(metrics.scheduledMinutes / 60);
  const scheduledRemainder = metrics.scheduledMinutes % 60;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-7 p-6 sm:p-10">
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-wrap items-end justify-between gap-4"
      >
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-ink-quaternary">
            Insights & Analytics
          </p>
          <h1 className="mt-2 text-3xl font-light tracking-tight text-ink-primary sm:text-4xl">
            Performance
          </h1>
          <p className="mt-2 text-[13px] text-ink-tertiary">
            Your productivity, workload and execution overview.
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-widest text-ink-quaternary">
            Data source
          </p>
          <p className="mt-1 text-xs text-emerald-300">Live · Supabase</p>
          {lastUpdated && (
            <p className="mt-1 text-[10px] text-ink-quaternary">
              Updated {lastUpdated.toLocaleTimeString()}
            </p>
          )}
        </div>
      </motion.section>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard
          label="Completion rate"
          value={`${metrics.completionRate}%`}
          detail={`${metrics.completed} completed tasks`}
          icon={Target}
        />
        <MetricCard
          label="Pending tasks"
          value={metrics.pending}
          detail="Tasks still to be completed"
          icon={ListTodo}
          accent="blue"
        />
        <MetricCard
          label="Overdue tasks"
          value={metrics.overdue}
          detail="Require your attention"
          icon={AlertTriangle}
          accent={metrics.overdue ? "red" : "emerald"}
        />
        <MetricCard
          label="Weekly activity"
          value={metrics.weeklyActivity}
          detail="Recorded events · Last 7 days"
          icon={Activity}
          accent="amber"
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line-subtle bg-surface-panel/40 p-5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-300" />
            <h2 className="text-sm font-medium text-ink-primary">Task execution</h2>
          </div>

          <div className="mt-6 flex items-center justify-between">
            <div>
              <p className="text-4xl font-light tabular-nums text-ink-primary">
                {metrics.completionRate}%
              </p>
              <p className="mt-1 text-xs text-ink-tertiary">Overall completion</p>
            </div>
            <div className="text-right text-xs text-ink-tertiary">
              <p>{metrics.completed} completed</p>
              <p className="mt-1">{metrics.pending} remaining</p>
            </div>
          </div>

          <div className="mt-5 h-2 overflow-hidden rounded-full bg-surface-elevated">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all"
              style={{ width: `${metrics.completionRate}%` }}
            />
          </div>
          <p className="mt-3 text-[11px] text-ink-quaternary">
            Based on all tasks currently stored in your account.
          </p>
        </div>

        <div className="rounded-xl border border-line-subtle bg-surface-panel/40 p-5">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-300" />
            <h2 className="text-sm font-medium text-ink-primary">Workload priorities</h2>
          </div>

          <div className="mt-5 flex flex-col gap-4">
            {metrics.priorities.map((priority) => {
              const total = Math.max(metrics.pending, 1);
              const percentage = (priority.count / total) * 100;

              return (
                <div key={priority.key}>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="text-ink-secondary">{priority.label}</span>
                    <span className="font-mono tabular-nums text-ink-tertiary">
                      {priority.count}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-elevated">
                    <div
                      className={cn("h-full rounded-full transition-all", priority.color)}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-line-subtle bg-surface-panel/40 p-5">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-blue-300" />
            <h2 className="text-sm font-medium text-ink-primary">Today's schedule</h2>
          </div>
          <p className="mt-5 text-3xl font-light tabular-nums text-ink-primary">
            {metrics.todayEvents}
          </p>
          <p className="mt-1 text-xs text-ink-tertiary">Scheduled events today</p>
        </div>

        <div className="rounded-xl border border-line-subtle bg-surface-panel/40 p-5">
          <div className="flex items-center gap-2">
            <Clock3 className="h-4 w-4 text-amber-300" />
            <h2 className="text-sm font-medium text-ink-primary">Scheduled time today</h2>
          </div>
          <p className="mt-5 text-3xl font-light tabular-nums text-ink-primary">
            {scheduledHours}h {scheduledRemainder}m
          </p>
          <p className="mt-1 text-xs text-ink-tertiary">
            Calculated from your calendar events
          </p>
        </div>
      </section>

      <div className="flex items-center justify-between border-t border-line-subtle pt-4">
        <p className="text-[10px] text-ink-quaternary">
          Metrics reflect the data currently available in NEGM OS.
        </p>
        <button
          onClick={() => void fetchData()}
          className="text-xs text-emerald-300 transition-colors hover:text-emerald-200"
        >
          Refresh data
        </button>
      </div>
    </div>
  );
}
