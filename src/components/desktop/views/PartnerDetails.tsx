"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft, Building2, CalendarDays, Check, Clock,
  Loader2, Mail, MessageSquare, Phone, Plus,
  Trash2, Briefcase, X,
} from "lucide-react";
import {
  createPartnerInteraction,
  createPartnerFollowup,
  createPartnerProject,
  deletePartnerInteraction,
  deletePartnerProject,
  getPartnerInteractions,
  getPartnerFollowups,
  getPartnerProjects,
  updatePartnerFollowup,
  type Partner,
  type PartnerInteraction,
  type PartnerFollowup,
  type PartnerProject,
  type InteractionType,
  type FollowupPriority,
  type PartnerProjectStatus,
} from "@/lib/supabase/partners";

type Tab = "activity" | "followups" | "projects";

export function PartnerDetails({
  partner,
  onClose,
  onEdit,
}: {
  partner: Partner;
  onClose: () => void;
  onEdit: () => void;
}) {
  const [tab, setTab] = useState<Tab>("activity");
  const [interactions, setInteractions] = useState<PartnerInteraction[]>([]);
  const [followups, setFollowups] = useState<PartnerFollowup[]>([]);
  const [projects, setProjects] = useState<PartnerProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [i, f, p] = await Promise.all([
        getPartnerInteractions(partner.id),
        getPartnerFollowups(partner.id),
        getPartnerProjects(partner.id),
      ]);
      setInteractions(i);
      setFollowups(f);
      setProjects(p);
    } catch (err) {
      console.error("[NEGM OS] partner details:", err);
      setError("Unable to load relationship data. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [partner.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError("");

    try {
      if (tab === "activity") {
        await createPartnerInteraction({
          partner_id: partner.id,
          title: String(form.get("title") || "").trim(),
          interaction_type: String(form.get("type") || "message") as InteractionType,
          summary: String(form.get("summary") || ""),
          occurred_at: new Date(String(form.get("occurred_at"))).toISOString(),
        });
      } else if (tab === "followups") {
        const due = String(form.get("due_at") || "");
        await createPartnerFollowup({
          partner_id: partner.id,
          title: String(form.get("title") || "").trim(),
          description: String(form.get("description") || ""),
          due_at: new Date(`${due}T12:00:00`).toISOString(),
          priority: String(form.get("priority") || "medium") as FollowupPriority,
        });
      } else {
        const start = String(form.get("start_date") || "");
        const due = String(form.get("due_date") || "");
        await createPartnerProject({
          partner_id: partner.id,
          name: String(form.get("title") || "").trim(),
          description: String(form.get("description") || ""),
          status: String(form.get("status") || "planned") as PartnerProjectStatus,
          start_date: start || null,
          due_date: due || null,
        });
      }

      setFormOpen(false);
      await load();
    } catch (err) {
      console.error("[NEGM OS] create partner record:", err);
      setError("Could not save this item. Check the required fields and try again.");
    } finally {
      setSaving(false);
    }
  };

  const completeFollowup = async (item: PartnerFollowup) => {
    try {
      await updatePartnerFollowup(item.id, {
        status: item.status === "completed" ? "pending" : "completed",
        completed_at: item.status === "completed" ? null : new Date().toISOString(),
      });
      await load();
    } catch (err) {
      console.error(err);
      setError("Could not update follow-up.");
    }
  };

  const removeInteraction = async (id: string) => {
    if (!window.confirm("Delete this interaction?")) return;
    try {
      await deletePartnerInteraction(id);
      await load();
    } catch (err) {
      console.error(err);
      setError("Could not delete interaction.");
    }
  };

  const removeProject = async (id: string) => {
    if (!window.confirm("Delete this project?")) return;
    try {
      await deletePartnerProject(id);
      await load();
    } catch (err) {
      console.error(err);
      setError("Could not delete project.");
    }
  };

  const fieldClass =
    "w-full rounded-lg border border-line-subtle bg-surface-base/60 px-3 py-2.5 text-[12px] text-ink-primary outline-none focus:border-emerald-500/40";

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "activity", label: "Interactions", count: interactions.length },
    { id: "followups", label: "Follow-ups", count: followups.length },
    { id: "projects", label: "Projects", count: projects.length },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      className="fixed inset-0 z-[55] overflow-y-auto bg-surface-base"
    >
      <div className="mx-auto flex min-h-full max-w-5xl flex-col gap-6 p-5 sm:p-8">
        <div className="flex items-center justify-between">
          <button onClick={onClose} className="inline-flex items-center gap-2 text-[12px] text-ink-tertiary hover:text-ink-primary">
            <ArrowLeft className="h-4 w-4" /> Back to partners
          </button>
          <button onClick={onEdit} className="rounded-lg border border-line-subtle px-3 py-2 text-[11px] text-ink-secondary hover:bg-surface-hover">
            Edit profile
          </button>
        </div>

        <section className="rounded-2xl border border-line-subtle bg-surface-panel/50 p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-emerald-400">
                Partner profile · {partner.category}
              </p>
              <h1 className="mt-2 text-3xl font-light text-ink-primary">
                {partner.display_name}
              </h1>
              <p className="mt-2 text-[12px] text-ink-tertiary">
                {partner.relationship_type || "Relationship"} 
                {partner.company ? ` · ${partner.company}` : ""}
                {partner.job_title ? ` · ${partner.job_title}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] text-ink-tertiary">
              {partner.email && <a className="inline-flex items-center gap-1.5 rounded-lg border border-line-subtle px-3 py-2 hover:text-ink-primary" href={`mailto:${partner.email}`}><Mail className="h-3.5 w-3.5" /> Email</a>}
              {partner.phone && <a className="inline-flex items-center gap-1.5 rounded-lg border border-line-subtle px-3 py-2 hover:text-ink-primary" href={`tel:${partner.phone}`}><Phone className="h-3.5 w-3.5" /> Call</a>}
            </div>
          </div>

          {partner.notes && <p className="mt-5 max-w-3xl whitespace-pre-wrap text-[12px] leading-relaxed text-ink-secondary">{partner.notes}</p>}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {(partner.tags ?? []).map((tag) => (
              <span key={tag} className="rounded-full border border-line-subtle px-2.5 py-1 text-[10px] text-ink-tertiary">{tag}</span>
            ))}
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line-subtle pt-5 sm:grid-cols-4">
            <Info icon={<MessageSquare />} label="Interactions" value={interactions.length} />
            <Info icon={<Clock />} label="Open follow-ups" value={followups.filter((f) => f.status === "pending").length} />
            <Info icon={<Briefcase />} label="Projects" value={projects.length} />
            <Info icon={<Building2 />} label="Location" value={partner.location || "—"} />
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 rounded-xl border border-line-subtle bg-surface-panel/40 p-1">
            {tabs.map((item) => (
              <button key={item.id} onClick={() => { setTab(item.id); setFormOpen(false); }}
                className={`rounded-lg px-3 py-2 text-[11px] transition-colors ${tab === item.id ? "bg-emerald-500/15 text-emerald-300" : "text-ink-tertiary hover:text-ink-primary"}`}>
                {item.label} <span className="ml-1 opacity-60">{item.count}</span>
              </button>
            ))}
          </div>
          <button onClick={() => setFormOpen(!formOpen)} className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-300 hover:bg-emerald-500/20">
            {formOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {formOpen ? "Cancel" : tab === "activity" ? "Log interaction" : tab === "followups" ? "Add follow-up" : "Add project"}
          </button>
        </div>

        {error && <p className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-[11px] text-red-300">{error}</p>}

        <AnimatePresence>
          {formOpen && (
            <motion.form initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
              onSubmit={submit} className="grid gap-3 overflow-hidden rounded-xl border border-line-subtle bg-surface-panel/50 p-4 sm:grid-cols-2">
              <input name="title" required placeholder={tab === "activity" ? "Interaction title" : tab === "followups" ? "Follow-up title" : "Project name"} className={fieldClass} />
              {tab === "activity" && <>
                <select name="type" className={fieldClass}>
                  <option value="message">Message</option><option value="call">Call</option><option value="meeting">Meeting</option><option value="email">Email</option><option value="other">Other</option>
                </select>
                <input name="occurred_at" type="datetime-local" defaultValue={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)} required className={fieldClass} />
              </>}
              {tab === "followups" && <>
                <input name="due_at" type="date" required min={new Date().toISOString().slice(0, 10)} className={fieldClass} />
                <select name="priority" className={fieldClass}><option value="low">Low priority</option><option value="medium">Medium priority</option><option value="high">High priority</option><option value="urgent">Urgent</option></select>
              </>}
              {tab === "projects" && <>
                <select name="status" className={fieldClass}><option value="planned">Planned</option><option value="active">Active</option><option value="on_hold">On hold</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select>
                <input name="start_date" type="date" aria-label="Start date" className={fieldClass} />
                <input name="due_date" type="date" aria-label="Due date" className={fieldClass} />
              </>}
              <textarea name={tab === "activity" ? "summary" : "description"} rows={2} placeholder="Description or notes (optional)" className={`${fieldClass} sm:col-span-2`} />
              <div className="flex justify-end sm:col-span-2">
                <button disabled={saving} className="rounded-lg bg-emerald-500/15 px-4 py-2 text-[11px] text-emerald-300 disabled:opacity-50">
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {loading ? (
          <div className="flex justify-center py-16 text-ink-tertiary"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : (
          <section className="flex flex-col gap-2 pb-10">
            {tab === "activity" && interactions.map((item) => (
              <article key={item.id} className="flex items-start gap-3 rounded-xl border border-line-subtle bg-surface-panel/40 p-4">
                <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-300"><MessageSquare className="h-4 w-4" /></div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-medium text-ink-primary">{item.title}</p>
                  <p className="mt-1 text-[10px] capitalize text-ink-tertiary">{item.interaction_type} · {new Date(item.occurred_at).toLocaleString()}</p>
                  {item.summary && <p className="mt-2 whitespace-pre-wrap text-[11px] text-ink-secondary">{item.summary}</p>}
                </div>
                <button onClick={() => void removeInteraction(item.id)} title="Delete interaction" className="text-ink-quaternary hover:text-red-300"><Trash2 className="h-3.5 w-3.5" /></button>
              </article>
            ))}

            {tab === "followups" && followups.map((item) => (
              <article key={item.id} className="flex items-start gap-3 rounded-xl border border-line-subtle bg-surface-panel/40 p-4">
                <button onClick={() => void completeFollowup(item)} title="Toggle completion" className={`mt-0.5 rounded-full border p-1 ${item.status === "completed" ? "border-emerald-500 bg-emerald-500/15 text-emerald-300" : "border-line-default text-ink-quaternary hover:text-emerald-300"}`}><Check className="h-3.5 w-3.5" /></button>
                <div className="min-w-0 flex-1">
                  <p className={`text-[12px] font-medium ${item.status === "completed" ? "text-ink-tertiary line-through" : "text-ink-primary"}`}>{item.title}</p>
                  <p className="mt-1 text-[10px] text-ink-tertiary"><CalendarDays className="mr-1 inline h-3 w-3" />{new Date(item.due_at).toLocaleDateString()} · {item.priority} · {item.status}</p>
                  {item.description && <p className="mt-2 text-[11px] text-ink-secondary">{item.description}</p>}
                </div>
              </article>
            ))}

            {tab === "projects" && projects.map((item) => (
              <article key={item.id} className="flex items-start gap-3 rounded-xl border border-line-subtle bg-surface-panel/40 p-4">
                <div className="rounded-lg bg-sky-500/10 p-2 text-sky-300"><Briefcase className="h-4 w-4" /></div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-medium text-ink-primary">{item.name}</p>
                  <p className="mt-1 text-[10px] capitalize text-ink-tertiary">{item.status.replace("_", " ")}{item.due_date ? ` · Due ${new Date(item.due_date).toLocaleDateString()}` : ""}</p>
                  {item.description && <p className="mt-2 text-[11px] text-ink-secondary">{item.description}</p>}
                </div>
                <button onClick={() => void removeProject(item.id)} title="Delete project" className="text-ink-quaternary hover:text-red-300"><Trash2 className="h-3.5 w-3.5" /></button>
              </article>
            ))}

            {((tab === "activity" && interactions.length === 0) || (tab === "followups" && followups.length === 0) || (tab === "projects" && projects.length === 0)) && (
              <div className="rounded-xl border border-dashed border-line-subtle py-14 text-center text-[12px] text-ink-tertiary">
                Nothing here yet. Use the button above to add the first item.
              </div>
            )}
          </section>
        )}
      </div>
    </motion.div>
  );
}

function Info({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5 text-ink-tertiary">{icon}<span className="text-[10px]">{label}</span></div>
      <p className="mt-1 truncate text-[16px] font-light text-ink-primary">{value}</p>
    </div>
  );
}
