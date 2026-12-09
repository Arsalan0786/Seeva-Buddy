import { useMemo, useState } from 'react';
import { ArrowLeft, ClipboardPlus, ExternalLink, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TriageStatusLabel } from './TriageBadge';
import type { TriageCategory } from '../types/clinical';

export function PatientsView() {
  const { patients, assessments, referrals, route, selectedPatientId, navigate } = useApp();
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<'ALL' | TriageCategory>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients.filter((p) => {
      const matchText =
        !q ||
        p.patientCode.toLowerCase().includes(q) ||
        p.displayName.toLowerCase().includes(q) ||
        p.village.toLowerCase().includes(q) ||
        p.facilityName.toLowerCase().includes(q);
      const matchRisk = riskFilter === 'ALL' || p.latestTriageCategory === riskFilter;
      return matchText && matchRisk;
    });
  }, [patients, riskFilter, search]);

  if (route === 'patient-profile') {
    const patient = patients.find((p) => p.id === selectedPatientId) || patients[0];
    if (!patient) {
      return (
        <div className="p-8 text-center">
          <p className="text-sm">Patient record not found.</p>
          <button
            type="button"
            onClick={() => navigate('patients')}
            className="mt-3 text-sm font-medium underline cursor-pointer"
          >
            Return to directory
          </button>
        </div>
      );
    }

    const patientAssessments = assessments.filter(
      (a) => a.patientId === patient.id || a.patientCode === patient.patientCode,
    );
    const patientReferrals = referrals.filter(
      (r) => r.patientId === patient.id || r.patientCode === patient.patientCode,
    );

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => navigate('patients')}
          className="inline-flex items-center gap-1.5 text-sm hover:underline cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Patient Directory
        </button>

        <section
          className="rounded-xl border p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl font-bold font-mono-tabular">
                {patient.patientCode}
              </h1>
              {patient.latestTriageCategory && (
                <TriageStatusLabel category={patient.latestTriageCategory} />
              )}
            </div>
            <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
              {patient.displayName} · Age {patient.age ?? '—'} · G{patient.gravidity ?? '—'}P
              {patient.parity ?? '—'} · GA{' '}
              {patient.gestationalAgeWeeks != null ? `${patient.gestationalAgeWeeks} wks` : '—'}
            </p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              {patient.village} · {patient.facilityName} · Worker: {patient.assignedWorkerName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('new-assessment')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
          >
            <ClipboardPlus className="w-4 h-4" />
            New Assessment
          </button>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section
            className="rounded-xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="font-display text-base font-semibold">Assessment History</h2>
            {patientAssessments.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                No assessments recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {patientAssessments.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-lg border p-3.5 flex items-start justify-between gap-3"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <TriageStatusLabel category={a.triageCategory} />
                        <span className="font-mono-tabular text-xs" style={{ color: 'var(--text-muted)' }}>
                          {a.assessmentDate}
                        </span>
                      </div>
                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {a.triageRationale}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('results', { assessmentId: a.id })}
                      className="text-xs font-medium hover:underline whitespace-nowrap cursor-pointer"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      Open
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section
            className="rounded-xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="font-display text-base font-semibold">Linked Hospital Referrals</h2>
            {patientReferrals.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                No hospital referrals generated for this patient.
              </p>
            ) : (
              <div className="space-y-3">
                {patientReferrals.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-lg border p-3.5 flex items-start justify-between gap-3"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-semibold">{r.destinationHospital}</p>
                      <p className="text-xs font-medium" style={{ color: 'var(--accent-primary)' }}>
                        Status: {r.status}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {r.reasonForReferral}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('referrals', { referralId: r.id })}
                      className="text-xs font-medium hover:underline whitespace-nowrap cursor-pointer"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      Track
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-tight">
            Patient Directory
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Pseudonymous antenatal records scoped to your active clinical workspace.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('new-assessment')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer"
          style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
        >
          <ClipboardPlus className="w-4 h-4" />
          Register &amp; Assess Patient
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="search"
            aria-label="Search patients by ID, village, or facility"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Patient ID, village, or facility..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border text-sm"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
          />
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 rounded-lg border overflow-x-auto"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
        >
          {(['ALL', 'EMERGENCY', 'URGENT', 'ROUTINE', 'INSUFFICIENT_INFORMATION'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setRiskFilter(cat)}
                className="px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: riskFilter === cat ? 'var(--bg-surface)' : 'transparent',
                  color: riskFilter === cat ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                {cat === 'ALL' ? 'All' : cat === 'INSUFFICIENT_INFORMATION' ? 'Insufficient' : cat}
              </button>
            ),
          )}
        </div>
      </div>

      {/* Patients Data Table */}
      <div
        className="rounded-xl border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr
                className="border-b text-xs font-medium"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <th className="px-5 py-3">Patient ID</th>
                <th className="px-4 py-3">Age / Obstetric</th>
                <th className="px-4 py-3">GA</th>
                <th className="px-4 py-3">Facility &amp; Village</th>
                <th className="px-4 py-3">Latest Triage</th>
                <th className="px-4 py-3 text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                    No patients match the current filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-mono-tabular font-semibold">{p.patientCode}</p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {p.displayName}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular text-xs">
                      {p.age ?? '—'} yrs · G{p.gravidity ?? '—'}P{p.parity ?? '—'}
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular">
                      {p.gestationalAgeWeeks != null ? `${p.gestationalAgeWeeks} wks` : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p>{p.facilityName}</p>
                      <p style={{ color: 'var(--text-muted)' }}>{p.village}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      {p.latestTriageCategory ? (
                        <TriageStatusLabel category={p.latestTriageCategory} />
                      ) : (
                        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          Not assessed
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => navigate('patient-profile', { patientId: p.id })}
                        className="inline-flex items-center gap-1 text-xs font-medium hover:underline cursor-pointer"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        View
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
