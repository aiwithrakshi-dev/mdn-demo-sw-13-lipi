import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { AlertTriangle, Download, Lock, Phone, Volume2 } from "lucide-react";
import { APP_NAME } from "@shared/const";
import { apiFetch, ApiError } from "@/lib/api";

export function PatientCopyPage() {
  const { token } = useParams();
  const [meta, setMeta] = useState<{ clinicName: string; clinicPhone: string; preferredLanguage: string } | null>(null);
  const [last4, setLast4] = useState("");
  const [doc, setDoc] = useState<any>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ clinicName: string; clinicPhone: string; preferredLanguage: string }>(`/public/p/${token}`)
      .then((res) => setMeta(res))
      .catch((e) => setErr(e instanceof ApiError ? e.message : "Link not found or expired."))
      .finally(() => setLoading(false));
  }, [token]);

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    try {
      const res = await apiFetch(`/public/p/${token}/verify`, { method: "POST", json: { last4 } });
      setDoc(res);
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "Verification failed.");
    }
  };

  const speakInstructions = () => {
    if (!doc?.instructions?.blocks || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const getText = (x: any) => (typeof x === "string" ? x : x?.text || "");
    const lines = [
      ...(doc.instructions.blocks.advice || []).map(getText),
      ...(doc.instructions.blocks.warningSigns || []).map(getText),
      doc.instructions.blocks.followUpText || "",
    ].join(". ");
    const utt = new SpeechSynthesisUtterance(lines);
    const langMap: Record<string, string> = { kn: "kn-IN", hi: "hi-IN", ta: "ta-IN", te: "te-IN", en: "en-IN" };
    utt.lang = langMap[doc.instructions.language] || "en-IN";
    window.speechSynthesis.speak(utt);
  };

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-paper text-ink-2">Loading patient copy...</div>;
  }

  if (!meta) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper p-4">
        <div className="max-w-md rounded-[var(--radius-lg)] border border-line bg-surface p-6 text-center">
          <h1 className="text-[20px] font-bold text-ink">Link unavailable</h1>
          <p className="mt-2 text-[14px] text-ink-2">{err || "This patient copy link is expired or revoked."}</p>
        </div>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper p-4">
        <form onSubmit={verify} className="w-full max-w-sm rounded-[var(--radius-lg)] border border-line bg-surface p-6 space-y-4">
          <div className="flex items-center gap-2 text-primary">
            <Lock className="h-5 w-5" />
            <h1 className="text-[20px] font-bold text-ink">{meta.clinicName}</h1>
          </div>
          <p className="text-[14px] text-ink-2">
            Enter the last 4 digits of your registered phone number to view your signed clinic copy.
          </p>
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            required
            value={last4}
            onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder="Last 4 digits (e.g. 0001)"
            className="h-12 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-4 text-center font-mono text-[20px] tracking-widest text-ink"
          />
          {err && <p className="text-[13px] text-alert">{err}</p>}
          <button
            type="submit"
            className="h-11 w-full rounded-[var(--radius-md)] bg-primary text-[15px] font-semibold text-on-primary"
          >
            View my clinic copy
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper px-4 py-8 text-ink">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="lipi-doc-page rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
            <div>
              <h1 className="text-[22px] font-bold text-ink">{doc.clinic.name}</h1>
              <p className="text-[13px] text-ink-2">{doc.clinic.address} · {doc.clinic.phone}</p>
            </div>
            <div className="text-right text-[13px]">
              <p className="font-semibold text-ink">{doc.clinician?.displayName}</p>
              <p className="text-ink-2">{doc.clinician?.qualifications} · {doc.clinician?.registrationNo}</p>
              <p className="text-ink-2">Visit: {doc.visitDate}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-paper p-3 text-[14px]">
            <span>
              <strong>Patient:</strong> {doc.patient.name} ({doc.patient.age}y, {doc.patient.sex})
            </span>
            {doc.isAmended && (
              <span className="rounded-[var(--radius-sm)] bg-[var(--signed-tint)] px-2 py-0.5 text-[12px] font-medium text-signed">
                Amended copy
              </span>
            )}
          </div>

          {doc.prescription && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-semibold text-ink">Prescription</h2>
                <a
                  href={`/api/v1/public/p/${token}/pdf/prescription?last4=${last4}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[13px] font-medium text-ink hover:bg-surface-2"
                >
                  <Download className="h-4 w-4" />
                  Download PDF
                </a>
              </div>
              <div className="divide-y divide-line rounded-[var(--radius-sm)] border border-line">
                {doc.prescription.items.map((item: any, idx: number) => (
                  <div key={idx} className="p-3 text-[14px]">
                    <p className="font-semibold text-ink">
                      {idx + 1}. {item.genericName} {item.strength} {item.brandName ? `(${item.brandName})` : ""}
                    </p>
                    <p className="text-ink-2">
                      {item.dosePattern || item.dose} · {item.timing} · {item.duration} {item.quantity ? `· ${item.quantity}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {doc.exercisePlan && (
            <div className="space-y-3">
              <h2 className="text-[17px] font-semibold text-ink">Home Exercise Plan</h2>
              <div className="space-y-2">
                {doc.exercisePlan.items.map((ex: any, idx: number) => (
                  <div key={idx} className="rounded-[var(--radius-sm)] border border-line bg-paper p-3 text-[14px]">
                    <p className="font-semibold text-ink">{ex.name}</p>
                    <p className="text-ink-2">{ex.reps} · {ex.sets} · {ex.frequency}</p>
                    {ex.precaution && <p className="mt-1 text-[13px] text-alert">Stop if: {ex.precaution}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {doc.instructions && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[17px] font-semibold text-ink">Care Instructions</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={speakInstructions}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[13px] font-medium text-ink hover:bg-surface-2"
                  >
                    <Volume2 className="h-4 w-4 text-primary" />
                    Read aloud
                  </button>
                  <a
                    href={`/api/v1/public/p/${token}/pdf/instructions?last4=${last4}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[13px] font-medium text-ink hover:bg-surface-2"
                  >
                    <Download className="h-4 w-4" />
                    PDF
                  </a>
                </div>
              </div>
              <ul className="list-disc pl-5 space-y-1.5 text-[15px] leading-7 text-ink">
                {(doc.instructions.blocks?.advice || []).map((a: any, i: number) => (
                  <li key={i}>{typeof a === "string" ? a : a.text}</li>
                ))}
              </ul>
              {doc.instructions.blocks?.warningSigns?.length > 0 && (
                <div className="rounded-[var(--radius-sm)] border border-alert bg-[var(--alert-tint)] p-3 text-[14px] text-alert">
                  <p className="mb-1 flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4" />
                    When to call the clinic immediately
                  </p>
                  <ul className="list-disc pl-5 space-y-1">
                    {doc.instructions.blocks.warningSigns.map((w: any, i: number) => (
                      <li key={i}>{typeof w === "string" ? w : w.text}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {doc.followUp && (
            <div className="rounded-[var(--radius-sm)] border border-line bg-paper p-3 text-[14px]">
              <strong>Next follow-up:</strong> {doc.followUp.dueOn} — {doc.followUp.reason}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[12px] text-ink-2">
            <span>
              Prepared with {APP_NAME} and reviewed and signed by {doc.clinician?.displayName}
            </span>
            <a href={`tel:${doc.clinic.phone}`} className="inline-flex items-center gap-1 font-semibold text-primary">
              <Phone className="h-3.5 w-3.5" />
              Call clinic: {doc.clinic.phone}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
