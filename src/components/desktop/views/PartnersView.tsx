"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  Loader2,
  Plus,
  Search,
  Users,
  Star,
  Trash2,
  X,
  Mail,
  Phone,
  Building2,
  MapPin,
} from "lucide-react";
import {
  archivePartner,
  createPartner,
  deletePartner,
  getPartners,
  togglePartnerFavorite,
  updatePartner,
  type Partner,
  type PartnerCategory,
} from "@/lib/supabase/partners";
import { cn } from "@/lib/utils";
import { PartnerDetails } from "@/components/desktop/views/PartnerDetails";

type FilterMode = "all" | "personal" | "professional" | "favorites";

export function PartnersView() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null);
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);

  const fetchPartners = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      setPartners(await getPartners());
    } catch (err) {
      console.error("[NEGM OS] getPartners:", err);
      setError("Unable to load partners. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPartners();
  }, [fetchPartners]);

  const filteredPartners = useMemo(() => {
    const q = query.trim().toLowerCase();

    return partners.filter((partner) => {
      if (filter === "personal" && partner.category !== "personal" && partner.category !== "both") return false;
      if (filter === "professional" && partner.category !== "professional" && partner.category !== "both") return false;
      if (filter === "favorites" && !partner.is_favorite) return false;

      return !q || [
        partner.display_name,
        partner.company ?? "",
        partner.job_title ?? "",
        partner.email ?? "",
        partner.phone ?? "",
        partner.relationship_type ?? "",
        ...(partner.tags ?? []),
      ].join(" ").toLowerCase().includes(q);
    });
  }, [partners, query, filter]);

  const handleSave = async (input: {
    display_name: string;
    category: PartnerCategory;
    relationship_type: string;
    company: string;
    job_title: string;
    email: string;
    phone: string;
    whatsapp: string;
    location: string;
    notes: string;
    tags: string[];
  }) => {
    try {
      if (editingPartner) {
        await updatePartner(editingPartner.id, input);
      } else {
        await createPartner(input);
      }

      setEditorOpen(false);
      setEditingPartner(null);
      await fetchPartners();
      if (selectedPartner && editingPartner?.id === selectedPartner.id) {
        setSelectedPartner((current) => current ? { ...current, ...input } : current);
      }
    } catch (err) {
      console.error("[NEGM OS] savePartner:", err);
      throw err;
    }
  };

  const handleFavorite = async (partner: Partner) => {
    const next = !partner.is_favorite;

    setPartners((current) =>
      current.map((item) =>
        item.id === partner.id ? { ...item, is_favorite: next } : item,
      ),
    );

    try {
      await togglePartnerFavorite(partner.id, next);
    } catch (err) {
      console.error("[NEGM OS] favoritePartner:", err);
      await fetchPartners();
      setError("Could not update favorite status.");
    }
  };

  const handleDelete = async (partner: Partner) => {
    if (!window.confirm(`Delete "${partner.display_name}" and their related records?`)) return;

    try {
      await deletePartner(partner.id);
      setPartners((current) => current.filter((item) => item.id !== partner.id));
    } catch (err) {
      console.error("[NEGM OS] deletePartner:", err);
      setError("Could not delete this partner.");
    }
  };

  const openNew = () => {
    setEditingPartner(null);
    setEditorOpen(true);
  };

  const openEdit = (partner: Partner) => {
    setEditingPartner(partner);
    setEditorOpen(true);
  };

  const counts = {
    all: partners.length,
    personal: partners.filter((p) => p.category === "personal" || p.category === "both").length,
    professional: partners.filter((p) => p.category === "professional" || p.category === "both").length,
    favorites: partners.filter((p) => p.is_favorite).length,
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
              Partners
            </h1>
            <p className="mt-2 text-[13px] text-ink-tertiary">
              Manage your relationships, connections and professional network.
            </p>
          </div>

          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-[12px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
          >
            <Plus className="h-3.5 w-3.5" />
            Add partner
          </button>
        </div>

        <p className="mt-1 flex items-center gap-2 text-[11px] text-ink-tertiary">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Synced with Supabase · {partners.length} partners
        </p>
      </motion.section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([
          ["All partners", counts.all, "all"],
          ["Personal", counts.personal, "personal"],
          ["Professional", counts.professional, "professional"],
          ["Favorites", counts.favorites, "favorites"],
        ] as const).map(([label, count, mode]) => (
          <button
            key={mode}
            onClick={() => setFilter(mode)}
            className={cn(
              "rounded-xl border p-4 text-left transition-colors",
              filter === mode
                ? "border-emerald-500/30 bg-emerald-500/10"
                : "border-line-subtle bg-surface-panel/40 hover:bg-surface-panel",
            )}
          >
            <p className="text-[11px] text-ink-tertiary">{label}</p>
            <p className="mt-2 text-2xl font-light tabular-nums text-ink-primary">{count}</p>
          </button>
        ))}
      </section>

      <section className="flex items-center gap-3 rounded-xl border border-line-subtle bg-surface-panel/40 p-3">
        <Search className="h-3.5 w-3.5 text-ink-tertiary" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, company, email or tags..."
          className="w-full bg-transparent text-[12px] text-ink-primary outline-none placeholder:text-ink-quaternary"
        />
      </section>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-status-danger/20 bg-status-danger/5 px-4 py-3 text-[12px] text-status-danger">
          <AlertCircle className="h-4 w-4" />
          {error}
          <button onClick={() => void fetchPartners()} className="ml-auto underline">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center gap-3 py-20 text-ink-tertiary">
          <Loader2 className="h-5 w-5 animate-spin" />
          <p className="text-[12px]">Loading your partners...</p>
        </div>
      ) : filteredPartners.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line-subtle py-16 text-center">
          <Users className="h-8 w-8 text-ink-quaternary" />
          <p className="text-[13px] text-ink-secondary">
            {query ? "No matching partners found." : "No partners here yet."}
          </p>
          {!query && (
            <button onClick={openNew} className="text-[12px] text-emerald-300 hover:text-emerald-200">
              Add your first partner
            </button>
          )}
        </div>
      ) : (
        <motion.div layout className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {filteredPartners.map((partner) => (
              <motion.article
                layout
                key={partner.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="group flex min-h-[190px] flex-col rounded-xl border border-line-subtle bg-surface-panel/50 p-4 transition-colors hover:bg-surface-panel"
              >
                <div className="flex items-start justify-between gap-3">
                  <button onClick={() => setSelectedPartner(partner)} className="min-w-0 flex-1 text-left">
                    <h3 className="truncate text-[14px] font-medium text-ink-primary">
                      {partner.display_name}
                    </h3>
                    <p className="mt-1 text-[10px] capitalize text-ink-tertiary">
                      {partner.relationship_type || partner.category}
                    </p>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => void handleFavorite(partner)}
                      title={partner.is_favorite ? "Remove favorite" : "Add favorite"}
                      className={cn(
                        "rounded-md p-1.5 transition-colors hover:bg-surface-hover",
                        partner.is_favorite ? "text-amber-300" : "text-ink-quaternary",
                      )}
                    >
                      <Star className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => void handleDelete(partner)}
                      title="Delete partner"
                      className="rounded-md p-1.5 text-ink-quaternary transition-colors hover:bg-red-500/10 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-2">
                  {partner.company && (
                    <p className="flex items-center gap-2 text-[11px] text-ink-secondary">
                      <Building2 className="h-3 w-3 text-ink-quaternary" />
                      {partner.job_title ? `${partner.job_title} · ` : ""}{partner.company}
                    </p>
                  )}
                  {partner.email && (
                    <p className="flex items-center gap-2 truncate text-[11px] text-ink-secondary">
                      <Mail className="h-3 w-3 text-ink-quaternary" />
                      {partner.email}
                    </p>
                  )}
                  {partner.phone && (
                    <p className="flex items-center gap-2 text-[11px] text-ink-secondary">
                      <Phone className="h-3 w-3 text-ink-quaternary" />
                      {partner.phone}
                    </p>
                  )}
                  {partner.location && (
                    <p className="flex items-center gap-2 text-[11px] text-ink-secondary">
                      <MapPin className="h-3 w-3 text-ink-quaternary" />
                      {partner.location}
                    </p>
                  )}
                </div>

                {partner.notes && (
                  <p className="mt-3 line-clamp-2 text-[11px] leading-relaxed text-ink-tertiary">
                    {partner.notes}
                  </p>
                )}

                <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
                  {(partner.tags ?? []).map((tag) => (
                    <span key={tag} className="rounded-full border border-line-subtle bg-surface-base/60 px-2 py-0.5 text-[9px] text-ink-tertiary">
                      {tag}
                    </span>
                  ))}
                  <span className="ml-auto font-mono text-[9px] text-ink-quaternary">
                    {new Date(partner.created_at).toLocaleDateString()}
                  </span>
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      <AnimatePresence>
        {selectedPartner && (
          <PartnerDetails
            partner={selectedPartner}
            onClose={() => setSelectedPartner(null)}
            onEdit={() => {
              setEditingPartner(selectedPartner);
              setEditorOpen(true);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editorOpen && (
          <PartnerEditor
            key={editingPartner?.id ?? "new"}
            partner={editingPartner}
            onClose={() => {
              setEditorOpen(false);
              setEditingPartner(null);
            }}
            onSave={handleSave}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function PartnerEditor({
  partner,
  onClose,
  onSave,
}: {
  partner: Partner | null;
  onClose: () => void;
  onSave: (input: {
    display_name: string;
    category: PartnerCategory;
    relationship_type: string;
    company: string;
    job_title: string;
    email: string;
    phone: string;
    whatsapp: string;
    location: string;
    notes: string;
    tags: string[];
  }) => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(partner?.display_name ?? "");
  const [category, setCategory] = useState<PartnerCategory>(partner?.category ?? "personal");
  const [relationship, setRelationship] = useState(partner?.relationship_type ?? "");
  const [company, setCompany] = useState(partner?.company ?? "");
  const [jobTitle, setJobTitle] = useState(partner?.job_title ?? "");
  const [email, setEmail] = useState(partner?.email ?? "");
  const [phone, setPhone] = useState(partner?.phone ?? "");
  const [whatsapp, setWhatsapp] = useState(partner?.whatsapp ?? "");
  const [location, setLocation] = useState(partner?.location ?? "");
  const [notes, setNotes] = useState(partner?.notes ?? "");
  const [tags, setTags] = useState((partner?.tags ?? []).join(", "));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!displayName.trim()) {
      setError("Name is required.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await onSave({
        display_name: displayName.trim(),
        category,
        relationship_type: relationship,
        company,
        job_title: jobTitle,
        email,
        phone,
        whatsapp,
        location,
        notes,
        tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean),
      });
    } catch {
      setError("Could not save this partner. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const fieldClass = "w-full rounded-lg border border-line-subtle bg-surface-base/60 px-3 py-2.5 text-[12px] text-ink-primary outline-none placeholder:text-ink-quaternary focus:border-emerald-500/40";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
    >
      <button aria-label="Close editor" onClick={() => !saving && onClose()} className="absolute inset-0 bg-surface-void/75 backdrop-blur-sm" />

      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.98 }}
        className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-line-default bg-surface-panel shadow-elev-4"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line-subtle bg-surface-panel px-5 py-4">
          <h2 className="text-[14px] font-medium text-ink-primary">
            {partner ? "Edit partner" : "New partner"}
          </h2>
          <button onClick={onClose} disabled={saving} className="rounded-md p-1.5 text-ink-tertiary hover:bg-surface-hover">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-[10px] uppercase tracking-widest text-ink-tertiary">Full name *</label>
              <input autoFocus value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Partner name" className={fieldClass} />
            </div>

            <div>
              <label className="mb-1.5 block text-[10px] uppercase tracking-widest text-ink-tertiary">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as PartnerCategory)} className={fieldClass}>
                <option value="personal">Personal</option>
                <option value="professional">Professional</option>
                <option value="both">Both</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-[10px] uppercase tracking-widest text-ink-tertiary">Relationship</label>
              <input value={relationship} onChange={(e) => setRelationship(e.target.value)} placeholder="Friend, client, mentor..." className={fieldClass} />
            </div>

            <div>
              <label className="mb-1.5 block text-[10px] uppercase tracking-widest text-ink-tertiary">Company</label>
              <input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company or organization" className={fieldClass} />
            </div>

            <div>
              <label className="mb-1.5 block text-[10px] uppercase tracking-widest text-ink-tertiary">Job title</label>
              <input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="Position or role" className={fieldClass} />
            </div>

            <div>
              <label className="mb-1.5 block text-[10px] uppercase tracking-widest text-ink-tertiary">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" className={fieldClass} />
            </div>

            <div>
              <label className="mb-1.5 block text-[10px] uppercase tracking-widest text-ink-tertiary">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+20..." className={fieldClass} />
            </div>

            <div>
              <label className="mb-1.5 block text-[10px] uppercase tracking-widest text-ink-tertiary">WhatsApp</label>
              <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="+20..." className={fieldClass} />
            </div>

            <div>
              <label className="mb-1.5 block text-[10px] uppercase tracking-widest text-ink-tertiary">Location</label>
              <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City or country" className={fieldClass} />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-[10px] uppercase tracking-widest text-ink-tertiary">Tags</label>
              <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Work, friend, investor (comma separated)" className={fieldClass} />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-[10px] uppercase tracking-widest text-ink-tertiary">Notes</label>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Important details about this relationship..." rows={4} className={fieldClass} />
            </div>

            {error && <p className="text-[11px] text-status-danger sm:col-span-2">{error}</p>}
          </div>

          <div className="flex justify-end gap-2 border-t border-line-subtle px-5 py-3">
            <button type="button" onClick={onClose} disabled={saving} className="rounded-md px-3 py-2 text-[12px] text-ink-secondary hover:bg-surface-hover">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-[12px] font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50">
              {saving && <Loader2 className="h-3 w-3 animate-spin" />}
              {saving ? "Saving..." : "Save partner"}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
