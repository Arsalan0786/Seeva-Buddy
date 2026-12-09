import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Hospital,
  Printer,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { downloadReferralPdf } from '../lib/pdfExport';
import { t } from '../i18n/translations';
import { FindingStatusLabel, ProvenanceText, TriageStatusLabel } from './TriageBadge';

export function ClinicalResultsView() {
  const {
    assessments,
    selectedAssessmentId,
    referrals,
    route,
    navigate,
    language,
    createReferralFromAssessment,
    pushToast,
  } = useApp();

  const assessment = useMemo(
    () => assessments.find((a) => a.id === selectedAssessmentId) || assessments[0] || null,
    [assessments, selectedAssessmentId],
  );

  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'evidence' | 'referral' | 'sources'>(
    route === 'evidence'
      ? 'evidence'
      : route === 'referral-note'
        ? 'referral'
        : route === 'audio-review' || route === 'anc-review'
          ? 'sources'
          : 'overview',
  );

  useEffect(() => {
    if (route === 'evidence') setActiveTab('evidence');
    else if (route === 'referral-note') setActiveTab('referral');
    else if (route === 'audio-review' || route === 'anc-review') setActiveTab('sources');
  }, [route]);

  const resultTabs = [
    { id: 'overview' as const, label: 'Danger Sign Checklist & Summary' },
    { id: 'evidence' as const, label: 'Evidence Verification Audit' },
    { id: 'referral' as const, label: 'Hospital Referral Note' },
    { id: 'sources' as const, label: 'Original Audio & ANC Card' },
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = resultTabs.findIndex((item) => item.id === activeTab);
    if (idx < 0) return;
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % resultTabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + resultTabs.length) % resultTabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = resultTabs.length - 1;
    else return;
    e.preventDefault();
    const nextTab = resultTabs[nextIdx];
    setActiveTab(nextTab.id);
    document.getElementById(`result-tab-${nextTab.id}`)?.focus();
  };

  const [destinationHospital, setDestinationHospital] = useState('Civil Hospital Ludhiana (CEmOC)');
  const [clinicianConfirmedNotes, setClinicianConfirmedNotes] = useState('');

  if (!assessment) {
    return (
      <div
        className="rounded-xl border p-10 text-center"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <p className="font-display text-lg font-semibold mb-2">No clinical assessment selected</p>
        <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>
          Start a new maternal assessment or load a synthetic demo scenario to view triage results.
        </p>
        <button
          type="button"
          onClick={() => navigate('new-assessment')}
          className="px-4 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
        >
          {t(language, 'startNewAssessment')}
        </button>
      </div>
    );
  }

  const linkedReferral = referrals.find((r) => r.assessmentId === assessment.id) || null;
  const verMap = new Map(assessment.verifications.map((v) => [v.rule_id, v]));

  const bpDisplay =
    assessment.normalizedData.systolicBp.value != null &&
    assessment.normalizedData.diastolicBp.value != null
      ? `${assessment.normalizedData.systolicBp.value}/${assessment.normalizedData.diastolicBp.value} mmHg`
      : 'Not recorded';
  const hbDisplay =
    assessment.normalizedData.hemoglobin.value != null
      ? `${assessment.normalizedData.hemoglobin.value} g/dL`
      : 'Not recorded';

  const handleCreateOrDownloadPdf = () => {
    const refObj =
      linkedReferral ??
      createReferralFromAssessment(assessment, destinationHospital, clinicianConfirmedNotes);
    downloadReferralPdf(refObj, assessment);
    pushToast('Hospital Referral PDF downloaded', 'success');
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(
        `${assessment.patientCode} | ${assessment.triageCategory}\n${assessment.clinicalSummary}`,
      );
      pushToast('Clinical summary copied to clipboard', 'success');
    } catch {
      pushToast('Clipboard access unavailable in this browser context', 'info');
    }
  };

  const bannerStyles =
    assessment.triageCategory === 'EMERGENCY'
      ? {
          bg: 'var(--triage-emergency-bg)',
          border: 'var(--triage-emergency-border)',
          fg: 'var(--triage-emergency-fg)',
          headline: t(language, 'triageEmergency'),
        }
      : assessment.triageCategory === 'URGENT'
        ? {
            bg: 'var(--triage-urgent-bg)',
            border: 'var(--triage-urgent-border)',
            fg: 'var(--triage-urgent-fg)',
            headline: t(language, 'triageUrgent'),
          }
        : assessment.triageCategory === 'ROUTINE'
          ? {
              bg: 'var(--triage-routine-bg)',
              border: 'var(--triage-routine-border)',
              fg: 'var(--triage-routine-fg)',
              headline: t(language, 'triageRoutine'),
            }
          : {
              bg: 'var(--triage-insufficient-bg)',
              border: 'var(--triage-insufficient-border)',
              fg: 'var(--triage-insufficient-fg)',
              headline: t(language, 'triageInsufficient'),
            };

  return (
    <div className="space-y-6">
      {/* Patient Overview Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
            <span className="font-mono-tabular font-semibold" style={{ color: 'var(--text-primary)' }}>
              {assessment.patientCode}
            </span>
            <span>·</span>
            <span>{assessment.patientName}</span>
            <span>·</span>
            <span>
              GA {assessment.gestationalAgeWeeks != null ? `${assessment.gestationalAgeWeeks} wks` : 'Unconfirmed'}
            </span>
            <span>·</span>
            <span>{assessment.facilityName}</span>
            <span>·</span>
            <span>{assessment.workerName}</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Clinical Triage &amp; Evidence Verification
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Assessed {new Date(assessment.createdAt).toLocaleString()} · Pipeline Mode:{' '}
            {assessment.aiMode === 'gemini'
              ? 'Gemini Multimodal API + Deterministic Rules'
              : 'Simulated Demo AI + Deterministic Rules'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Switch assessed patient record"
            value={assessment.id}
            onChange={(e) => navigate('results', { assessmentId: e.target.value })}
            className="h-9 px-3 rounded-lg border text-xs font-mono-tabular"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
          >
            {assessments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.patientCode} — {a.triageCategory}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleCreateOrDownloadPdf}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
          >
            <Download className="w-3.5 h-3.5" />
            {t(language, 'btnDownloadPdf')}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
          >
            <Printer className="w-3.5 h-3.5" />
            {t(language, 'btnPrint')}
          </button>
        </div>
      </div>

      {/* Prominent Triage Workflow Result Banner */}
      <section
        aria-label="Triage classification"
        className="rounded-xl border p-5 print-surface"
        style={{ backgroundColor: bannerStyles.bg, borderColor: bannerStyles.border }}
      >
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <TriageStatusLabel category={assessment.triageCategory} large />
              {assessment.requiresHumanReview && (
                <span className="text-xs font-semibold" style={{ color: 'var(--status-review-fg)' }}>
                  · Clinician Review Required
                </span>
              )}
            </div>
            <h2 className="font-display text-lg font-bold" style={{ color: bannerStyles.fg }}>
              {bannerStyles.headline}
            </h2>
            <p className="text-sm max-w-3xl leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {assessment.triageRationale}
            </p>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Workflow classification only — not a medical diagnosis. Final clinical authority
              remains with the attending healthcare professional.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 shrink-0 min-w-[200px]">
            <div
              className="rounded-lg border p-3"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Blood Pressure
              </p>
              <p className="font-mono-tabular text-sm font-bold mt-0.5">{bpDisplay}</p>
            </div>
            <div
              className="rounded-lg border p-3"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Hemoglobin
              </p>
              <p className="font-mono-tabular text-sm font-bold mt-0.5">{hbDisplay}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Segmented Section Switcher (WAI-ARIA Tabs Pattern) */}
      <div
        role="tablist"
        aria-label="Clinical result views"
        onKeyDown={handleTabKeyDown}
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg border no-print"
        style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
      >
        {resultTabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`result-tab-${tab.id}`}
              role="tab"
              type="button"
              tabIndex={isSelected ? 0 : -1}
              aria-selected={isSelected}
              aria-controls={`result-panel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className="px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: isSelected ? 'var(--bg-surface)' : 'transparent',
                color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Checklist, Summary & Optional MaterniQ */}
      {activeTab === 'overview' && (
        <div
          id="result-panel-overview"
          role="tabpanel"
          aria-labelledby="result-tab-overview"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          <div className="lg:col-span-8 space-y-6">
            {/* Danger Sign Checklist */}
            <section
              className="rounded-xl border overflow-hidden"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div
                className="px-5 py-4 border-b flex items-center justify-between"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <h3 className="font-display text-base font-semibold">
                    Deterministic Danger Sign Checklist
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Click any row to inspect original evidence quote, applied rule, and Pass 2
                    verification output.
                  </p>
                </div>
                <span className="font-mono-tabular text-xs" style={{ color: 'var(--text-muted)' }}>
                  {assessment.findings.length} rules evaluated
                </span>
              </div>

              <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {assessment.findings.map((finding) => {
                  const isOpen = expandedRuleId === finding.ruleId;
                  const ver = verMap.get(finding.ruleId);
                  const detailsId = `finding-details-${finding.ruleId}`;
                  return (
                    <div key={finding.ruleId + finding.indicatorKey} className="p-4">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={detailsId}
                        onClick={() => setExpandedRuleId(isOpen ? null : finding.ruleId)}
                        className="w-full text-left flex items-start justify-between gap-4 cursor-pointer"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold">{finding.clinicalIndicator}</span>
                            <span className="font-mono-tabular text-xs" style={{ color: 'var(--text-muted)' }}>
                              {finding.ruleId}
                            </span>
                            {finding.measuredValue && (
                              <span className="font-mono-tabular text-xs font-medium" style={{ color: 'var(--accent-primary)' }}>
                                · {finding.measuredValue}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            <FindingStatusLabel status={finding.status} />
                            <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
                            <ProvenanceText source={finding.sourceDocument} />
                            <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
                            <span style={{ color: 'var(--text-muted)' }}>{finding.guidelineVersion}</span>
                          </div>
                        </div>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 shrink-0 mt-1" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4 shrink-0 mt-1" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                        )}
                      </button>

                      {isOpen && (
                        <div
                          id={detailsId}
                          className="mt-3 pt-3 border-t text-xs space-y-2"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <p>
                            <span className="font-semibold">Original Evidence Quote: </span>
                            <span style={{ color: 'var(--text-secondary)' }}>
                              {finding.originalQuote ? `"${finding.originalQuote}"` : 'No verbatim quote available'}
                            </span>
                          </p>
                          <p>
                            <span className="font-semibold">Guideline Reference: </span>
                            <span style={{ color: 'var(--text-secondary)' }}>
                              {finding.guidelineReference} ({finding.guidelineVersion})
                            </span>
                          </p>
                          <p>
                            <span className="font-semibold">Required Clinical Response: </span>
                            <span style={{ color: 'var(--text-secondary)' }}>
                              {finding.requiredResponse}
                            </span>
                          </p>
                          {ver && (
                            <p>
                              <span className="font-semibold">Pass 2 Verification Status: </span>
                              <span style={{ color: 'var(--accent-primary)' }}>
                                {ver.verification_status}
                              </span>{' '}
                              — {ver.explanation}
                            </p>
                          )}
                          {finding.uncertaintyNote && (
                            <p style={{ color: 'var(--status-review-fg)' }}>
                              <span className="font-semibold">Uncertainty / Review Note: </span>
                              {finding.uncertaintyNote}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column: Summary + Missing Info + MaterniQ Exploratory Analytics */}
          <div className="lg:col-span-4 space-y-6">
            <section
              className="rounded-xl border p-5 space-y-3"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold">Clinical Summary</h3>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex items-center gap-1 text-xs font-medium hover:underline cursor-pointer"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  <Copy className="w-3.5 h-3.5" />
                  {t(language, 'btnCopySummary')}
                </button>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {assessment.clinicalSummary}
              </p>
              {assessment.missingInformation.length > 0 && (
                <div
                  className="rounded-lg border p-3 text-xs space-y-1"
                  style={{
                    backgroundColor: 'var(--status-review-bg)',
                    borderColor: 'var(--triage-urgent-border)',
                    color: 'var(--status-review-fg)',
                  }}
                >
                  <p className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Missing / Unverified Data
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {assessment.missingInformation.map((m, idx) => (
                      <li key={idx}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* Optional MaterniQ Exploratory Analytics Card */}
            <section
              className="rounded-xl border p-5 space-y-3"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-secondary)' }} />
                  <h3 className="font-display text-sm font-semibold">
                    MaterniQ Exploratory Analytics
                  </h3>
                </div>
                <span className="text-[11px] font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  Exploratory ML
                </span>
              </div>

              {assessment.materniq.available ? (
                <>
                  <div>
                    <p className="text-sm font-semibold">{assessment.materniq.clusterLabel}</p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--accent-primary)' }}>
                      Profile: {assessment.materniq.exploratoryRiskTier}
                    </p>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Features used: {assessment.materniq.featureCoverage.join(' · ')}
                  </p>
                </>
              ) : (
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {assessment.materniq.clusterLabel}. Primary deterministic triage operates fully
                  without MaterniQ.
                </p>
              )}

              <div
                className="pt-2.5 border-t text-[11px] space-y-1"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <p>Model: {assessment.materniq.modelVersion}</p>
                <p>Provenance: {assessment.materniq.datasetProvenance}</p>
                <p className="font-medium">{assessment.materniq.disclaimer}</p>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: Dedicated Evidence & Explainability Panel */}
      {activeTab === 'evidence' && (
        <section
          id="result-panel-evidence"
          role="tabpanel"
          aria-labelledby="result-tab-evidence"
          className="rounded-xl border p-6 space-y-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-semibold">
                Independent Pass 2 Evidence Verification Audit
              </h3>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                Every active danger sign is independently checked for exact verbatim quotes against
                the original transcript or ANC card OCR. Pass 2 can never invent findings or
                upgrade severity.
              </p>
            </div>
            <ShieldCheck className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
          </div>

          {assessment.verifications.length === 0 ? (
            <p className="text-sm py-6" style={{ color: 'var(--text-secondary)' }}>
              No active danger-sign flags required Pass 2 evidence verification for this case.
            </p>
          ) : (
            <div className="space-y-3">
              {assessment.verifications.map((v, idx) => (
                <div
                  key={`${v.rule_id}-${idx}`}
                  className="rounded-xl border p-4 space-y-2"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--accent-primary)' }}>
                        {v.rule_id}
                      </span>
                      <span className="text-sm font-semibold">{v.flag.replace(/_/g, ' ')}</span>
                    </div>
                    <span
                      className="text-xs font-semibold"
                      style={{
                        color:
                          v.verification_status === 'supported'
                            ? 'var(--status-verified-fg)'
                            : 'var(--status-review-fg)',
                      }}
                    >
                      {v.verification_status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <span className="font-semibold">Exact Original Quote: </span>
                    {v.exact_original_quote ? `"${v.exact_original_quote}"` : 'None found'} (Source:{' '}
                    {v.source_type})
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <span className="font-semibold">Audit Explanation: </span>
                    {v.explanation}
                  </p>
                  {v.uncertainty && (
                    <p className="text-xs" style={{ color: 'var(--status-review-fg)' }}>
                      Uncertainty: {v.uncertainty}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Structured Hospital Referral Note + Create & Track */}
      {activeTab === 'referral' && (
        <section
          id="result-panel-referral"
          role="tabpanel"
          aria-labelledby="result-tab-referral"
          className="rounded-xl border p-6 space-y-6 print-surface"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--accent-primary)' }}>
                Structured Obstetric Handoff Document
              </p>
              <h3 className="font-display text-xl font-bold mt-0.5">Hospital Referral Note</h3>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                Distinguishes reported symptoms, extracted measurements, and clinician confirmations.
                Patient data is never auto-sent to external messaging apps.
              </p>
            </div>
            <TriageStatusLabel category={assessment.triageCategory} large />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Patient &amp; Gestational Context
              </p>
              <p className="font-semibold font-mono-tabular mt-0.5">
                {assessment.patientCode} · {assessment.patientName}
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Gestational Age:{' '}
                {assessment.gestationalAgeWeeks != null
                  ? `${assessment.gestationalAgeWeeks} weeks`
                  : 'Unconfirmed'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Referring Facility &amp; Worker
              </p>
              <p className="font-semibold mt-0.5">{assessment.facilityName}</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {assessment.workerName} · {new Date(assessment.createdAt).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 no-print">
            <div>
              <label htmlFor="dest-hospital" className="block text-xs font-medium mb-1.5">
                Receiving Destination Hospital
              </label>
              <select
                id="dest-hospital"
                value={destinationHospital}
                onChange={(e) => setDestinationHospital(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              >
                <option>Civil Hospital Ludhiana (CEmOC)</option>
                <option>Sub-Divisional Hospital Khanna</option>
                <option>District Hospital Sangrur (FRU)</option>
                <option>Government Medical College &amp; Hospital Patiala</option>
              </select>
            </div>
            <div>
              <label htmlFor="clinician-note" className="block text-xs font-medium mb-1.5">
                Clinician-Confirmed Pre-Referral Notes (Stabilization / Transport)
              </label>
              <input
                id="clinician-note"
                type="text"
                value={clinicianConfirmedNotes}
                onChange={(e) => setClinicianConfirmedNotes(e.target.value)}
                placeholder="e.g., 108 ambulance arranged; repeat BP confirmed 164/112"
                className="w-full px-3 py-2.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              />
            </div>
          </div>

          <div className="space-y-4 text-sm">
            <div>
              <p className="text-xs font-semibold mb-1">Reason for Referral</p>
              <p style={{ color: 'var(--text-secondary)' }}>{assessment.triageRationale}</p>
            </div>
            <div>
              <p className="text-xs font-semibold mb-1">Reported Symptoms (Voice / History)</p>
              <p style={{ color: 'var(--text-secondary)' }}>
                {assessment.voiceData?.normalizedEnglishTranscript || 'No voice symptoms reported.'}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold mb-1">Extracted Vital Signs</p>
              <p className="font-mono-tabular text-xs" style={{ color: 'var(--text-secondary)' }}>
                BP: {bpDisplay} · Hb: {hbDisplay} · Weight:{' '}
                {assessment.normalizedData.weightKg.value != null
                  ? `${assessment.normalizedData.weightKg.value} kg`
                  : 'Not recorded'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 no-print">
            {linkedReferral ? (
              <button
                type="button"
                onClick={() => navigate('referrals', { referralId: linkedReferral.id })}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
              >
                <Hospital className="w-4 h-4" />
                View Tracked Referral ({linkedReferral.status})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const created = createReferralFromAssessment(
                    assessment,
                    destinationHospital,
                    clinicianConfirmedNotes,
                  );
                  navigate('referrals', { referralId: created.id });
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
              >
                <FileText className="w-4 h-4" />
                {t(language, 'btnCreateReferral')}
              </button>
            )}

            <button
              type="button"
              onClick={handleCreateOrDownloadPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <Download className="w-4 h-4" />
              {t(language, 'btnDownloadPdf')}
            </button>
          </div>
        </section>
      )}

      {/* TAB 4: Original Audio Transcript & Uploaded ANC Card Review */}
      {activeTab === 'sources' && (
        <div
          id="result-panel-sources"
          role="tabpanel"
          aria-labelledby="result-tab-sources"
          className="grid grid-cols-1 lg:grid-cols-2 gap-6"
        >
          <section
            className="rounded-xl border p-5 space-y-3"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <h3 className="font-display text-base font-semibold">Original Voice Transcript</h3>
            {assessment.voiceData ? (
              <>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Language detected: {assessment.voiceData.languageDetected}
                </p>
                <div
                  className="rounded-lg border p-3.5 text-sm leading-relaxed"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                >
                  {assessment.voiceData.originalTranscript}
                </div>
                <p className="text-xs font-semibold pt-2">Normalized English Clinical Text</p>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {assessment.voiceData.normalizedEnglishTranscript}
                </p>
              </>
            ) : (
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                No voice recording attached to this assessment.
              </p>
            )}
          </section>

          <section
            className="rounded-xl border p-5 space-y-3"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <h3 className="font-display text-base font-semibold">Uploaded ANC Card Document</h3>
            {assessment.ancData?.imageUrls && assessment.ancData.imageUrls.length > 0 ? (
              <img
                src={assessment.ancData.imageUrls[0]}
                alt={`Handwritten ANC card for ${assessment.patientCode}`}
                referrerPolicy="no-referrer"
                className="w-full max-h-96 object-contain rounded-lg border"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
              />
            ) : (
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                No handwritten ANC card photograph uploaded for this assessment.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
