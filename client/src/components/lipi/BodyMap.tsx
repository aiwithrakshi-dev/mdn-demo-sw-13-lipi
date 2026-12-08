import React from "react";

const REGIONS = [
  "Forehead",
  "Cheeks",
  "Scalp",
  "Neck",
  "Left shoulder",
  "Right shoulder",
  "Left forearm",
  "Right forearm",
  "Dorsum of hands",
  "Upper back",
  "Lower back",
  "Trunk",
  "Left knee",
  "Right knee",
  "Left ankle",
  "Right ankle",
];

export function BodyMap({
  selectedSites,
  readOnly = false,
  onToggle,
}: {
  selectedSites: string[];
  readOnly?: boolean;
  onToggle?: (site: string) => void;
}) {
  const lowerSet = new Set(selectedSites.map((s) => s.toLowerCase()));

  return (
    <div className="rounded-[var(--radius-md)] border border-line bg-surface p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[17px] font-semibold text-ink">Body site map</h3>
        <span className="text-[12px] text-ink-2">{selectedSites.length} site(s) marked</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {REGIONS.map((region) => {
          const active = lowerSet.has(region.toLowerCase());
          return (
            <button
              key={region}
              type="button"
              disabled={readOnly}
              onClick={() => onToggle?.(region.toLowerCase())}
              className={`h-10 rounded-[var(--radius-sm)] border px-3 text-left text-[13px] font-medium transition-colors ${
                active
                  ? "border-primary bg-[var(--primary-tint)] text-primary"
                  : "border-line bg-paper text-ink hover:bg-surface-2"
              } disabled:opacity-60`}
            >
              {region}
            </button>
          );
        })}
      </div>
    </div>
  );
}
