import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Play, RefreshCw, Shield, UserPlus } from "lucide-react";
import { APP_NAME } from "@shared/const";
import { apiFetch, ApiError } from "@/lib/api";
import { useLipiAuth } from "@/contexts/AuthContext";
import { LipiScene } from "@/components/scene/LipiScene";
import {
  AllergyAlert,
  ClinicalButton,
  EvidenceChip,
  KpiCard,
  LoadingSkeleton,
  NotHeardBadge,
  PageHeader,
  StatusPill,
} from "@/components/lipi/Primitives";

// ============================================================================
// ONBOARDING WIZARD (/app/onboarding)
// ============================================================================
export function OnboardingPage() {
  const { data: auth, refresh } = useLipiAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [clinic, setClinic] = useState({
    name: auth?.org?.name || "",
    address: auth?.org?.address || "",
    pinCode: auth?.org?.pinCode || "",
    phone: auth?.org?.phone || "",
    audioRetentionDays: auth?.org?.audioRetentionDays || 7,
  });

  const finish = async () => {
    await apiFetch("/settings/org", {
      method: "PUT",
      json: { ...clinic, onboardingCompleted: true },
    });
    await refresh();
    navigate("/app");
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-6">
      <PageHeader title="Clinic Setup" subtitle={`Step ${step} of 3 · Ready in under 2 minutes`} />

      {step === 1 && (
        <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 space-y-4">
          <h2 className="text-[18px] font-semibold text-ink">Clinic letterhead details</h2>
          <input value={clinic.name} onChange={(e) => setClinic({ ...clinic, name: e.target.value })} placeholder="Clinic name" className="h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
          <input value={clinic.address} onChange={(e) => setClinic({ ...clinic, address: e.target.value })} placeholder="Clinic address" className="h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
          <div className="grid grid-cols-2 gap-3">
            <input value={clinic.pinCode} onChange={(e) => setClinic({ ...clinic, pinCode: e.target.value })} placeholder="PIN code" className="h-10 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
            <input value={clinic.phone} onChange={(e) => setClinic({ ...clinic, phone: e.target.value })} placeholder="Clinic phone" className="h-10 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
          </div>
          <div className="flex justify-end">
            <ClinicalButton onClick={() => setStep(2)}>Continue</ClinicalButton>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 space-y-4">
          <h2 className="text-[18px] font-semibold text-ink">Audio retention &amp; privacy policy</h2>
          <p className="text-[14px] text-ink-2">
            Encrypted consultation audio is automatically purged after the retention window you select.
          </p>
          <select
            value={clinic.audioRetentionDays}
            onChange={(e) => setClinic({ ...clinic, audioRetentionDays: Number(e.target.value) })}
            className="h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
          >
            <option value={0}>Delete audio immediately after structuring (0 days)</option>
            <option value={7}>Keep encrypted audio for 7 days (recommended)</option>
            <option value={30}>Keep encrypted audio for 30 days</option>
          </select>
          <div className="flex justify-between">
            <ClinicalButton variant="secondary" onClick={() => setStep(1)}>Back</ClinicalButton>
            <ClinicalButton onClick={() => setStep(3)}>Continue</ClinicalButton>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 space-y-5 text-center">
          <LipiScene mode="onboarding" className="h-[240px]" />
          <div className="space-y-1">
            <h2 className="text-[22px] font-bold text-ink">Your {APP_NAME} notebook is ready</h2>
            <p className="text-[14px] text-ink-2">
              Start listening in Kannada, Hindi, Tamil, Telugu, or English and sign clean clinical notes.
            </p>
          </div>
          <div className="flex justify-center gap-3">
            <ClinicalButton variant="secondary" onClick={() => setStep(2)}>Back</ClinicalButton>
            <ClinicalButton onClick={finish}>Open Today’s Queue</ClinicalButton>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SETTINGS (/app/settings)
// ============================================================================
export function SettingsPage() {
  const { data: auth, refresh } = useLipiAuth();
  const [tab, setTab] = useState<"clinic" | "team" | "data">("clinic");
  const [clinic, setClinic] = useState({
    name: auth?.org?.name || "",
    address: auth?.org?.address || "",
    pinCode: auth?.org?.pinCode || "",
    phone: auth?.org?.phone || "",
    audioRetentionDays: auth?.org?.audioRetentionDays || 7,
  });
  const [team, setTeam] = useState<{ members: any[]; invites: any[] }>({ members: [], invites: [] });
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("prescriber");
  const [demoInviteLink, setDemoInviteLink] = useState("");
  const [dpdpRequests, setDpdpRequests] = useState<any[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    apiFetch<{ members: any[]; invites: any[] }>("/team").then(setTeam).catch(() => {});
    apiFetch<{ requests: any[] }>("/data-requests").then((r) => setDpdpRequests(r.requests)).catch(() => {});
  }, [auth?.org?.id]);

  const saveClinic = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/settings/org", { method: "PUT", json: clinic });
    await refresh();
    setNotice("Clinic settings saved.");
  };

  const sendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ demoInviteLink?: string }>("/team/invite", {
      method: "POST",
      json: { email: inviteEmail, role: inviteRole },
    });
    setInviteEmail("");
    if (res.demoInviteLink) setDemoInviteLink(`${window.location.origin}${res.demoInviteLink}`);
    const next = await apiFetch<{ members: any[]; invites: any[] }>("/team");
    setTeam(next);
    setNotice("Team invitation created.");
  };

  const resetDemo = async () => {
    await apiFetch("/settings/reset-demo", { method: "POST" });
    setNotice("Demo workspace reset initiated.");
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Clinic Settings" subtitle="Profile, clinical team, DPDP privacy requests, and demo plan usage (Demo plan, no billing)" />

      {notice && (
        <div className="rounded-[var(--radius-sm)] border border-signed bg-[var(--signed-tint)] p-3 text-[13px] text-signed">
          {notice}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-line pb-2">
        {[
          { id: "clinic", label: "Clinic profile" },
          { id: "team", label: `Team (${team.members.length})` },
          { id: "data", label: "Data & DPDP Privacy" },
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

      {tab === "clinic" && (
        <form onSubmit={saveClinic} className="max-w-xl rounded-[var(--radius-md)] border border-line bg-surface p-6 space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-ink">Clinic name</label>
            <input value={clinic.name} onChange={(e) => setClinic({ ...clinic, name: e.target.value })} className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink">Address</label>
            <input value={clinic.address} onChange={(e) => setClinic({ ...clinic, address: e.target.value })} className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] font-medium text-ink">PIN code</label>
              <input value={clinic.pinCode} onChange={(e) => setClinic({ ...clinic, pinCode: e.target.value })} className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-ink">Phone</label>
              <input value={clinic.phone} onChange={(e) => setClinic({ ...clinic, phone: e.target.value })} className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
            </div>
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink">Audio retention (days)</label>
            <input type="number" min={0} max={90} value={clinic.audioRetentionDays} onChange={(e) => setClinic({ ...clinic, audioRetentionDays: Number(e.target.value) })} className="mt-1 h-10 w-32 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
          </div>
          <ClinicalButton type="submit">Save clinic settings</ClinicalButton>
        </form>
      )}

      {tab === "team" && (
        <div className="space-y-5">
          <form onSubmit={sendInvite} className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-4 sm:flex-row">
            <input required type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="Colleague email address" className="h-10 flex-1 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]" />
            <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value)} className="h-10 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[13px]">
              <option value="prescriber">Prescriber (Doctor / Dentist)</option>
              <option value="therapist">Therapist (Physio / Non-prescriber)</option>
              <option value="front_desk">Front desk</option>
              <option value="owner">Clinic owner</option>
            </select>
            <ClinicalButton type="submit">
              <UserPlus className="h-4 w-4" />
              Invite member
            </ClinicalButton>
          </form>

          {demoInviteLink && (
            <div className="rounded-[var(--radius-sm)] border border-primary bg-[var(--primary-tint)] p-3 text-[13px]">
              Demo invite link: <a href={demoInviteLink} className="font-mono font-semibold text-primary underline">{demoInviteLink}</a>
            </div>
          )}

          <div className="divide-y divide-line rounded-[var(--radius-md)] border border-line bg-surface">
            {team.members.map((m) => (
              <div key={m.userId} className="flex items-center justify-between px-4 py-3 text-[14px]">
                <div>
                  <p className="font-semibold text-ink">{m.name}</p>
                  <p className="text-[12px] text-ink-2">{m.email}</p>
                </div>
                <span className="rounded-[var(--radius-sm)] bg-surface-2 px-2.5 py-1 text-[12px] font-medium capitalize text-ink">
                  {m.role.replace("_", " ")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "data" && (
        <div className="space-y-5">
          <div className="rounded-[var(--radius-md)] border border-line bg-surface p-5 space-y-3">
            <h3 className="text-[16px] font-semibold text-ink">DPDP Data Principal Requests</h3>
            <p className="text-[13px] text-ink-2">
              Track patient export, correction, and consent-withdrawal requests. ({dpdpRequests.length} recorded)
            </p>
            <ClinicalButton
              variant="secondary"
              size="sm"
              onClick={async () => {
                await apiFetch("/data-requests", {
                  method: "POST",
                  json: { type: "export", notes: "Clinic-logged DPDP patient data export request" },
                });
                const r = await apiFetch<{ requests: any[] }>("/data-requests");
                setDpdpRequests(r.requests);
                setNotice("DPDP data request logged.");
              }}
            >
              Log new DPDP export request
            </ClinicalButton>
          </div>

          {auth?.org?.isDemo && (
            <div className="rounded-[var(--radius-md)] border border-alert bg-[var(--alert-tint)] p-5 space-y-3">
              <h3 className="text-[16px] font-semibold text-alert">Demo Workspace Reset</h3>
              <p className="text-[13px] text-ink">
                Restore this demo clinic to its clean seeded state at any time.
              </p>
              <ClinicalButton variant="destructive" size="sm" onClick={resetDemo}>
                <RefreshCw className="h-4 w-4" />
                Reset demo workspace
              </ClinicalButton>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// LIVING DESIGN SYSTEM (/app/design-system)
// ============================================================================
export function DesignSystemPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Clean Notebook Design System"
        subtitle="Living tokens, clinical status pills, evidence chips, and safety components"
      />

      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-ink">Color Tokens</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { name: "Paper", varName: "--paper" },
            { name: "Surface", varName: "--surface" },
            { name: "Primary (Clinic Teal)", varName: "--primary" },
            { name: "Signed (Deep Leaf)", varName: "--signed" },
            { name: "Draft (Warm Ochre)", varName: "--draft" },
            { name: "Confirm (Warm Amber)", varName: "--confirm" },
            { name: "Alert (Brick Red)", varName: "--alert" },
            { name: "Evidence (Soft Highlight)", varName: "--evidence" },
          ].map((c) => (
            <div key={c.name} className="rounded-[var(--radius-md)] border border-line bg-surface p-3">
              <div className="h-12 w-full rounded-[var(--radius-sm)] border border-line" style={{ background: `var(${c.varName})` }} />
              <p className="mt-2 text-[13px] font-semibold text-ink">{c.name}</p>
              <p className="font-mono text-[11px] text-ink-2">{c.varName}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-ink">Status Pills &amp; Evidence Chips</h2>
        <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-line bg-surface p-4">
          {["waiting", "in_consult", "drafting", "needs_review", "signed", "amended", "heard", "not_heard", "typed"].map((s) => (
            <StatusPill key={s} status={s} size="md" />
          ))}
          <EvidenceChip count={2} />
          <EvidenceChip count={1} active />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-ink">Clinical Safety Components</h2>
        <div className="lipi-doc-page rounded-[var(--radius-md)] border border-line bg-surface p-5 space-y-4">
          <NotHeardBadge reason="Duration not spoken during consultation" onConfirm={() => {}} onRemove={() => {}} />
          <AllergyAlert
            genericName="Amoxicillin"
            allergySubstance="Penicillin"
            reaction="Urticaria and rash"
            severity="severe"
            onAcknowledge={() => {}}
            onRemoveMedicine={() => {}}
          />
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// PLATFORM ADMIN CONSOLE (/admin/*) — STRICTLY ZERO PHI
// ============================================================================
export function AdminConsolePage() {
  const [data, setData] = useState<any>(null);
  const [notice, setNotice] = useState("");
  const [err, setErr] = useState("");

  const load = () => {
    apiFetch<any>("/admin/overview")
      .then(setData)
      .catch((e) => setErr(e instanceof ApiError ? e.message : "Failed to load admin console."));
  };

  useEffect(() => {
    load();
  }, []);

  const triggerJob = async (name: string) => {
    await apiFetch(`/admin/jobs/${name}/run`, { method: "POST" });
    setNotice(`Job '${name}' executed.`);
    load();
  };

  if (err) return <div className="rounded-[var(--radius-md)] bg-[var(--alert-tint)] p-4 text-alert">{err}</div>;
  if (!data) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Admin Console"
        subtitle="Zero-PHI operational view — organizations, accounts, system health, and scheduled jobs only"
      />

      <div className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-signed bg-[var(--signed-tint)] px-3 py-2 text-[13px] text-signed">
        <Shield className="h-4 w-4" />
        <span>Zero-PHI boundary enforced: patient names, clinical notes, prescriptions, and transcripts are never accessible here.</span>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-primary bg-[var(--primary-tint)] p-3 text-[13px] text-primary">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Clinics" value={data.counts.organizations} />
        <KpiCard label="User accounts" value={data.counts.users} />
        <KpiCard label="Scheduled job runs" value={data.counts.jobRuns} />
        <KpiCard label="Simulated messages" value={data.counts.simulatedMessages} />
      </div>

      {/* Scheduled Jobs */}
      <div className="rounded-[var(--radius-md)] border border-line bg-surface p-5 space-y-3">
        <h2 className="text-[16px] font-semibold text-ink">Scheduled Maintenance Jobs</h2>
        <div className="flex flex-wrap gap-2">
          {["follow_up_reminders", "unsigned_draft_nudges", "audio_retention_cleanup", "link_expiry_cleanup"].map((job) => (
            <ClinicalButton key={job} size="sm" variant="secondary" onClick={() => triggerJob(job)}>
              <Play className="h-3.5 w-3.5" />
              Run {job.replace(/_/g, " ")}
            </ClinicalButton>
          ))}
        </div>
      </div>

      {/* Organizations Table */}
      <div className="rounded-[var(--radius-md)] border border-line bg-surface overflow-x-auto">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-line bg-paper text-[12px] font-semibold text-ink-2">
            <tr>
              <th className="px-4 py-3">Clinic</th>
              <th className="px-4 py-3">Specialty</th>
              <th className="px-4 py-3">Workspace type</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.organizations.map((org: any) => (
              <tr key={org.id}>
                <td className="px-4 py-3 font-semibold text-ink">{org.name}</td>
                <td className="px-4 py-3 capitalize text-ink-2">{org.specialty.replace("_", " ")}</td>
                <td className="px-4 py-3 text-ink-2">{org.isDemo ? "Demo plan, no billing" : "Standard"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
