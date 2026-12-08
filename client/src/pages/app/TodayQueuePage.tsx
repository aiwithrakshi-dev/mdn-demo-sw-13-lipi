import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, Mic, Plus, Search, UserPlus, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useLipiAuth } from "@/contexts/AuthContext";
import {
  ClinicalButton,
  EmptyState,
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  StatusPill,
} from "@/components/lipi/Primitives";

export function TodayQueuePage() {
  const { data: auth } = useLipiAuth();
  const navigate = useNavigate();

  const [consults, setConsults] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [checkInOpen, setCheckInOpen] = useState(false);

  // Check-in modal state
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [newPat, setNewPat] = useState({
    name: "",
    phone: "",
    age: "",
    sex: "F",
    preferredLanguage: "kn",
    allergyText: "",
  });
  const [consentGiven, setConsentGiven] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setErr("");
    try {
      const [cRes, pRes] = await Promise.all([
        apiFetch<{ consults: any[] }>("/consults"),
        apiFetch<{ patients: any[] }>("/patients"),
      ]);
      setConsults(cRes.consults);
      setPatients(pRes.patients);
      if (pRes.patients[0] && !selectedPatientId) setSelectedPatientId(pRes.patients[0].id);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Failed to load today's queue.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [auth?.org?.id]);

  const filtered = consults.filter((c) => {
    if (filter !== "all") {
      if (filter === "drafts" && !["drafting", "needs_review"].includes(c.status)) return false;
      if (filter !== "drafts" && c.status !== filter) return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        c.patientName?.toLowerCase().includes(q) ||
        c.patientCode?.toLowerCase().includes(q) ||
        c.clinicianName?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleCheckIn = async (e: React.FormEvent, goToRecorder: boolean) => {
    e.preventDefault();
    setBusy(true);
    try {
      let patId = selectedPatientId;
      if (mode === "new") {
        const allergies = newPat.allergyText.trim()
          ? [{ substance: newPat.allergyText.trim(), reaction: "Reported at check-in", severity: "moderate" }]
          : [];
        const created = await apiFetch<{ id: string }>("/patients", {
          method: "POST",
          json: {
            name: newPat.name,
            phone: newPat.phone,
            age: newPat.age,
            sex: newPat.sex,
            preferredLanguage: newPat.preferredLanguage,
            allergies,
          },
        });
        patId = created.id;
      }
      const res = await apiFetch<{ id: string }>("/consults", {
        method: "POST",
        json: {
          patientId: patId,
          recordingConsentGiven: consentGiven,
          language: newPat.preferredLanguage || "en",
        },
      });
      setCheckInOpen(false);
      if (goToRecorder) {
        navigate(`/app/consults/${res.id}/record`);
      } else {
        await load();
      }
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "Check-in failed.");
    } finally {
      setBusy(false);
    }
  };

  const waitingCount = consults.filter((c) => c.status === "waiting").length;
  const reviewCount = consults.filter((c) => ["drafting", "needs_review"].includes(c.status)).length;
  const signedCount = consults.filter((c) => ["signed", "amended"].includes(c.status)).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Today’s OPD Queue"
        subtitle={`${auth?.org?.name || "Clinic"} · ${new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", year: "numeric" })}`}
        actions={
          <ClinicalButton onClick={() => setCheckInOpen(true)}>
            <Plus className="h-4 w-4" />
            Check in patient
          </ClinicalButton>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Total consults" value={consults.length} hint="In workspace" />
        <KpiCard label="Waiting" value={waitingCount} hint="Ready for clinician" accent="primary" />
        <KpiCard label="Needs review" value={reviewCount} hint="Unsigned drafts" accent="draft" />
        <KpiCard label="Signed" value={signedCount} hint="Finalized records" accent="signed" />
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: "All" },
            { id: "waiting", label: "Waiting" },
            { id: "in_consult", label: "In consult" },
            { id: "drafts", label: "Needs review" },
            { id: "signed", label: "Signed" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`h-9 rounded-[var(--radius-sm)] border px-3 text-[13px] font-medium ${
                filter === tab.id
                  ? "border-primary bg-primary text-on-primary"
                  : "border-line bg-surface text-ink hover:bg-surface-2"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter queue..."
            className="h-9 w-full rounded-[var(--radius-sm)] border border-line bg-surface pl-9 pr-3 text-[13px] text-ink"
          />
        </div>
      </div>

      {err && <ErrorState message={err} onRetry={load} />}
      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No consults match this filter"
          description="Check in a patient to start listening in their language and structuring their clinical note."
          action={
            <ClinicalButton onClick={() => setCheckInOpen(true)}>
              <UserPlus className="h-4 w-4" />
              Check in patient
            </ClinicalButton>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface">
          <div className="divide-y divide-line">
            {filtered.slice(0, 40).map((c) => (
              <div
                key={c.id}
                className="flex flex-col gap-3 p-4 hover:bg-paper sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/app/patients/${c.patientId}`}
                      className="text-[15px] font-semibold text-ink hover:text-primary hover:underline"
                    >
                      {c.patientName}
                    </Link>
                    <span className="font-mono text-[12px] text-ink-2">{c.patientCode}</span>
                    <StatusPill status={c.status} />
                    {c.allergies?.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--alert-tint)] px-2 py-0.5 text-[11px] font-medium text-alert">
                        <AlertTriangle className="h-3 w-3" />
                        Allergy: {c.allergies.map((a: any) => a.substance).join(", ")}
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] text-ink-2">
                    {c.clinicianName} · Language: <span className="uppercase">{c.language}</span> · Checked in{" "}
                    {new Date(c.checkedInAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {c.status !== "signed" && c.status !== "amended" && (
                    <Link
                      to={`/app/consults/${c.id}/record`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-line bg-surface px-3 text-[13px] font-medium text-ink hover:bg-surface-2"
                    >
                      <Mic className="h-3.5 w-3.5 text-primary" />
                      Record
                    </Link>
                  )}
                  <Link
                    to={`/app/consults/${c.id}`}
                    className="inline-flex h-9 items-center rounded-[var(--radius-md)] bg-primary px-3.5 text-[13px] font-medium text-on-primary hover:opacity-95"
                  >
                    {c.status === "signed" || c.status === "amended" ? "Open record" : "Review & sign"}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Check-in Modal */}
      {checkInOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="w-full max-w-lg rounded-[var(--radius-lg)] border border-line bg-surface p-6 shadow-[var(--shadow-2)]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[20px] font-bold text-ink">Check in patient</h2>
              <button type="button" onClick={() => setCheckInOpen(false)} className="text-ink-2 hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 flex gap-2">
              <button
                type="button"
                onClick={() => setMode("existing")}
                className={`h-9 flex-1 rounded-[var(--radius-sm)] border text-[13px] font-medium ${
                  mode === "existing" ? "border-primary bg-[var(--primary-tint)] text-primary" : "border-line bg-paper text-ink"
                }`}
              >
                Existing patient
              </button>
              <button
                type="button"
                onClick={() => setMode("new")}
                className={`h-9 flex-1 rounded-[var(--radius-sm)] border text-[13px] font-medium ${
                  mode === "new" ? "border-primary bg-[var(--primary-tint)] text-primary" : "border-line bg-paper text-ink"
                }`}
              >
                Register new patient
              </button>
            </div>

            <form onSubmit={(e) => handleCheckIn(e, true)} className="space-y-4">
              {mode === "existing" ? (
                <div>
                  <label className="block text-[13px] font-medium text-ink">Select patient</label>
                  <select
                    required
                    value={selectedPatientId}
                    onChange={(e) => setSelectedPatientId(e.target.value)}
                    className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
                  >
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.patientCode}) · {p.phone}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[13px] font-medium text-ink">Patient full name</label>
                    <input
                      required
                      value={newPat.name}
                      onChange={(e) => setNewPat({ ...newPat, name: e.target.value })}
                      className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-ink">Phone (10 digits)</label>
                    <input
                      required
                      value={newPat.phone}
                      onChange={(e) => setNewPat({ ...newPat, phone: e.target.value })}
                      placeholder="9845012345"
                      className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-ink">Age</label>
                    <input
                      required
                      value={newPat.age}
                      onChange={(e) => setNewPat({ ...newPat, age: e.target.value })}
                      placeholder="34"
                      className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-ink">Sex</label>
                    <select
                      value={newPat.sex}
                      onChange={(e) => setNewPat({ ...newPat, sex: e.target.value })}
                      className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
                    >
                      <option value="F">Female</option>
                      <option value="M">Male</option>
                      <option value="O">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-ink">Preferred language</label>
                    <select
                      value={newPat.preferredLanguage}
                      onChange={(e) => setNewPat({ ...newPat, preferredLanguage: e.target.value })}
                      className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
                    >
                      <option value="kn">Kannada (ಕನ್ನಡ)</option>
                      <option value="hi">Hindi (हिन्दी)</option>
                      <option value="ta">Tamil (தமிழ்)</option>
                      <option value="te">Telugu (తెలుగు)</option>
                      <option value="en">English</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[13px] font-medium text-ink">Known drug allergies (optional)</label>
                    <input
                      value={newPat.allergyText}
                      onChange={(e) => setNewPat({ ...newPat, allergyText: e.target.value })}
                      placeholder="e.g. Penicillin, Sulfa"
                      className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
                    />
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-line bg-paper p-3 text-[13px] text-ink">
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                />
                <span>Patient gave verbal consent for consultation recording</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <ClinicalButton
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={(e) => handleCheckIn(e, false)}
                >
                  Add to waiting queue
                </ClinicalButton>
                <ClinicalButton type="submit" disabled={busy}>
                  <Mic className="h-4 w-4" />
                  Start consult now
                </ClinicalButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
