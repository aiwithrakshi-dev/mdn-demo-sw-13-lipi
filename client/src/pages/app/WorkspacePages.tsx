import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Plus, Search, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import {
  ClinicalButton,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  StatusPill,
} from "@/components/lipi/Primitives";

export function FollowUpsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const res = await apiFetch<{ followUps: any[] }>("/follow-ups").catch(() => ({ followUps: [] }));
    setItems(res.followUps);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id: string, status: string) => {
    await apiFetch(`/follow-ups/${id}`, { method: "PATCH", json: { status } });
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Follow-ups" subtitle="Scheduled patient reviews and simulated reminder tracking" />
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : items.length === 0 ? (
        <EmptyState title="No follow-ups scheduled" description="Follow-ups extracted from signed consults appear here." />
      ) : (
        <div className="divide-y divide-line rounded-[var(--radius-md)] border border-line bg-surface">
          {items.map((f) => (
            <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <Link to={`/app/patients/${f.patientId}`} className="font-semibold text-ink hover:text-primary">
                    {f.patientName}
                  </Link>
                  <StatusPill status={f.status} />
                </div>
                <p className="text-[13px] text-ink-2">
                  Due: <strong>{f.dueOn}</strong> · {f.reason}
                </p>
              </div>
              <div className="flex gap-2">
                {f.status !== "completed" && (
                  <ClinicalButton size="sm" variant="secondary" onClick={() => updateStatus(f.id, "completed")}>
                    <CheckCircle2 className="h-4 w-4 text-signed" />
                    Mark completed
                  </ClinicalButton>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function TemplatesPage() {
  const [items, setItems] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [sectionsText, setSectionsText] = useState("Chief Complaint, History, Examination, Assessment, Plan");

  const load = async () => {
    const res = await apiFetch<{ templates: any[] }>("/templates").catch(() => ({ templates: [] }));
    setItems(res.templates);
  };

  useEffect(() => {
    load();
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await apiFetch("/templates", {
      method: "POST",
      json: {
        name,
        sections: sectionsText.split(",").map((s) => ({ title: s.trim(), prompt: "" })).filter((s) => s.title),
      },
    });
    setName("");
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Note Templates" subtitle="Specialty SOAP structures for your clinic" />

      <form onSubmit={create} className="rounded-[var(--radius-md)] border border-line bg-surface p-4 space-y-3">
        <p className="text-[14px] font-semibold text-ink">Create custom template</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Template name (e.g. Post-Op Dental Review)"
            className="h-10 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
          />
          <input
            value={sectionsText}
            onChange={(e) => setSectionsText(e.target.value)}
            placeholder="Comma-separated section titles"
            className="h-10 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
          />
        </div>
        <ClinicalButton type="submit" size="sm">
          <Plus className="h-4 w-4" />
          Add template
        </ClinicalButton>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((t) => (
          <div key={t.id} className="rounded-[var(--radius-md)] border border-line bg-surface p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-ink">{t.name}</h3>
              <span className="rounded-[var(--radius-sm)] bg-surface-2 px-2 py-0.5 text-[12px] capitalize text-ink-2">
                {t.specialty.replace("_", " ")}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(t.sections || []).map((sec: any, idx: number) => (
                <span key={idx} className="rounded-[var(--radius-sm)] border border-line bg-paper px-2 py-0.5 text-[12px] text-ink-2">
                  {sec.title}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function VocabularyPage() {
  const [items, setItems] = useState<any[]>([]);
  const [spokenForm, setSpokenForm] = useState("");
  const [canonicalTerm, setCanonicalTerm] = useState("");
  const [language, setLanguage] = useState("kn");

  const load = async () => {
    const res = await apiFetch<{ entries?: any[] }>("/lexicon").catch(() => ({ entries: [] as any[] }));
    setItems(res.entries || []);
  };

  useEffect(() => {
    load();
  }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/lexicon", { method: "POST", json: { spokenForm, canonicalTerm, language } });
    setSpokenForm("");
    setCanonicalTerm("");
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Clinic Vocabulary" subtitle="Map local spoken phrases in Kannada, Hindi, Tamil, or Telugu to canonical clinical terms" />

      <form onSubmit={add} className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-4 sm:flex-row">
        <select value={language} onChange={(e) => setLanguage(e.target.value)} className="h-10 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[13px]">
          <option value="kn">Kannada</option><option value="hi">Hindi</option><option value="ta">Tamil</option><option value="te">Telugu</option><option value="en">English</option>
        </select>
        <input required value={spokenForm} onChange={(e) => setSpokenForm(e.target.value)} placeholder="Spoken phrase (e.g. ಹಲ್ಲು ನೋವು)" className="h-10 flex-1 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
        <input required value={canonicalTerm} onChange={(e) => setCanonicalTerm(e.target.value)} placeholder="Canonical term (e.g. toothache)" className="h-10 flex-1 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
        <ClinicalButton type="submit">Add mapping</ClinicalButton>
      </form>

      <div className="divide-y divide-line rounded-[var(--radius-md)] border border-line bg-surface">
        {items.map((v) => (
          <div key={v.id} className="flex items-center justify-between px-4 py-3 text-[14px]">
            <div>
              <span className="font-semibold text-ink">{v.spokenForm}</span>
              <span className="mx-2 text-ink-2">→</span>
              <span className="text-primary font-medium">{v.canonicalTerm}</span>
              <span className="ml-2 text-[12px] uppercase text-ink-2">({v.language})</span>
            </div>
            <button
              type="button"
              onClick={async () => {
                await apiFetch(`/lexicon/${v.id}`, { method: "DELETE" });
                await load();
              }}
              aria-label="Delete vocabulary item"
              className="text-ink-2 hover:text-alert"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FormularyPage() {
  const [items, setItems] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ formulary?: any[] }>(`/formulary?q=${encodeURIComponent(q)}`)
      .then((res) => setItems(res.formulary || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [q]);

  return (
    <div className="space-y-6">
      <PageHeader title="Sample Indian Formulary" subtitle="150+ common generic & brand medicines for fast prescription lookup (no CDS or auto-dosing)" />
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-2" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search generic or brand name..."
          className="h-10 w-full rounded-[var(--radius-sm)] border border-line bg-surface pl-9 pr-3 text-[14px]"
        />
      </div>
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-line bg-surface">
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-line bg-paper text-[12px] font-semibold text-ink-2">
              <tr>
                <th className="px-4 py-3">Generic</th>
                <th className="px-4 py-3">Brand aliases</th>
                <th className="px-4 py-3">Forms &amp; strengths</th>
                <th className="px-4 py-3">Drug class</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.slice(0, 60).map((m) => (
                <tr key={m.id} className="hover:bg-paper">
                  <td className="px-4 py-3 font-semibold text-ink">{m.genericName}</td>
                  <td className="px-4 py-3 text-ink-2">{(m.brandAliases || []).join(", ")}</td>
                  <td className="px-4 py-3 text-ink-2">
                    {(m.formsStrengths || []).map((fs: any) => `${fs.form} ${fs.strength}`).join(" · ")}
                  </td>
                  <td className="px-4 py-3 text-ink-2">{m.drugClass}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
