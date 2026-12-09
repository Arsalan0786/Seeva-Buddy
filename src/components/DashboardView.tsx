import { useMemo } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  ClipboardPlus,
  ExternalLink,
  Hospital,
  ShieldAlert,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { DEMO_SCENARIOS } from '../data/demoScenarios';
import { t } from '../i18n/translations';
import { TriageStatusLabel } from './TriageBadge';

export function DashboardView() {
  const { patients, assessments, referrals, navigate, language } = useApp();

  const todayStr = new Date().toISOString().slice(0, 10);

  const stats = useMemo(() => {
    const assessedToday = assessments.filter((a) => a.assessmentDate === todayStr).length;
    const emergencyCount = assessments.filter((a) => a.triageCategory === 'EMERGENCY').length;
    const urgentCount = assessments.filter((a) => a.triageCategory === 'URGENT').length;
    const pendingReview = assessments.filter(
      (a) => a.requiresHumanReview || a.triageCategory === 'INSUFFICIENT_INFORMATION',
    ).length;
    const completedReferrals = referrals.filter((r) => r.status === 'Assessment completed').length;
    return {
      totalPatients: patients.length,
      assessedToday,
      emergencyCount,
      urgentCount,
      pendingReview,
      completedReferrals,
    };
  }, [assessments, patients.length, referrals, todayStr]);

  const riskChartData = useMemo(
    () => [
      {
        name: 'Emergency',
        count: assessments.filter((a) => a.triageCategory === 'EMERGENCY').length,
        color: '#dc2626',
      },
      {
        name: 'Urgent',
        count: assessments.filter((a) => a.triageCategory === 'URGENT').length,
        color: '#ea580c',
      },
      {
        name: 'Routine',
        count: assessments.filter((a) => a.triageCategory === 'ROUTINE').length,
        color: '#2563eb',
      },
      {
        name: 'Insufficient',
        count: assessments.filter((a) => a.triageCategory === 'INSUFFICIENT_INFORMATION').length,
        color: '#64748b',
      },
    ],
    [assessments],
  );

  const emergencyAlerts = useMemo(
    () =>
      assessments
        .filter((a) => a.triageCategory === 'EMERGENCY' || a.requiresHumanReview)
        .slice(0, 4),
    [assessments],
  );

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-tight">
            {t(language, 'navDashboard')}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Live operational summary computed from stored workspace records (synthetic demo cases
            labeled).
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('new-assessment')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--accent-primary-fg)',
          }}
        >
          <ClipboardPlus className="w-4 h-4" />
          {t(language, 'startNewAssessment')}
        </button>
      </div>

      {/* KPI Strip — 6 operational metrics */}
      <section aria-label="Dashboard statistics" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: t(language, 'kpiTotalPatients'), value: stats.totalPatients, tone: 'neutral' },
          { label: t(language, 'kpiAssessedToday'), value: stats.assessedToday, tone: 'neutral' },
          { label: t(language, 'kpiEmergency'), value: stats.emergencyCount, tone: 'emergency' },
          { label: t(language, 'kpiUrgent'), value: stats.urgentCount, tone: 'urgent' },
          { label: t(language, 'kpiPendingVerification'), value: stats.pendingReview, tone: 'review' },
          { label: t(language, 'kpiCompletedReferrals'), value: stats.completedReferrals, tone: 'verified' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border p-4 flex flex-col justify-between"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <p className="text-xs font-medium leading-snug" style={{ color: 'var(--text-muted)' }}>
              {kpi.label}
            </p>
            <p
              className="font-mono-tabular text-2xl font-bold mt-3"
              style={{
                color:
                  kpi.tone === 'emergency'
                    ? 'var(--triage-emergency-fg)'
                    : kpi.tone === 'urgent'
                      ? 'var(--triage-urgent-fg)'
                      : kpi.tone === 'review'
                        ? 'var(--status-review-fg)'
                        : kpi.tone === 'verified'
                          ? 'var(--status-verified-fg)'
                          : 'var(--text-primary)',
              }}
            >
              {kpi.value}
            </p>
          </div>
        ))}
      </section>

      {/* Quick Hackathon Demo Launchers */}
      <section
        aria-label="Quick demo scenarios"
        className="rounded-xl border p-5"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold">
              Synthetic Clinical Demo Scenarios
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Preload a fictional voice note and handwritten ANC card into the 5-step assessment
              wizard.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {DEMO_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => navigate('new-assessment', { presetScenario: sc.id })}
              className="text-left rounded-lg border p-3.5 transition-colors hover:opacity-90 cursor-pointer flex items-start justify-between gap-3"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-snug line-clamp-2">{sc.title}</p>
                <p className="text-xs mt-1.5 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                  {sc.expectedOutcome}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-primary)' }} />
            </button>
          ))}
        </div>
      </section>

      {/* Main 2-Column Analytical & Alert Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Risk Distribution Chart */}
        <section
          className="lg:col-span-7 rounded-xl border p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold">Triage Risk Distribution</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Stored assessments grouped by deterministic workflow category
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('analytics')}
              className="text-xs font-medium hover:underline cursor-pointer"
              style={{ color: 'var(--accent-primary)' }}
            >
              Full Analytics →
            </button>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskChartData} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={54}>
                  {riskChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Recent Emergency & Human Review Alerts */}
        <section
          className="lg:col-span-5 rounded-xl border p-5 flex flex-col"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold">Priority Alerts &amp; Reviews</h2>
            <span className="font-mono-tabular text-xs" style={{ color: 'var(--text-muted)' }}>
              {emergencyAlerts.length} active
            </span>
          </div>

          {emergencyAlerts.length === 0 ? (
            <p className="text-sm py-8 text-center" style={{ color: 'var(--text-muted)' }}>
              No active emergency alerts or pending human reviews.
            </p>
          ) : (
            <div className="divide-y flex-1" style={{ borderColor: 'var(--border-subtle)' }}>
              {emergencyAlerts.map((item) => (
                <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {item.triageCategory === 'EMERGENCY' ? (
                        <AlertOctagon className="w-4 h-4 shrink-0" style={{ color: 'var(--triage-emergency-solid)' }} />
                      ) : (
                        <ShieldAlert className="w-4 h-4 shrink-0" style={{ color: 'var(--status-review-fg)' }} />
                      )}
                      <span className="text-sm font-semibold truncate">{item.patientCode}</span>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        · {item.gestationalAgeWeeks ?? '?'} wks
                      </span>
                    </div>
                    <p className="text-xs mt-1 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                      {item.triageRationale}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('results', { assessmentId: item.id })}
                    className="text-xs font-medium hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    Inspect
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Assessments Table + Referral Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section
          className="lg:col-span-8 rounded-xl border overflow-hidden"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="px-5 py-4 border-b flex items-center justify-between"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="font-display text-base font-semibold">Recent Patient Assessments</h2>
            <button
              type="button"
              onClick={() => navigate('patients')}
              className="text-xs font-medium hover:underline cursor-pointer"
              style={{ color: 'var(--accent-primary)' }}
            >
              Patient Directory →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr
                  className="border-b text-xs font-medium"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                >
                  <th className="px-5 py-3">Patient ID</th>
                  <th className="px-4 py-3">GA</th>
                  <th className="px-4 py-3">Facility</th>
                  <th className="px-4 py-3">Triage Result</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {assessments.slice(0, 6).map((a) => (
                  <tr key={a.id} className="hover:opacity-95">
                    <td className="px-5 py-3">
                      <p className="font-medium font-mono-tabular">{a.patientCode}</p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {a.patientName}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono-tabular whitespace-nowrap">
                      {a.gestationalAgeWeeks != null ? `${a.gestationalAgeWeeks} wks` : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {a.facilityName}
                    </td>
                    <td className="px-4 py-3">
                      <TriageStatusLabel category={a.triageCategory} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => navigate('results', { assessmentId: a.id })}
                        className="inline-flex items-center gap-1 text-xs font-medium hover:underline cursor-pointer"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        Results
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section
          className="lg:col-span-4 rounded-xl border p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold">Referral Activity</h2>
            <button
              type="button"
              onClick={() => navigate('referrals')}
              className="text-xs font-medium hover:underline cursor-pointer"
              style={{ color: 'var(--accent-primary)' }}
            >
              Track All →
            </button>
          </div>
          <div className="space-y-4">
            {referrals.slice(0, 4).map((ref) => (
              <div
                key={ref.id}
                className="pb-3.5 border-b last:border-b-0 last:pb-0"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold font-mono-tabular">{ref.patientCode}</span>
                  <span className="text-xs font-medium" style={{ color: 'var(--accent-primary)' }}>
                    {ref.status}
                  </span>
                </div>
                <p className="text-xs mt-1 flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                  <Hospital className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{ref.destinationHospital}</span>
                </p>
                {ref.followUpNotes && (
                  <p className="text-xs mt-1 line-clamp-2" style={{ color: 'var(--text-muted)' }}>
                    Follow-up: {ref.followUpNotes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
