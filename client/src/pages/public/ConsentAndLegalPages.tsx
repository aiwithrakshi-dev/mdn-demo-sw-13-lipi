import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { APP_NAME } from "@shared/const";
import { apiFetch } from "@/lib/api";

export function ConsentPage() {
  const { token } = useParams();
  const [info, setInfo] = useState<any>(null);
  const [lang, setLang] = useState("en");
  const [saved, setSaved] = useState<boolean | null>(null);

  useEffect(() => {
    apiFetch<any>(`/public/consent/${token}`)
      .then((res) => {
        setInfo(res);
        setLang(res.consent?.language || "en");
      })
      .catch(() => {});
  }, [token]);

  const submit = async (given: boolean) => {
    await apiFetch(`/public/consent/${token}`, { method: "POST", json: { given, language: lang } });
    setSaved(given);
  };

  if (!info) {
    return <div className="flex min-h-screen items-center justify-center bg-paper text-ink-2">Loading consent notice...</div>;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-4">
      <div className="w-full max-w-lg rounded-[var(--radius-lg)] border border-line bg-surface p-6 space-y-5">
        <div className="flex items-center gap-2 text-primary">
          <ShieldCheck className="h-5 w-5" />
          <h1 className="text-[22px] font-bold text-ink">{info.clinic.name}</h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["en", "kn", "hi", "ta", "te"].map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              className={`h-8 rounded-[var(--radius-sm)] border px-3 text-[12px] font-medium uppercase ${
                lang === code ? "border-primary bg-primary text-on-primary" : "border-line bg-paper text-ink"
              }`}
            >
              {code}
            </button>
          ))}
        </div>
        <p className="rounded-[var(--radius-sm)] border border-line bg-paper p-4 text-[15px] leading-7 text-ink">
          {info.texts?.[lang] || info.texts?.en || "Your clinician would like to record this consultation to prepare your medical notes accurately. Audio is encrypted and auto-deleted per clinic policy."}
        </p>
        <p className="text-[13px] text-ink-2">
          Audio retention: {info.clinic.audioRetentionDays} days. You may decline recording at any time and your clinician will type notes instead.
        </p>

        {saved !== null ? (
          <div className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--signed-tint)] p-3 text-[14px] text-signed">
            <CheckCircle2 className="h-4 w-4" />
            <span>{saved ? "Consent recorded. Thank you." : "Recorded as declined. Your clinician will type notes."}</span>
          </div>
        ) : (
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => submit(true)}
              className="h-11 flex-1 rounded-[var(--radius-md)] bg-primary text-[14px] font-semibold text-on-primary"
            >
              I agree to recording
            </button>
            <button
              type="button"
              onClick={() => submit(false)}
              className="h-11 flex-1 rounded-[var(--radius-md)] border border-line bg-surface text-[14px] font-medium text-ink hover:bg-surface-2"
            >
              Decline (type notes)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="min-h-screen bg-paper px-4 py-12 text-ink">
      <div className="mx-auto max-w-3xl rounded-[var(--radius-lg)] border border-line bg-surface p-8 space-y-5">
        <Link to="/" className="text-[13px] font-medium text-primary hover:underline">← Back to {APP_NAME}</Link>
        <h1 className="text-[28px] font-bold">Privacy & DPDP Data Notice</h1>
        <p className="text-[15px] leading-7 text-ink-2">
          {APP_NAME} encrypts patient identifiers, clinical notes, transcripts, photos, and audio recordings at rest using
          per-clinic AES-256-GCM data encryption keys. Each clinic’s workspace is strictly isolated.
        </p>
        <p className="text-[15px] leading-7 text-ink-2">
          Patients may request a copy of their clinic records, correction of inaccurate entries, or withdrawal of recording
          consent through their clinic’s Settings → Data &amp; Privacy workflow. Platform administrators never have access to
          patient or clinical records.
        </p>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="min-h-screen bg-paper px-4 py-12 text-ink">
      <div className="mx-auto max-w-3xl rounded-[var(--radius-lg)] border border-line bg-surface p-8 space-y-5">
        <Link to="/" className="text-[13px] font-medium text-primary hover:underline">← Back to {APP_NAME}</Link>
        <h1 className="text-[28px] font-bold">Clinical Documentation Terms</h1>
        <p className="text-[15px] leading-7 text-ink-2">
          {APP_NAME} is a clinical documentation assistant. It structures what was spoken or typed during a consultation and
          never diagnoses, recommends treatments, or selects medicines or doses.
        </p>
        <p className="text-[15px] leading-7 text-ink-2">
          The treating clinician is solely responsible for reviewing every structured line, resolving any Not heard items,
          acknowledging allergy alerts, and signing the final clinical record. Unsigned drafts are watermarked and cannot be
          shared as valid prescriptions.
        </p>
      </div>
    </div>
  );
}
