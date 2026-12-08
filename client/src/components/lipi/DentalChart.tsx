import React, { useState } from "react";

export type ToothRecord = { status: string; note: string };

const UPPER_RIGHT = ["18", "17", "16", "15", "14", "13", "12", "11"];
const UPPER_LEFT = ["21", "22", "23", "24", "25", "26", "27", "28"];
const LOWER_RIGHT = ["48", "47", "46", "45", "44", "43", "42", "41"];
const LOWER_LEFT = ["31", "32", "33", "34", "35", "36", "37", "38"];

const STATUSES = [
  { value: "healthy", label: "Healthy", style: "bg-surface border-line text-ink" },
  { value: "caries", label: "Caries", style: "bg-[var(--alert-tint)] border-alert text-alert" },
  { value: "filled", label: "Filled", style: "bg-[var(--confirm-tint)] border-confirm text-confirm" },
  { value: "rct", label: "RCT", style: "bg-[var(--primary-tint)] border-primary text-primary" },
  { value: "crown", label: "Crown", style: "bg-[var(--draft-tint)] border-draft text-draft" },
  { value: "extracted", label: "Extracted", style: "bg-surface-2 border-line text-ink-2 line-through" },
];

export function DentalChart({
  teeth,
  readOnly = false,
  onChange,
}: {
  teeth: Record<string, ToothRecord>;
  readOnly?: boolean;
  onChange?: (next: Record<string, ToothRecord>) => void;
}) {
  const [selected, setSelected] = useState<string>("36");
  const cur = teeth[selected] || { status: "healthy", note: "" };

  const updateTooth = (status: string, note: string) => {
    if (readOnly || !onChange) return;
    const next = { ...teeth };
    if (status === "healthy" && !note.trim()) {
      delete next[selected];
    } else {
      next[selected] = { status, note };
    }
    onChange(next);
  };

  const renderRow = (left: string[], right: string[], label: string) => (
    <div className="space-y-1.5">
      <div className="text-[12px] font-medium text-ink-2">{label}</div>
      <div className="grid grid-cols-8 gap-1 sm:grid-cols-16">
        {[...left, ...right].map((code) => {
          const rec = teeth[code];
          const st = STATUSES.find((s) => s.value === rec?.status) || STATUSES[0];
          const isSel = selected === code;
          return (
            <button
              key={code}
              type="button"
              onClick={() => setSelected(code)}
              className={`flex h-11 flex-col items-center justify-center rounded-[var(--radius-sm)] border text-[12px] font-mono transition-all ${st.style} ${
                isSel ? "ring-2 ring-primary ring-offset-1" : ""
              }`}
              aria-label={`Tooth ${code}, status ${rec?.status || "healthy"}`}
            >
              <span className="font-semibold">{code}</span>
              {rec && <span className="text-[10px] leading-3 capitalize">{rec.status.slice(0, 4)}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-4 rounded-[var(--radius-md)] border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[17px] font-semibold text-ink">FDI Dental Chart</h3>
        <div className="flex flex-wrap gap-2 text-[12px]">
          {STATUSES.map((s) => (
            <span key={s.value} className={`rounded-[var(--radius-sm)] border px-2 py-0.5 ${s.style}`}>
              {s.label}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {renderRow(UPPER_RIGHT, UPPER_LEFT, "Upper arch (UR 18–11 | UL 21–28)")}
        {renderRow(LOWER_RIGHT, LOWER_LEFT, "Lower arch (LR 48–41 | LL 31–38)")}
      </div>

      <div className="rounded-[var(--radius-sm)] border border-line bg-paper p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[13px] font-semibold text-ink">Tooth {selected}</span>
          {readOnly && <span className="text-[12px] text-ink-2">Signed (read-only)</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <button
              key={s.value}
              type="button"
              disabled={readOnly}
              onClick={() => updateTooth(s.value, cur.note)}
              className={`h-8 rounded-[var(--radius-sm)] border px-3 text-[12px] font-medium ${
                cur.status === s.value ? "border-primary bg-primary text-on-primary" : "border-line bg-surface text-ink hover:bg-surface-2"
              } disabled:opacity-50`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <input
          type="text"
          disabled={readOnly}
          value={cur.note}
          onChange={(e) => updateTooth(cur.status, e.target.value)}
          placeholder="Clinical note for this tooth (e.g. deep occlusal caries, tender on percussion)"
          className="mt-3 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-[14px] text-ink disabled:opacity-60"
        />
      </div>
    </div>
  );
}
