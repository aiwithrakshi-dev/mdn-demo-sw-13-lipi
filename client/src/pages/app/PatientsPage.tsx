import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Plus, Search, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useLipiAuth } from "@/contexts/AuthContext";
import {
  ClinicalButton,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
} from "@/components/lipi/Primitives";

export function PatientsPage() {
  const { data: auth } = useLipiAuth();
  const [patients, setPatients] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", age: "", sex: "F", preferredLanguage: "kn", allergy: "" });

  const load = async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await apiFetch<{ patients: any[] }>(`/patients?q=${encodeURIComponent(q)}`);
      setPatients(res.patients);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Failed to load patients.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [auth?.org?.id, q]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/patients", {
      method: "POST",
      json: {
        name: form.name,
        phone: form.phone,
        age: form.age,
        sex: form.sex,
        preferredLanguage: form.preferredLanguage,
        allergies: form.allergy.trim()
          ? [{ substance: form.allergy.trim(), reaction: "Patient reported", severity: "moderate" }]
          : [],
      },
    });
    setAddOpen(false);
    setForm({ name: "", phone: "", age: "", sex: "F", preferredLanguage: "kn", allergy: "" });
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Patients"
        subtitle="Encrypted clinic directory (AES-256-GCM at rest)"
        actions={
          <ClinicalButton onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            Add patient
          </ClinicalButton>
        }
      />

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-2" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by patient name, code, or phone..."
          className="h-10 w-full rounded-[var(--radius-sm)] border border-line bg-surface pl-9 pr-3 text-[14px] text-ink"
        />
      </div>

      {err && <ErrorState message={err} onRetry={load} />}
      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : patients.length === 0 ? (
        <EmptyState
          title="No patients found"
          description="Try a different search term or register a new patient."
          action={<ClinicalButton onClick={() => setAddOpen(true)}>Add patient</ClinicalButton>}
        />
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-line bg-surface">
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-line bg-paper text-[12px] font-semibold text-ink-2">
              <tr>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Age / Sex</th>
                <th className="px-4 py-3">Language</th>
                <th className="px-4 py-3">Allergies</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {patients.map((p) => (
                <tr key={p.id} className="hover:bg-paper">
                  <td className="px-4 py-3">
                    <Link to={`/app/patients/${p.id}`} className="font-semibold text-ink hover:text-primary hover:underline">
                      {p.name}
                    </Link>
                    <p className="font-mono text-[12px] text-ink-2">{p.patientCode}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-[13px] text-ink-2">{p.phone}</td>
                  <td className="px-4 py-3 text-ink-2">{p.age}y · {p.sex}</td>
                  <td className="px-4 py-3 uppercase text-[12px] font-medium text-ink-2">{p.preferredLanguage}</td>
                  <td className="px-4 py-3">
                    {p.allergies?.length > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--alert-tint)] px-2 py-0.5 text-[12px] font-medium text-alert">
                        <AlertTriangle className="h-3 w-3" />
                        {p.allergies.map((a: any) => a.substance).join(", ")}
                      </span>
                    ) : (
                      <span className="text-[12px] text-ink-2">None recorded</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/app/patients/${p.id}`}
                      className="inline-flex h-8 items-center rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-[13px] font-medium text-ink hover:bg-surface-2"
                    >
                      Open chart
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-line bg-surface p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[20px] font-bold text-ink">Register patient</h2>
              <button type="button" onClick={() => setAddOpen(false)}><X className="h-5 w-5 text-ink-2" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <input required placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
              <input required placeholder="Phone (10 digits)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Age" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} className="h-10 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
                <select value={form.sex} onChange={(e) => setForm({ ...form, sex: e.target.value })} className="h-10 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]">
                  <option value="F">Female</option><option value="M">Male</option><option value="O">Other</option>
                </select>
              </div>
              <select value={form.preferredLanguage} onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })} className="h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]">
                <option value="kn">Kannada</option><option value="hi">Hindi</option><option value="ta">Tamil</option><option value="te">Telugu</option><option value="en">English</option>
              </select>
              <input placeholder="Known allergies (optional)" value={form.allergy} onChange={(e) => setForm({ ...form, allergy: e.target.value })} className="h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
              <div className="flex justify-end gap-2 pt-2">
                <ClinicalButton type="button" variant="secondary" onClick={() => setAddOpen(false)}>Cancel</ClinicalButton>
                <ClinicalButton type="submit">Save patient</ClinicalButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
