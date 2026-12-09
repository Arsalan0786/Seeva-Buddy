import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Download, Hospital, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { downloadReferralPdf } from '../lib/pdfExport';
import type { ReferralStatus } from '../types/clinical';
import { TriageStatusLabel } from './TriageBadge';

const ALL_STATUSES: ReferralStatus[] = [
  'Draft',
  'Awaiting clinician review',
  'Referred',
  'Hospital acknowledged',
  'Patient received',
  'Assessment completed',
  'Follow-up required',
];

export function ReferralsView() {
  const {
    referrals,
    assessments,
    selectedReferralId,
    navigate,
    advanceReferralStatus,
    pushToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ReferralStatus>('ALL');
  const [activeId, setActiveId] = useState<string | null>(
    selectedReferralId || referrals[0]?.id || null,
  );
  const [nextStatus, setNextStatus] = useState<ReferralStatus>('Hospital acknowledged');
  const [eventNote, setEventNote] = useState('');
  const [followUpText, setFollowUpText] = useState('');

  useEffect(() => {
    if (selectedReferralId) {
      setActiveId(selectedReferralId);
    }
  }, [selectedReferralId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return referrals.filter((r) => {
      const matchQ =
        !q ||
        r.patientCode.toLowerCase().includes(q) ||
        r.destinationHospital.toLowerCase().includes(q) ||
        r.referringFacility.toLowerCase().includes(q);
      const matchS = statusFilter === 'ALL' || r.status === statusFilter;
      return matchQ && matchS;
    });
  }, [referrals, search, statusFilter]);

  const activeReferral =
    referrals.find((r) => r.id === activeId) || filtered[0] || referrals[0] || null;
  const linkedAssessment = activeReferral
    ? assessments.find((a) => a.id === activeReferral.assessmentId) || null
    : null;

  const handleUpdate = () => {
    if (!activeReferral) return;
    advanceReferralStatus(
      activeReferral.id,
      nextStatus,
      eventNote || `Hospital workflow updated to ${nextStatus}`,
      followUpText.trim() ? followUpText.trim() : activeReferral.followUpNotes,
    );
    setEventNote('');
    setFollowUpText('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-tight">
          Referral Management &amp; Hospital Handoff
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          Track every maternal referral from initiation through hospital acknowledgement, patient
          receipt, and follow-up. Generating a PDF never assumes referral completion.
        </p>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="search"
            aria-label="Search referrals"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Patient ID, referring PHC, or destination hospital..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border text-sm"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
          />
        </div>
        <select
          aria-label="Filter referrals by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ReferralStatus)}
          className="px-3 py-2 rounded-lg border text-sm"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
        >
          <option value="ALL">All Statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List */}
        <section
          className="lg:col-span-5 rounded-xl border overflow-hidden self-start"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="px-4 py-3 border-b text-xs font-semibold flex items-center justify-between"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <span>Active &amp; Historical Referrals</span>
            <span className="font-mono-tabular">{filtered.length}</span>
          </div>
          {filtered.length === 0 ? (
            <p className="p-6 text-sm text-center" style={{ color: 'var(--text-muted)' }}>
              No referrals match your filters.
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {filtered.map((ref) => {
                const selected = activeReferral?.id === ref.id;
                return (
                  <button
                    key={ref.id}
                    type="button"
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => {
                      setActiveId(ref.id);
                      setNextStatus(
                        ref.status === 'Referred'
                          ? 'Hospital acknowledged'
                          : ref.status === 'Hospital acknowledged'
                            ? 'Patient received'
                            : 'Assessment completed',
                      );
                    }}
                    className="w-full text-left p-4 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: selected ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono-tabular text-sm font-semibold">
                        {ref.patientCode}
                      </span>
                      <TriageStatusLabel category={ref.triageCategory} />
                    </div>
                    <p className="text-xs font-medium" style={{ color: 'var(--accent-primary)' }}>
                      {ref.status}
                    </p>
                    <p className="text-xs mt-1 truncate" style={{ color: 'var(--text-secondary)' }}>
                      {ref.referringFacility} → {ref.destinationHospital}
                    </p>
                    <p className="font-mono-tabular text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                      Updated {new Date(ref.updatedAt).toLocaleString()}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Hospital-Facing Referral View & Audit Trail */}
        <section
          className="lg:col-span-7 rounded-xl border p-6 space-y-6"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          {!activeReferral ? (
            <p className="text-sm text-center py-10" style={{ color: 'var(--text-muted)' }}>
              Select a referral from the list to inspect its hospital-facing clinical handoff.
            </p>
          ) : (
            <>
              <div
                className="flex flex-wrap items-start justify-between gap-4 border-b pb-4"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                    Hospital-Facing Referral View · {activeReferral.id}
                  </p>
                  <h2 className="font-display text-xl font-bold mt-0.5 flex items-center gap-2">
                    <Hospital className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                    {activeReferral.destinationHospital}
                  </h2>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    Patient {activeReferral.patientCode} ({activeReferral.patientName}) · GA{' '}
                    {activeReferral.gestationalAgeWeeks ?? '—'} wks · From{' '}
                    {activeReferral.referringFacility}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadReferralPdf(activeReferral, linkedAssessment);
                      pushToast('Referral PDF downloaded', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
                  {linkedAssessment && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate('results', { assessmentId: linkedAssessment.id })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--accent-primary)',
                        color: 'var(--accent-primary-fg)',
                      }}
                    >
                      View Clinical Evidence
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div
                  className="rounded-lg border p-3.5 space-y-1"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                >
                  <p className="font-semibold">Vital Signs &amp; Reason for Referral</p>
                  <p className="font-mono-tabular">{activeReferral.vitalSignsSummary}</p>
                  <p style={{ color: 'var(--text-secondary)' }}>
                    {activeReferral.reasonForReferral}
                  </p>
                </div>
                <div
                  className="rounded-lg border p-3.5 space-y-1"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                >
                  <p className="font-semibold">Danger Signs &amp; Supporting Evidence</p>
                  <ul className="list-disc pl-4 space-y-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {activeReferral.dangerSignsSummary.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Status Progression Controls */}
              <div
                className="rounded-xl border p-4 space-y-3"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold">
                    Update Referral Status (Current: {activeReferral.status})
                  </p>
                  {activeReferral.acknowledgedBy && (
                    <span className="text-xs" style={{ color: 'var(--status-verified-fg)' }}>
                      Acknowledged by {activeReferral.acknowledgedBy}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    aria-label="Next referral status"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as ReferralStatus)}
                    className="px-3 py-2 rounded-lg border text-xs"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    {ALL_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    aria-label="Status update audit note"
                    value={eventNote}
                    onChange={(e) => setEventNote(e.target.value)}
                    placeholder="Audit note (e.g., Obstetric bay ready, patient admitted)"
                    className="px-3 py-2 rounded-lg border text-xs"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                    }}
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    aria-label="Follow-up notes"
                    value={followUpText}
                    onChange={(e) => setFollowUpText(e.target.value)}
                    placeholder={
                      activeReferral.followUpNotes || 'Optional follow-up plan for PHC/ASHA worker'
                    }
                    className="flex-1 px-3 py-2 rounded-lg border text-xs"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleUpdate}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-primary-fg)',
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Record Status Update
                  </button>
                </div>
              </div>

              {/* Immutable Referral Audit Trail */}
              <div>
                <h3 className="text-xs font-semibold mb-3 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                  Referral Audit Trail ({activeReferral.events.length} events)
                </h3>
                <ol className="space-y-2.5">
                  {activeReferral.events.map((ev) => (
                    <li
                      key={ev.id}
                      className="rounded-lg border px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div>
                        <span className="font-semibold">
                          {ev.fromStatus} → {ev.toStatus}
                        </span>{' '}
                        <span style={{ color: 'var(--text-secondary)' }}>— {ev.note}</span>
                        <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                          {ev.actorName} ({ev.actorRole})
                        </p>
                      </div>
                      <span className="font-mono-tabular text-[11px] shrink-0" style={{ color: 'var(--text-muted)' }}>
                        {new Date(ev.timestamp).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
