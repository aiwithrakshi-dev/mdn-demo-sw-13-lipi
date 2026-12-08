import React, { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch } from "@/lib/api";
import { KpiCard, LoadingSkeleton, PageHeader } from "@/components/lipi/Primitives";

export function AnalyticsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<any>("/analytics")
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <LoadingSkeleton rows={5} />;

  const summary = data.summary || {
    totalConsults: 0,
    signedConsults: 0,
    sameDaySignRate: 0,
    avgDocSeconds: 0,
    avgEditsPerNote: 0,
  };

  const langData = Array.isArray(data.byLanguage)
    ? data.byLanguage.map((item: any) => ({
        language: String(item.language || item.code || "EN").toUpperCase(),
        consults: Number(item.count || 0),
      }))
    : Object.entries(data.byLanguage || {}).map(([lang, count]) => ({
        language: lang.toUpperCase(),
        consults: Number(count),
      }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clinic Analytics"
        subtitle={`Consult documentation throughput and language breakdown · ${data.planLabel || "Demo plan, no billing"}`}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Total consults" value={summary.totalConsults} hint="Demo plan, no billing" />
        <KpiCard label="Signed consults" value={summary.signedConsults} accent="signed" hint="Immutable records" />
        <KpiCard label="Same-day sign rate" value={`${summary.sameDaySignRate}%`} accent="primary" hint="Signed on visit day" />
        <KpiCard
          label="Avg doc time"
          value={`${Math.max(1, Math.round((summary.avgDocSeconds || 0) / 60))} min`}
          hint={`Avg ${summary.avgEditsPerNote} edits / note`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-[var(--radius-md)] border border-line bg-surface p-5">
          <h2 className="mb-4 text-[16px] font-semibold text-ink">Consults by spoken language</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={langData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="language" stroke="var(--ink-2)" fontSize={12} />
                <YAxis stroke="var(--ink-2)" fontSize={12} />
                <Tooltip />
                <Bar dataKey="consults" fill="var(--primary)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[var(--radius-md)] border border-line bg-surface p-5">
          <h2 className="mb-4 text-[16px] font-semibold text-ink">Daily consult volume (last 14 days)</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.dailySeries || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="date" stroke="var(--ink-2)" fontSize={11} />
                <YAxis stroke="var(--ink-2)" fontSize={12} />
                <Tooltip />
                <Bar dataKey="count" fill="var(--signed)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ActivityPage() {
  const [data, setData] = useState<{ audits: any[]; accesses: any[] } | null>(null);
  const [tab, setTab] = useState<"audit" | "access">("audit");

  useEffect(() => {
    apiFetch<{ audits?: any[]; accesses?: any[] }>("/activity")
      .then((res) => setData({ audits: res.audits || [], accesses: res.accesses || [] }))
      .catch(() => setData({ audits: [], accesses: [] }));
  }, []);

  if (!data) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-6">
      <PageHeader title="Activity & Audit Trail" subtitle="Every clinical sign-off, amendment, patient copy open, and settings change" />

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("audit")}
          className={`h-9 rounded-[var(--radius-sm)] px-3.5 text-[13px] font-medium ${
            tab === "audit" ? "bg-primary text-on-primary" : "border border-line bg-surface text-ink"
          }`}
        >
          Audit log ({data.audits.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("access")}
          className={`h-9 rounded-[var(--radius-sm)] px-3.5 text-[13px] font-medium ${
            tab === "access" ? "bg-primary text-on-primary" : "border border-line bg-surface text-ink"
          }`}
        >
          Patient access log ({data.accesses.length})
        </button>
      </div>

      <div className="divide-y divide-line rounded-[var(--radius-md)] border border-line bg-surface">
        {(tab === "audit" ? data.audits : data.accesses).map((row: any) => (
          <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13px]">
            <div>
              <span className="font-mono font-semibold text-ink">{row.action}</span>
              {row.targetType && (
                <span className="ml-2 text-ink-2">
                  {row.targetType} · {row.targetId?.slice(0, 10)}
                </span>
              )}
              {row.patientId && <span className="ml-2 font-mono text-ink-2">patient:{row.patientId.slice(0, 10)}</span>}
            </div>
            <span className="font-mono text-[12px] text-ink-2">
              {new Date(row.at || row.createdAt || Date.now()).toLocaleString("en-IN")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
