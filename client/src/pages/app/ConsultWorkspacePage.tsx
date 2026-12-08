import React, { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileEdit,
  FileText,
  Link2,
  Mic,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { APP_NAME } from "@shared/const";
import { apiFetch, ApiError } from "@/lib/api";
import { useLipiAuth } from "@/contexts/AuthContext";
import {
  AllergyAlert,
  ClinicalButton,
  ErrorState,
  EvidenceChip,
  LoadingSkeleton,
  NotHeardBadge,
  SafetyBanner,
  StatusPill,
} from "@/components/lipi/Primitives";
import { DrawLine, pulseNotHeardElements, scrollToEvidence } from "@/motion/primitives";

export function ConsultWorkspacePage() {
  const { id } = useParams();
  const { data: auth } = useLipiAuth();
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"note" | "rx" | "instructions" | "share">("note");
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [signing, setSigning] = useState(false);
  const [justSigned, setJustSigned] = useState(false);
  const [amendOpen, setAmendOpen] = useState(false);
  const [amendReason, setAmendReason] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const [formularyQ, setFormularyQ] = useState("");
  const [formularyHits, setFormularyHits] = useState<any[]>([]);

  const transcriptRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<HTMLDivElement>(null);

  const load = async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await apiFetch<any>(`/consults/${id}`);
      setDetail(res);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Failed to load consult workspace.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) load();
  }, [id]);

  useEffect(() => {
    if (!formularyQ.trim()) {
      setFormularyHits([]);
      return;
    }
    apiFetch<{ formulary?: any[] }>(`/formulary?q=${encodeURIComponent(formularyQ)}`)
      .then((res) => setFormularyHits((res.formulary || []).slice(0, 6)))
      .catch(() => {});
  }, [formularyQ]);

  const jumpToEvidence = (segmentIds?: string[]) => {
    const segId = segmentIds?.[0];
    if (!segId) return;
    setActiveSegmentId(segId);
    scrollToEvidence(transcriptRef.current, segId);
  };

  const saveNote = async (sections: any[]) => {
    setSaving(true);
    try {
      await apiFetch(`/consults/${id}/note`, { method: "PUT", json: { sections } });
      await load();
      setNotice("Draft note saved.");
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Failed to save note.");
    } finally {
      setSaving(false);
    }
  };

  const savePrescription = async (items: any[], advice: string) => {
    setSaving(true);
    try {
      await apiFetch(`/consults/${id}/prescription`, { method: "PUT", json: { items, advice } });
      await load();
      setNotice("Draft prescription updated.");
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Failed to save prescription.");
    } finally {
      setSaving(false);
    }
  };

  const saveExercisePlan = async (items: any[], advice: string) => {
    setSaving(true);
    try {
      await apiFetch(`/consults/${id}/exercise-plan`, { method: "PUT", json: { items, advice } });
      await load();
      setNotice("Draft exercise plan updated.");
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Failed to save exercise plan.");
    } finally {
      setSaving(false);
    }
  };

  const saveInstructions = async (language: string, blocks: any) => {
    setSaving(true);
    try {
      await apiFetch(`/consults/${id}/instructions`, { method: "PUT", json: { language, blocks } });
      await load();
      setNotice("Patient instructions updated.");
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Failed to save instructions.");
    } finally {
      setSaving(false);
    }
  };

  const handleSign = async () => {
    if (detail?.readiness && !detail.readiness.canSign) {
      pulseNotHeardElements(docRef.current);
      setErr(detail.readiness.blockers.join(" · "));
      return;
    }
    setSigning(true);
    setErr("");
    try {
      await apiFetch(`/consults/${id}/sign`, { method: "POST" });
      setJustSigned(true);
      setNotice("Clinical record signed and locked.");
      await load();
    } catch (e) {
      pulseNotHeardElements(docRef.current);
      setErr(e instanceof ApiError ? e.message : "Could not sign consult.");
    } finally {
      setSigning(false);
    }
  };

  const handleAmend = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(`/consults/${id}/amend`, { method: "POST", json: { reason: amendReason } });
      setAmendOpen(false);
      setAmendReason("");
      setNotice("Amendment draft created. Review and re-sign when ready.");
      await load();
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "Could not create amendment.");
    }
  };

  const handleShare = async (channel: "link" | "whatsapp" | "sms") => {
    try {
      const res = await apiFetch<{ url: string }>(`/consults/${id}/share`, {
        method: "POST",
        json: { channel },
      });
      setShareUrl(`${window.location.origin}${res.url}`);
      setNotice(
        channel === "link"
          ? "Phone-verified patient link created."
          : `Simulated ${channel.toUpperCase()} message logged in clinic outbox.`
      );
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "Share failed.");
    }
  };

  const exportAbdm = async () => {
    try {
      const res = await apiFetch<any>(`/consults/${id}/abdm-share`, { method: "POST" });
      const blob = new Blob([JSON.stringify(res.bundle, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `lipi-abdm-bundle-${id}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice("ABDM FHIR R4 bundle downloaded (simulated).");
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "ABDM export failed.");
    }
  };

  if (loading) return <LoadingSkeleton rows={6} />;
  if (err && !detail) return <ErrorState message={err} onRetry={load} />;
  if (!detail) return null;

  const { consult, patient, clinician, segments, note, prescription, exercisePlan, instructions, readiness } = detail;
  const isSigned = consult.status === "signed" || consult.status === "amended";
  const canPrescribe = Boolean(clinician?.canPrescribe);
  const isTreatingClinician = auth?.clinician?.id === consult.clinicianId;
  const sections: any[] = note?.sections || [];
  const rxItems: any[] = prescription?.items || [];
  const exItems: any[] = exercisePlan?.items || [];

  const confirmNoteItem = (secIdx: number, itemIdx: number) => {
    const next = structuredClone(sections);
    next[secIdx].items[itemIdx].status = "confirmed";
    saveNote(next);
  };

  const removeNoteItem = (secIdx: number, itemIdx: number) => {
    const next = structuredClone(sections);
    next[secIdx].items.splice(itemIdx, 1);
    saveNote(next);
  };

  const confirmRxItem = (idx: number) => {
    const next = structuredClone(rxItems);
    next[idx].status = "confirmed";
    if (!next[idx].dose) next[idx].dose = "1 tablet";
    if (!next[idx].frequency) next[idx].frequency = "BD";
    if (!next[idx].duration) next[idx].duration = "5 days";
    savePrescription(next, prescription?.advice || "");
  };

  const acknowledgeAllergy = (idx: number, reason: string) => {
    const next = structuredClone(rxItems);
    next[idx].allergyConflict = { ...next[idx].allergyConflict, acknowledgedReason: reason };
    savePrescription(next, prescription?.advice || "");
  };

  const removeRxItem = (idx: number) => {
    const next = structuredClone(rxItems);
    next.splice(idx, 1);
    savePrescription(next, prescription?.advice || "");
  };

  const addMedicineFromFormulary = (med: any) => {
    const firstFs = med.formsStrengths?.[0] || { form: "Tablet", strength: "" };
    const next = [
      ...rxItems,
      {
        id: `rx_${Date.now()}`,
        genericName: med.genericName,
        brandName: med.brandAliases?.[0] || "",
        strength: firstFs.strength,
        form: firstFs.form,
        route: "Oral",
        dosePattern: "1-0-1",
        timing: "After food",
        duration: "5 days",
        quantity: "10 units",
        drugClass: med.drugClass || "",
        state: "typed",
        evidenceSegmentIds: [],
      },
    ];
    setFormularyQ("");
    setFormularyHits([]);
    savePrescription(next, prescription?.advice || "");
  };

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/app" className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-2 hover:text-ink">
            <ArrowLeft className="h-4 w-4" />
            Queue
          </Link>
          <span className="text-line">/</span>
          <Link to={`/app/patients/${patient.id}`} className="text-[15px] font-bold text-ink hover:text-primary">
            {patient.name}
          </Link>
          <span className="font-mono text-[12px] text-ink-2">{patient.patientCode}</span>
          <StatusPill status={consult.status} size="md" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isSigned && (
            <>
              <Link
                to={`/app/consults/${id}/record`}
                className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] border border-line bg-surface px-3.5 text-[13px] font-medium text-ink hover:bg-surface-2"
              >
                <Mic className="h-4 w-4 text-primary" />
                Recorder
              </Link>
              <ClinicalButton
                variant="secondary"
                onClick={async () => {
                  await apiFetch(`/consults/${id}/structure`, { method: "POST" });
                  await load();
                  setNotice("Re-structured draft from transcript.");
                }}
              >
                <Sparkles className="h-4 w-4" />
                Re-structure
              </ClinicalButton>
              <ClinicalButton
                onClick={handleSign}
                disabled={signing || !isTreatingClinician}
                disabledReason={!isTreatingClinician ? "Only the treating clinician can sign this consult." : undefined}
              >
                <ShieldCheck className="h-4 w-4" />
                {signing ? "Signing..." : "Review & Sign"}
              </ClinicalButton>
            </>
          )}

          {isSigned && isTreatingClinician && (
            <ClinicalButton variant="secondary" onClick={() => setAmendOpen(true)}>
              <FileEdit className="h-4 w-4" />
              Create amendment
            </ClinicalButton>
          )}
        </div>
      </div>

      <SafetyBanner />

      {err && (
        <div role="alert" className="rounded-[var(--radius-md)] border border-alert bg-[var(--alert-tint)] p-3 text-[13px] text-alert">
          {err}
        </div>
      )}
      {notice && (
        <div className="rounded-[var(--radius-md)] border border-signed bg-[var(--signed-tint)] p-3 text-[13px] text-signed">
          {notice}
        </div>
      )}

      {/* Sign Readiness Blocker Strip */}
      {!isSigned && readiness && !readiness.canSign && (
        <div className="rounded-[var(--radius-md)] border border-confirm bg-[var(--confirm-tint)] p-3 text-[13px] text-ink">
          <strong className="text-confirm">Resolve before signing:</strong> {readiness.blockers.join(" · ")}
        </div>
      )}

      {/* Split Workspace: Transcript (Left) + Clinical Notebook Document (Right) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Transcript Panel */}
        <div className="lg:col-span-5 space-y-3">
          <div className="rounded-[var(--radius-md)] border border-line bg-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">Transcript evidence ({segments.length})</h2>
              <span className="text-[12px] text-ink-2">Click any Evidence chip to highlight</span>
            </div>
            <div ref={transcriptRef} className="max-h-[620px] space-y-2.5 overflow-y-auto pr-1">
              {segments.length === 0 ? (
                <p className="py-8 text-center text-[13px] text-ink-2">
                  No spoken transcript yet. Open Recorder or type directly into the note.
                </p>
              ) : (
                segments.map((seg: any) => {
                  const highlighted = activeSegmentId === seg.id;
                  return (
                    <div
                      key={seg.id}
                      data-segment-id={seg.id}
                      className={`rounded-[var(--radius-sm)] border p-3 text-[14px] transition-colors ${
                        highlighted ? "border-primary bg-[var(--evidence)]" : "border-line bg-paper"
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between text-[12px] text-ink-2">
                        <span className={`font-semibold capitalize ${seg.speaker === "clinician" ? "text-primary" : "text-ink"}`}>
                          {seg.speaker}
                        </span>
                        <span className="font-mono uppercase">{seg.language}</span>
                      </div>
                      <p className="leading-6 text-ink">{seg.text}</p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right: Clinical Notebook Document */}
        <div ref={docRef} className="lg:col-span-7 space-y-4">
          {/* Document Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-line pb-2">
            {[
              { id: "note", label: "Clinical Note" },
              { id: "rx", label: canPrescribe ? `Prescription (${rxItems.length})` : `Exercise Plan (${exItems.length})` },
              { id: "instructions", label: "Patient Instructions" },
              { id: "share", label: "Print & Share" },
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

          <div className="lipi-doc-page relative rounded-[var(--radius-lg)] border border-line bg-surface p-6 space-y-5">
            {/* Draft Watermark Banner OR Signed Header */}
            {!isSigned ? (
              <div className="flex items-center justify-between rounded-[var(--radius-sm)] border border-draft bg-[var(--draft-tint)] px-3 py-2 text-[12px] font-semibold text-draft">
                <span>DRAFT, NOT VALID — Clinician review and signature required</span>
                <span>v{note?.version || 1}</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-signed bg-[var(--signed-tint)] px-3 py-2 text-[12px] text-signed">
                <span className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-4 w-4" />
                  Signed &amp; immutable · {clinician?.displayName} ({clinician?.registrationNo}) · v{note?.version || 1}
                </span>
                {justSigned && <DrawLine trigger={true} className="h-6 w-28 text-signed" />}
              </div>
            )}

            {/* TAB 1: CLINICAL NOTE (SOAP) */}
            {tab === "note" && (
              <div className="space-y-5">
                {sections.length === 0 ? (
                  <p className="text-[14px] text-ink-2">No structured sections yet. Click Re-structure or add items.</p>
                ) : (
                  sections.map((sec, secIdx) => (
                    <div key={sec.id || secIdx} className="space-y-2.5 border-b border-line pb-4 last:border-b-0">
                      <h3 className="text-[14px] font-bold uppercase tracking-wide text-ink-2">{sec.title}</h3>
                      {sec.items.length === 0 ? (
                        <p className="text-[13px] italic text-ink-2">No items recorded.</p>
                      ) : (
                        sec.items.map((item: any, itemIdx: number) => (
                          <div key={item.id || itemIdx} className="rounded-[var(--radius-sm)] border border-line bg-paper p-3">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <p className="flex-1 text-[14px] leading-6 text-ink">{item.text}</p>
                              <div className="flex items-center gap-1.5">
                                <StatusPill status={item.status} />
                                <EvidenceChip
                                  count={item.evidenceSegmentIds?.length || 0}
                                  active={item.evidenceSegmentIds?.includes(activeSegmentId)}
                                  onClick={() => jumpToEvidence(item.evidenceSegmentIds)}
                                />
                              </div>
                            </div>
                            {item.status === "not_heard" && !isSigned && (
                              <NotHeardBadge
                                reason={item.notHeardReason}
                                onConfirm={() => confirmNoteItem(secIdx, itemIdx)}
                                onRemove={() => removeNoteItem(secIdx, itemIdx)}
                              />
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB 2: PRESCRIPTION OR EXERCISE PLAN */}
            {tab === "rx" &&
              (canPrescribe ? (
                <div className="space-y-4">
                  {!isSigned && (
                    <div className="relative">
                      <input
                        value={formularyQ}
                        onChange={(e) => setFormularyQ(e.target.value)}
                        placeholder="Add medicine from clinic formulary (e.g. Amoxicillin, Paracetamol)..."
                        className="h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
                      />
                      {formularyHits.length > 0 && (
                        <div className="absolute inset-x-0 top-11 z-20 rounded-[var(--radius-md)] border border-line bg-surface shadow-[var(--shadow-2)]">
                          {formularyHits.map((med) => (
                            <button
                              key={med.id}
                              type="button"
                              onClick={() => addMedicineFromFormulary(med)}
                              className="flex w-full items-center justify-between border-b border-line px-3 py-2 text-left text-[13px] last:border-b-0 hover:bg-surface-2"
                            >
                              <span>
                                <strong>{med.genericName}</strong> {med.strength} ({med.brandName})
                              </span>
                              <span className="text-ink-2">{med.commonFrequency} · {med.commonDuration}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {rxItems.length === 0 ? (
                    <p className="py-4 text-[14px] text-ink-2">No medicines added yet.</p>
                  ) : (
                    rxItems.map((item, idx) => (
                      <div key={item.id || idx} className="rounded-[var(--radius-sm)] border border-line bg-paper p-3.5 space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-[15px] font-semibold text-ink">
                              {idx + 1}. {item.genericName} {item.strength} {item.brandName ? `(${item.brandName})` : ""}
                            </p>
                            <p className="text-[13px] text-ink-2">
                              {item.dosePattern || item.dose || "Dose missing"} · {item.timing || "Timing"} ·{" "}
                              {item.duration || "Duration missing"} {item.quantity ? `· ${item.quantity}` : ""}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <StatusPill status={item.state || item.status || "heard"} />
                            <EvidenceChip
                              count={item.evidenceSegmentIds?.length || 0}
                              onClick={() => jumpToEvidence(item.evidenceSegmentIds)}
                            />
                            {!isSigned && (
                              <button
                                type="button"
                                onClick={() => removeRxItem(idx)}
                                aria-label="Remove medicine"
                                className="flex h-7 w-7 items-center justify-center rounded text-ink-2 hover:bg-surface-2 hover:text-alert"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {item.status === "not_heard" && !isSigned && (
                          <NotHeardBadge
                            reason={item.notHeardReason || "Confirm dose, frequency, and duration"}
                            onConfirm={() => confirmRxItem(idx)}
                            onRemove={() => removeRxItem(idx)}
                          />
                        )}

                        {item.allergyConflict && (
                          <AllergyAlert
                            genericName={item.genericName}
                            allergySubstance={item.allergyConflict.allergySubstance}
                            reaction={item.allergyConflict.reaction}
                            severity={item.allergyConflict.severity}
                            acknowledgedReason={item.allergyConflict.acknowledgedReason}
                            onAcknowledge={!isSigned ? (reason) => acknowledgeAllergy(idx, reason) : undefined}
                            onRemoveMedicine={!isSigned ? () => removeRxItem(idx) : undefined}
                          />
                        )}
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-[var(--radius-sm)] border border-line bg-surface-2 p-3 text-[13px] text-ink-2">
                    Prescription creation is restricted to licensed prescribers. Use the Home Exercise Plan below.
                  </div>
                  {exItems.map((ex, idx) => (
                    <div key={ex.id || idx} className="rounded-[var(--radius-sm)] border border-line bg-paper p-3">
                      <p className="font-semibold text-ink">{ex.name}</p>
                      <p className="text-[13px] text-ink-2">{ex.reps} · {ex.sets} · {ex.frequency}</p>
                      {ex.precaution && <p className="mt-1 text-[12px] text-alert">Precaution: {ex.precaution}</p>}
                    </div>
                  ))}
                  {!isSigned && (
                    <ClinicalButton
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        saveExercisePlan(
                          [
                            ...exItems,
                            {
                              id: `ex_${Date.now()}`,
                              name: "Gentle range-of-motion stretch",
                              reps: "10 reps",
                              sets: "2 sets",
                              frequency: "Twice daily",
                              precaution: "Stop if sharp pain increases",
                              status: "typed",
                              evidenceSegmentIds: [],
                            },
                          ],
                          exercisePlan?.advice || ""
                        )
                      }
                    >
                      <Plus className="h-4 w-4" />
                      Add exercise
                    </ClinicalButton>
                  )}
                </div>
              ))}

            {/* TAB 3: PATIENT INSTRUCTIONS */}
            {tab === "instructions" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-ink-2">Handout language</span>
                  <div className="flex gap-1.5">
                    {["en", "kn", "hi", "ta", "te"].map((code) => (
                      <button
                        key={code}
                        type="button"
                        disabled={isSigned}
                        onClick={() =>
                          saveInstructions(code, { ...(instructions?.blocks || {}), language: code })
                        }
                        className={`h-8 rounded-[var(--radius-sm)] border px-2.5 text-[12px] font-medium uppercase ${
                          (instructions?.language || "en") === code
                            ? "border-primary bg-primary text-on-primary"
                            : "border-line bg-paper text-ink"
                        } disabled:opacity-50`}
                      >
                        {code}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[12px] font-semibold uppercase text-ink-2">Care advice</p>
                  <ul className="list-disc pl-5 space-y-1.5 text-[15px] leading-7 text-ink">
                    {(instructions?.blocks?.advice || []).map((line: any, i: number) => (
                      <li key={i}>
                        <span>{typeof line === "string" ? line : line.text}</span>
                        {typeof line === "object" && line.englishRef && (
                          <span className="block text-[12px] text-ink-2">{line.englishRef}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

                {(instructions?.blocks?.warningSigns || []).length > 0 && (
                  <div className="rounded-[var(--radius-sm)] border border-alert bg-[var(--alert-tint)] p-3 text-[13px] text-alert">
                    <p className="font-semibold">Warning signs</p>
                    <ul className="mt-1 list-disc pl-5 space-y-1">
                      {instructions.blocks.warningSigns.map((w: any, i: number) => (
                        <li key={i}>{typeof w === "string" ? w : w.text}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: PRINT & SHARE */}
            {tab === "share" && (
              <div className="space-y-4">
                {!isSigned && (
                  <div className="rounded-[var(--radius-sm)] border border-draft bg-[var(--draft-tint)] p-3 text-[13px] text-draft">
                    This consult is still a draft. Final sharing, phone links, and ABDM export are unlocked only after the treating clinician signs.
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <a
                    href={`/api/v1/consults/${id}/document/${canPrescribe ? "prescription" : "exercise_plan"}/pdf?format=A4`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-line bg-paper px-4 text-[14px] font-medium text-ink hover:bg-surface-2"
                  >
                    <Download className="h-4 w-4 text-primary" />
                    {isSigned ? "Download A4 PDF" : "Preview Draft A4 PDF"}
                  </a>
                  <a
                    href={`/api/v1/consults/${id}/document/instructions/pdf?format=A5`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-line bg-paper px-4 text-[14px] font-medium text-ink hover:bg-surface-2"
                  >
                    <FileText className="h-4 w-4 text-primary" />
                    {isSigned ? "Download A5 Handout PDF" : "Preview Draft A5 Handout"}
                  </a>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <ClinicalButton
                    disabled={!isSigned}
                    disabledReason="Sign the consult before sharing with the patient."
                    onClick={() => handleShare("link")}
                  >
                    <Link2 className="h-4 w-4" />
                    Create patient phone link
                  </ClinicalButton>
                  <ClinicalButton
                    variant="secondary"
                    disabled={!isSigned}
                    disabledReason="Sign the consult before sending."
                    onClick={() => handleShare("whatsapp")}
                  >
                    <Send className="h-4 w-4" />
                    Send WhatsApp (simulated)
                  </ClinicalButton>
                  <ClinicalButton
                    variant="secondary"
                    disabled={!isSigned}
                    disabledReason="Sign the consult before ABDM export."
                    onClick={exportAbdm}
                  >
                    Export ABDM FHIR JSON
                  </ClinicalButton>
                </div>

                {shareUrl && (
                  <div className="rounded-[var(--radius-sm)] border border-primary bg-[var(--primary-tint)] p-3 text-[13px]">
                    Patient copy link (last 4 digits: <strong>{patient.phoneLast4}</strong>):{" "}
                    <a href={shareUrl} target="_blank" rel="noreferrer" className="font-mono font-semibold text-primary underline">
                      {shareUrl}
                    </a>
                  </div>
                )}
              </div>
            )}

            <div className="border-t border-line pt-3 text-[12px] text-ink-2">
              Prepared with {APP_NAME} and reviewed and signed by {clinician?.displayName || "Treating Clinician"}
              {saving ? " · Saving..." : ""}
            </div>
          </div>
        </div>
      </div>

      {/* Amendment Modal */}
      {amendOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <form onSubmit={handleAmend} className="w-full max-w-md rounded-[var(--radius-lg)] border border-line bg-surface p-6 space-y-4">
            <h2 className="text-[20px] font-bold text-ink">Create clinical amendment</h2>
            <p className="text-[13px] text-ink-2">
              The signed version remains immutable in the audit log. Enter the clinical reason for creating a new amended version.
            </p>
            <textarea
              required
              minLength={4}
              rows={3}
              value={amendReason}
              onChange={(e) => setAmendReason(e.target.value)}
              placeholder="e.g. Updated duration from 3 days to 5 days after reviewing lab report."
              className="w-full rounded-[var(--radius-sm)] border border-line bg-paper p-3 text-[14px]"
            />
            <div className="flex justify-end gap-2">
              <ClinicalButton type="button" variant="secondary" onClick={() => setAmendOpen(false)}>Cancel</ClinicalButton>
              <ClinicalButton type="submit">Create amended draft</ClinicalButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
