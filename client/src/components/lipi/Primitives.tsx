import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit3,
  FileCheck2,
  FileWarning,
  HelpCircle,
  Link2,
  Mic,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";

export function StatusPill({
  status,
  size = "sm",
}: {
  status: string;
  size?: "sm" | "md";
}) {
  const map: Record<string, { label: string; bg: string; text: string; Icon: React.ComponentType<{ className?: string }> }> = {
    waiting: { label: "Waiting", bg: "bg-surface-2", text: "text-ink-2", Icon: Clock },
    in_consult: { label: "In consult", bg: "bg-[var(--primary-tint)]", text: "text-primary", Icon: Mic },
    drafting: { label: "Drafting", bg: "bg-[var(--draft-tint)]", text: "text-draft", Icon: Edit3 },
    needs_review: { label: "Needs review", bg: "bg-[var(--draft-tint)]", text: "text-draft", Icon: FileWarning },
    draft: { label: "Draft", bg: "bg-[var(--draft-tint)]", text: "text-draft", Icon: FileWarning },
    signed: { label: "Signed", bg: "bg-[var(--signed-tint)]", text: "text-signed", Icon: CheckCircle2 },
    amended: { label: "Amended", bg: "bg-[var(--signed-tint)]", text: "text-signed", Icon: FileCheck2 },
    heard: { label: "Heard", bg: "bg-[var(--signed-tint)]", text: "text-signed", Icon: CheckCircle2 },
    confirmed: { label: "Confirmed", bg: "bg-[var(--signed-tint)]", text: "text-signed", Icon: CheckCircle2 },
    typed: { label: "Typed", bg: "bg-surface-2", text: "text-ink-2", Icon: Edit3 },
    not_heard: { label: "Not heard", bg: "bg-[var(--confirm-tint)]", text: "text-confirm", Icon: HelpCircle },
    simulated: { label: "Simulated", bg: "bg-surface-2", text: "text-ink-2", Icon: Link2 },
    scheduled: { label: "Scheduled", bg: "bg-surface-2", text: "text-ink-2", Icon: Clock },
    reminded: { label: "Reminded", bg: "bg-[var(--confirm-tint)]", text: "text-confirm", Icon: CheckCircle2 },
    completed: { label: "Completed", bg: "bg-[var(--signed-tint)]", text: "text-signed", Icon: CheckCircle2 },
  };
  const cfg = map[status] || { label: status, bg: "bg-surface-2", text: "text-ink-2", Icon: Clock };
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] font-medium leading-4 ${cfg.bg} ${cfg.text} ${
        size === "md" ? "px-2.5 py-1 text-[13px]" : "px-2 py-0.5 text-[12px]"
      }`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[28px] font-bold leading-[34px] tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-[15px] leading-[22px] text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  accent = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  accent?: "default" | "primary" | "signed" | "draft";
}) {
  const valColor =
    accent === "primary"
      ? "text-primary"
      : accent === "signed"
        ? "text-signed"
        : accent === "draft"
          ? "text-draft"
          : "text-ink";

  return (
    <div className="flex flex-col justify-between rounded-[var(--radius-md)] border border-line bg-surface p-4">
      <span className="text-[12px] font-medium leading-4 text-ink-2">{label}</span>
      <span className={`mt-2 text-[28px] font-bold leading-[34px] tabular-nums ${valColor}`}>{value}</span>
      {hint && <span className="mt-1 text-[13px] leading-5 text-ink-2">{hint}</span>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-line bg-surface px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-[var(--radius-md)] bg-surface-2 text-ink-2">
        {icon || <FileCheck2 className="h-6 w-6" />}
      </div>
      <h2 className="text-[17px] font-semibold leading-6 text-ink">{title}</h2>
      <p className="mt-1 max-w-md text-[15px] leading-6 text-ink-2">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-4 rounded-[var(--radius-md)] border border-alert bg-[var(--alert-tint)] p-4 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-alert" />
        <div>
          <p className="text-[15px] font-semibold text-ink">Unable to load this view</p>
          <p className="text-[13px] text-ink-2">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-md)] border border-line bg-surface px-4 text-[14px] font-medium text-ink hover:bg-surface-2"
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
      )}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-16 w-full animate-pulse rounded-[var(--radius-md)] border border-line bg-surface-2"
        />
      ))}
    </div>
  );
}

export function EvidenceChip({
  count,
  active,
  onClick,
}: {
  count: number;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-6 items-center gap-1 rounded-[var(--radius-sm)] border px-2 text-[12px] font-medium transition-colors ${
        active
          ? "border-primary bg-[var(--evidence)] text-ink"
          : "border-line bg-surface-2 text-ink-2 hover:text-ink"
      }`}
      title="Jump to transcript evidence"
    >
      <Link2 className="h-3 w-3" />
      <span>{count > 0 ? `Evidence (${count})` : "Typed"}</span>
    </button>
  );
}

export function NotHeardBadge({
  reason,
  onConfirm,
  onRemove,
}: {
  reason?: string;
  onConfirm?: () => void;
  onRemove?: () => void;
}) {
  return (
    <div
      data-not-heard="true"
      className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-confirm bg-[var(--confirm-tint)] px-3 py-2 text-[13px]"
    >
      <div className="flex items-center gap-2 text-confirm">
        <HelpCircle className="h-4 w-4 shrink-0" />
        <span className="font-medium">Not heard:</span>
        <span className="text-ink">{reason || "Confirm or remove before signing"}</span>
      </div>
      {(onConfirm || onRemove) && (
        <div className="flex items-center gap-2">
          {onConfirm && (
            <button
              type="button"
              onClick={onConfirm}
              className="h-8 rounded-[var(--radius-sm)] bg-confirm px-3 text-[12px] font-medium text-on-primary hover:opacity-90"
            >
              Confirm
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="h-8 rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-[12px] font-medium text-ink hover:bg-surface-2"
            >
              Remove
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function AllergyAlert({
  genericName,
  allergySubstance,
  reaction,
  severity,
  acknowledgedReason,
  onAcknowledge,
  onRemoveMedicine,
}: {
  genericName: string;
  allergySubstance: string;
  reaction: string;
  severity: string;
  acknowledgedReason?: string;
  onAcknowledge?: (reason: string) => void;
  onRemoveMedicine?: () => void;
}) {
  const [reason, setReason] = React.useState(acknowledgedReason || "");
  return (
    <div
      role="alert"
      className="mt-2 rounded-[var(--radius-md)] border border-alert bg-[var(--alert-tint)] p-3 text-[13px]"
    >
      <div className="flex items-start gap-2 text-alert">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            Allergy alert ({severity}): {genericName} conflicts with recorded {allergySubstance} allergy
          </p>
          <p className="text-ink-2">Recorded reaction: {reaction}</p>
        </div>
      </div>
      {acknowledgedReason ? (
        <p className="mt-2 text-[12px] font-medium text-ink">
          Acknowledged by clinician: &ldquo;{acknowledgedReason}&rdquo;
        </p>
      ) : (
        onAcknowledge && (
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Clinical reason to override (min 4 chars)..."
              className="h-10 flex-1 rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-[13px] text-ink"
            />
            <button
              type="button"
              disabled={reason.trim().length < 4}
              onClick={() => onAcknowledge(reason.trim())}
              className="h-10 rounded-[var(--radius-md)] bg-alert px-3 text-[13px] font-medium text-on-primary disabled:opacity-40"
            >
              Acknowledge allergy
            </button>
            {onRemoveMedicine && (
              <button
                type="button"
                onClick={onRemoveMedicine}
                className="h-10 rounded-[var(--radius-md)] border border-line bg-surface px-3 text-[13px] font-medium text-ink hover:bg-surface-2"
              >
                Remove medicine
              </button>
            )}
          </div>
        )
      )}
    </div>
  );
}

export function ClinicalButton({
  variant = "primary",
  size = "md",
  className = "",
  disabledReason,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "destructive";
  size?: "sm" | "md" | "lg";
  disabledReason?: string;
}) {
  const height = size === "sm" ? "h-8 px-3 text-[13px]" : size === "lg" ? "h-12 px-5 text-[15px]" : "h-10 px-4 text-[14px]";
  const style =
    variant === "primary"
      ? "bg-primary text-on-primary hover:opacity-95"
      : variant === "destructive"
        ? "bg-alert text-on-primary hover:opacity-95"
        : variant === "secondary"
          ? "border border-line bg-surface text-ink hover:bg-surface-2"
          : "bg-transparent text-ink hover:bg-surface-2";

  return (
    <button
      {...props}
      disabled={disabled}
      title={disabled && disabledReason ? disabledReason : props.title}
      className={`inline-flex items-center justify-center gap-2 rounded-[var(--radius-md)] font-medium transition-opacity disabled:cursor-not-allowed disabled:opacity-45 ${height} ${style} ${className}`}
    />
  );
}

export function SafetyBanner() {
  return (
    <div className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-line bg-surface-2 px-3 py-2 text-[12px] text-ink-2">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-primary" />
      <span>Lipi documents what was spoken or typed. It never diagnoses, suggests treatment, or chooses doses.</span>
    </div>
  );
}
