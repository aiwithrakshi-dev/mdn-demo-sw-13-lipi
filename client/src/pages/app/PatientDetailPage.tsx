import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, Camera, Link2, Mic, Plus } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useLipiAuth } from "@/contexts/AuthContext";
import {
  ClinicalButton,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  StatusPill,
} from "@/components/lipi/Primitives";
import { DentalChart } from "@/components/lipi/DentalChart";
import { BodyMap } from "@/components/lipi/BodyMap";

export function PatientDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: auth } = useLipiAuth();
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"visits" | "chart" | "photos">("visits");
  const [newAllergy, setNewAllergy] = useState("");
  const [consentUrl, setConsentUrl] = useState("");
  const [bodySites, setBodySites] = useState<string[]>([]);

  const load = async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await apiFetch<any>(`/patients/${id}`);
      setDetail(res);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Failed to load patient chart.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) load();
  }, [id]);

  const startConsult = async () => {
    const res = await apiFetch<{ id: string }>("/consults", {
      method: "POST",
      json: { patientId: id, recordingConsentGiven: true, language: detail.patient.preferredLanguage },
    });
    navigate(`/app/consults/${res.id}/record`);
  };

  const addAllergy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAllergy.trim()) return;
    const next = [
      ...(detail.patient.allergies || []),
      { substance: newAllergy.trim(), reaction: "Clinician recorded", severity: "moderate" },
    ];
    await apiFetch(`/patients/${id}`, { method: "PATCH", json: { allergies: next } });
    setNewAllergy("");
    await load();
  };

  const saveDentalChart = async (teeth: Record<string, { status: string; note: string }>) => {
    await apiFetch(`/patients/${id}/dental-chart`, { method: "PUT", json: { teeth } });
    setDetail((prev: any) => ({ ...prev, dentalChart: teeth }));
  };

  const createConsentLink = async () => {
    const res = await apiFetch<{ url: string }>(`/patients/${id}/consents`, {
      method: "POST",
      json: { type: "recording", language: detail.patient.preferredLanguage },
    });
    setConsentUrl(`${window.location.origin}${res.url}`);
  };

  const uploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = String(reader.result || "").split(",")[1];
      if (!base64) return;
      await apiFetch(`/patients/${id}/photos`, {
        method: "POST",
        json: { bodySite: bodySites[0] || "General", caption: file.name, base64, mimeType: file.type },
      });
      await load();
    };
    reader.readAsDataURL(file);
  };

  if (loading) return <LoadingSkeleton rows={6} />;
  if (err || !detail) return <ErrorState message={err || "Patient not found."} onRetry={load} />;

  const { patient, consults, dentalChart, photos } = detail;

  return (
    <div className="space-y-6">
      <PageHeader
        title={patient.name}
        subtitle={`${patient.patientCode} · ${patient.age}y · ${patient.sex} · ${patient.phone} · Language: ${patient.preferredLanguage.toUpperCase()}`}
        actions={
          <>
            <ClinicalButton variant="secondary" onClick={createConsentLink}>
              <Link2 className="h-4 w-4" />
              Consent link
            </ClinicalButton>
            <ClinicalButton onClick={startConsult}>
              <Mic className="h-4 w-4" />
              Start consult
            </ClinicalButton>
          </>
        }
      />

      {consentUrl && (
        <div className="rounded-[var(--radius-md)] border border-primary bg-[var(--primary-tint)] p-3 text-[13px] text-ink">
          Patient recording consent link:{" "}
          <a href={consentUrl} target="_blank" rel="noreferrer" className="font-mono font-semibold text-primary underline">
            {consentUrl}
          </a>
        </div>
      )}

      {/* Allergies Card */}
      <div className="rounded-[var(--radius-md)] border border-line bg-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-alert" />
            <h2 className="text-[15px] font-semibold text-ink">Recorded drug allergies</h2>
          </div>
          <form onSubmit={addAllergy} className="flex gap-2">
            <input
              value={newAllergy}
              onChange={(e) => setNewAllergy(e.target.value)}
              placeholder="Add allergy (e.g. Penicillin)"
              className="h-8 rounded-[var(--radius-sm)] border border-line bg-paper px-2.5 text-[13px]"
            />
            <ClinicalButton type="submit" size="sm" variant="secondary">
              <Plus className="h-3.5 w-3.5" />
              Add
            </ClinicalButton>
          </form>
        </div>
        {patient.allergies?.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {patient.allergies.map((a: any, i: number) => (
              <span
                key={i}
                className="rounded-[var(--radius-sm)] border border-alert bg-[var(--alert-tint)] px-2.5 py-1 text-[13px] font-medium text-alert"
              >
                {a.substance} ({a.severity}) — {a.reaction}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-[13px] text-ink-2">No known drug allergies recorded.</p>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-line pb-2">
        {[
          { id: "visits", label: `Consults (${consults.length})` },
          { id: "chart", label: auth?.org?.specialty === "dental" ? "Dental chart (FDI)" : "Body site map" },
          { id: "photos", label: `Clinical photos (${photos.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`h-9 rounded-[var(--radius-sm)] px-3.5 text-[13px] font-medium ${
              tab === t.id ? "bg-primary text-on-primary" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "visits" && (
        <div className="divide-y divide-line rounded-[var(--radius-md)] border border-line bg-surface">
          {consults.length === 0 ? (
            <p className="p-6 text-center text-[14px] text-ink-2">No consults recorded yet.</p>
          ) : (
            consults.map((c: any) => (
              <div key={c.id} className="flex items-center justify-between p-4 hover:bg-paper">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-semibold text-ink">
                      {new Date(c.checkedInAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                    <StatusPill status={c.status} />
                  </div>
                  <p className="text-[13px] text-ink-2">
                    Language: {c.language.toUpperCase()} · {c.signedAt ? `Signed ${new Date(c.signedAt).toLocaleDateString("en-IN")}` : "Draft"}
                  </p>
                </div>
                <Link
                  to={`/app/consults/${c.id}`}
                  className="inline-flex h-9 items-center rounded-[var(--radius-md)] border border-line bg-surface px-3 text-[13px] font-medium text-ink hover:bg-surface-2"
                >
                  Open note
                </Link>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "chart" &&
        (auth?.org?.specialty === "dental" ? (
          <DentalChart teeth={dentalChart || {}} onChange={saveDentalChart} />
        ) : (
          <BodyMap
            selectedSites={bodySites}
            onToggle={(site) =>
              setBodySites((prev) => (prev.includes(site) ? prev.filter((s) => s !== site) : [...prev, site]))
            }
          />
        ))}

      {tab === "photos" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-[14px] text-ink-2">Encrypted clinical photos (before/after comparison)</p>
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-md)] bg-primary px-3.5 text-[13px] font-medium text-on-primary">
              <Camera className="h-4 w-4" />
              Upload photo
              <input type="file" accept="image/*" onChange={uploadPhoto} className="hidden" />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {photos.map((ph: any) => (
              <div key={ph.id} className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface">
                <img
                  src={`/api/v1/photos/${ph.id}/file`}
                  alt={ph.caption || ph.bodySite}
                  className="h-48 w-full object-cover"
                />
                <div className="p-3">
                  <p className="text-[14px] font-semibold text-ink">{ph.bodySite}</p>
                  <p className="text-[12px] text-ink-2">{ph.caption}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
