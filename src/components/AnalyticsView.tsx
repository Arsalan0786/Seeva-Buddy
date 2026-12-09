import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import type { TriageCategory } from '../types/clinical';

export function AnalyticsView() {
  const { assessments, referrals } = useApp();
  const [facilityFilter, setFacilityFilter] = useState('ALL');
  const [riskFilter, setRiskFilter] = useState<'ALL' | TriageCategory>('ALL');

  const facilities = useMemo(
    () => Array.from(new Set(assessments.map((a) => a.facilityName))),
    [assessments],
  );

  const filteredAssessments = useMemo(
    () =>
      assessments.filter((a) => {
        const matchFac = facilityFilter === 'ALL' || a.facilityName === facilityFilter;
        const matchRisk = riskFilter === 'ALL' || a.triageCategory === riskFilter;
        return matchFac && matchRisk;
      }),
    [assessments, facilityFilter, riskFilter],
  );

  const triagePieData = useMemo(
    () =>
      [
        {
          name: 'Emergency',
          value: filteredAssessments.filter((a) => a.triageCategory === 'EMERGENCY').length,
          color: '#dc2626',
        },
        {
          name: 'Urgent',
          value: filteredAssessments.filter((a) => a.triageCategory === 'URGENT').length,
          color: '#ea580c',
        },
        {
          name: 'Routine',
          value: filteredAssessments.filter((a) => a.triageCategory === 'ROUTINE').length,
          color: '#2563eb',
        },
        {
          name: 'Insufficient',
          value: filteredAssessments.filter((a) => a.triageCategory === 'INSUFFICIENT_INFORMATION')
            .length,
          color: '#64748b',
        },
      ].filter((d) => d.value > 0),
    [filteredAssessments],
  );

  const dangerSignCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of filteredAssessments) {
      for (const f of a.findings) {
        if (f.status === 'verified' || f.status === 'requires_human_review') {
          counts.set(f.clinicalIndicator, (counts.get(f.clinicalIndicator) || 0) + 1);
        }
      }
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [filteredAssessments]);

  const languageCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of filteredAssessments) {
      const lang = a.voiceData?.languageDetected || 'No Voice Note';
      counts.set(lang, (counts.get(lang) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, [filteredAssessments]);

  const facilityCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of filteredAssessments) {
      counts.set(a.facilityName, (counts.get(a.facilityName) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, [filteredAssessments]);

  const completedRefs = referrals.filter((r) => r.status === 'Assessment completed').length;
  const completionRate =
    referrals.length > 0 ? Math.round((completedRefs / referrals.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-tight">
            Operational &amp; Triage Analytics
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Computed directly from stored workspace records. Synthetic demo records represent
            operational demonstrations, not validated population health outcomes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter analytics by facility"
            value={facilityFilter}
            onChange={(e) => setFacilityFilter(e.target.value)}
            className="h-9 px-3 rounded-lg border text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
          >
            <option value="ALL">All Facilities</option>
            {facilities.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter analytics by triage category"
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value as 'ALL' | TriageCategory)}
            className="h-9 px-3 rounded-lg border text-xs"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
          >
            <option value="ALL">All Triage Categories</option>
            <option value="EMERGENCY">Emergency</option>
            <option value="URGENT">Urgent</option>
            <option value="ROUTINE">Routine</option>
            <option value="INSUFFICIENT_INFORMATION">Insufficient Information</option>
          </select>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Filtered Assessments', val: String(filteredAssessments.length) },
          { label: 'Referral Completion Rate', val: `${completionRate}%` },
          {
            label: 'Pending Human Reviews',
            val: String(filteredAssessments.filter((a) => a.requiresHumanReview).length),
          },
          {
            label: 'Active Hospital Referrals',
            val: String(referrals.filter((r) => r.status !== 'Assessment completed').length),
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border p-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {item.label}
            </p>
            <p className="font-mono-tabular text-2xl font-bold mt-1.5">{item.val}</p>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section
          className="rounded-xl border p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <h2 className="font-display text-base font-semibold mb-1">Triage Category Mix</h2>
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
            Proportion of assessments by workflow escalation tier
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={triagePieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {triagePieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-xs mt-2">
            {triagePieData.map((d) => (
              <span key={d.name} className="inline-flex items-center gap-1.5 font-mono-tabular">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: d.color }} />
                {d.name}: {d.value}
              </span>
            ))}
          </div>
        </section>

        <section
          className="rounded-xl border p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <h2 className="font-display text-base font-semibold mb-1">
            Most Frequent Flagged Danger Signs
          </h2>
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
            Verified or human-review danger sign counts across stored assessments
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dangerSignCounts}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={150}
                  tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                />
                <Tooltip />
                <Bar dataKey="count" fill="var(--accent-primary)" radius={[0, 6, 6, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section
          className="rounded-xl border p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <h2 className="font-display text-base font-semibold mb-1">Voice Input Languages</h2>
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
            Detected Hindi, Punjabi, English, and mixed-language recordings
          </p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={languageCounts} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="var(--accent-secondary)" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section
          className="rounded-xl border p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <h2 className="font-display text-base font-semibold mb-1">Facility-Level Activity</h2>
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
            Assessments logged per PHC, CHC, or Sub-Center
          </p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={facilityCounts} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="var(--accent-primary)" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
