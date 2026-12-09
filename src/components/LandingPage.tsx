import { useState } from 'react';
import {
  ArrowRight,
  AudioLines,
  CheckCircle2,
  FileImage,
  FileText,
  Scale,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSET_HERO_CLINIC, DEMO_SCENARIOS } from '../data/demoScenarios';
import { t } from '../i18n/translations';

export function LandingPage() {
  const { navigate, enterDemoMode, language } = useApp();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      {/* Strict 3-Zone Top Bar Contract */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 92%, transparent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            {t(language, 'brandName')}
          </button>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            <a href="#problem" className="hover:underline whitespace-nowrap shrink-0">
              Problem
            </a>
            <a href="#pipeline" className="hover:underline whitespace-nowrap shrink-0">
              Pipeline
            </a>
            <a href="#safety" className="hover:underline whitespace-nowrap shrink-0">
              Clinical Safety
            </a>
            <a href="#scenarios" className="hover:underline whitespace-nowrap shrink-0">
              Demo Cases
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => enterDemoMode('ANM / Nurse')}
              className="px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              {t(language, 'launchDemo')}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1">
        {/* Hero Split — items-stretch for balanced height */}
        <section className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p
                className="text-sm font-medium mb-4"
                style={{ color: 'var(--accent-primary)' }}
              >
                Maternal &amp; Child Health · Multimodal Clinical Decision Support
              </p>
              <h1
                className="font-display font-bold tracking-tight text-balance leading-[1.1] mb-6"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
              >
                From frontline observations to faster, safer maternal care.
              </h1>
              <p
                className="text-base lg:text-lg leading-relaxed max-w-xl mb-8"
                style={{ color: 'var(--text-secondary)' }}
              >
                Convert Hindi, Punjabi, and English voice notes alongside photographed handwritten
                antenatal care (ANC) cards into verified, evidence-backed hospital referrals—governed
                by deterministic WHO and MoHFW clinical rules.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => enterDemoMode('ANM / Nurse')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-fg)',
                  }}
                >
                  {t(language, 'launchDemo')}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('login')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {t(language, 'signIn')} / Role Access
                </button>
              </div>

              <div
                className="mt-10 pt-6 border-t grid grid-cols-3 gap-6"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <p className="font-mono-tabular text-2xl font-semibold">3</p>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                    Languages: EN, हिन्दी, ਪੰਜਾਬੀ
                  </p>
                </div>
                <div>
                  <p className="font-mono-tabular text-2xl font-semibold">11</p>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                    Versioned WHO / MoHFW Rules
                  </p>
                </div>
                <div>
                  <p className="font-mono-tabular text-2xl font-semibold">2-Pass</p>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                    Exact Quote Evidence Audit
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div
                className="h-full min-h-[340px] lg:min-h-[460px] rounded-2xl overflow-hidden border relative"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                {!heroImgFailed ? (
                  <img
                    src={ASSET_HERO_CLINIC}
                    alt="Community nurse reviewing an antenatal maternal record on a tablet with an expectant mother at a primary health center"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                    <Stethoscope className="w-12 h-12 mb-3" style={{ color: 'var(--accent-primary)' }} />
                    <p className="font-display font-semibold">Primary Health Center Maternal Triage</p>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 p-6 pt-12 bg-gradient-to-t from-slate-950/92 via-slate-950/65 to-transparent text-white">
                  <p className="text-xs font-medium text-slate-200">
                    Frontline Decision Support · ASHA Workers · ANMs · Medical Officers
                  </p>
                  <p className="text-sm mt-1 text-white/95 max-w-md">
                    Every extracted blood pressure reading and reported symptom stays anchored to
                    its original voice transcript or handwritten ANC card line.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Problem Statement */}
        <section
          id="problem"
          className="border-t py-16 lg:py-20"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight mb-3">
                Closing the rural maternal referral gap
              </h2>
              <p className="text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Critical antenatal danger signs are routinely buried inside mixed-language voice
                notes and worn handwritten Mother &amp; Child Protection cards. Receiving obstetric
                teams need structured facts in seconds, not unstructured fragments.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="pt-4 border-t" style={{ borderColor: 'var(--border-strong)' }}>
                <p className="font-mono-tabular text-xs font-medium mb-2" style={{ color: 'var(--accent-primary)' }}>
                  01. Unstructured Frontline Inputs
                </p>
                <h3 className="font-display text-lg font-semibold mb-2">
                  Multilingual voice &amp; handwritten cards
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  ASHA workers and ANMs capture observations in Hindi, Punjabi, and English alongside
                  handwritten blood pressure, hemoglobin, and gestational age notes.
                </p>
              </div>
              <div className="pt-4 border-t" style={{ borderColor: 'var(--border-strong)' }}>
                <p className="font-mono-tabular text-xs font-medium mb-2" style={{ color: 'var(--accent-primary)' }}>
                  02. Safe Clinical Escalation
                </p>
                <h3 className="font-display text-lg font-semibold mb-2">
                  Deterministic rules, never black-box guessing
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  An independent rules engine evaluates WHO and MoHFW thresholds directly. Missing
                  vitals are never treated as negative findings, and uncertain OCR is flagged for
                  clinician confirmation.
                </p>
              </div>
              <div className="pt-4 border-t" style={{ borderColor: 'var(--border-strong)' }}>
                <p className="font-mono-tabular text-xs font-medium mb-2" style={{ color: 'var(--accent-primary)' }}>
                  03. Closed-Loop Hospital Handoff
                </p>
                <h3 className="font-display text-lg font-semibold mb-2">
                  Printable referral notes &amp; acknowledgement
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Generate structured PDF referral documents distinguishing reported symptoms,
                  extracted measurements, and clinician confirmations—tracked through hospital
                  receipt.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 6-Stage Architecture Pipeline */}
        <section id="pipeline" className="max-w-7xl mx-auto px-6 py-16 lg:py-20">
          <div className="max-w-2xl mb-12">
            <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight mb-3">
              Six-stage verifiable clinical triage pipeline
            </h2>
            <p className="text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Multimodal extraction is strictly separated from clinical rule evaluation and checked
              by an independent second verification pass.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                num: '01',
                icon: AudioLines,
                title: 'Multilingual Audio Processing',
                desc: 'Transcribes Hindi, Punjabi, English, and mixed speech while preserving original quotes, negations, and uncertainty.',
              },
              {
                num: '02',
                icon: FileImage,
                title: 'Handwritten ANC Card OCR',
                desc: 'Extracts BP, hemoglobin, gestational age, weight, and symptoms with calibrated confidence scores and null-on-unreadable safety.',
              },
              {
                num: '03',
                icon: Scale,
                title: 'Provenance Normalization',
                desc: 'Standardizes clinical units while tracking whether each value came from voice, ANC card, manual confirmation, or uncertain inference.',
              },
              {
                num: '04',
                icon: ShieldCheck,
                title: 'Deterministic Rules Engine',
                desc: 'Evaluates versioned WHO IMPAC & MoHFW maternal danger signs independently of LLMs. Highest severity always governs escalation.',
              },
              {
                num: '05',
                icon: CheckCircle2,
                title: 'Independent Evidence Verification',
                desc: 'A second verification pass audits every rule flag against verbatim source quotes; unsupported items route to human review.',
              },
              {
                num: '06',
                icon: FileText,
                title: 'Hospital Referral & Tracking',
                desc: 'Produces transparent triage categories, MaterniQ exploratory analytics, PDF referral notes, and hospital acknowledgement trails.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.num}
                  className="rounded-xl border p-6"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between mb-4">
                    <span
                      className="font-mono-tabular text-xs font-semibold"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      Stage {item.num}
                    </span>
                    <Icon className="w-5 h-5" style={{ color: 'var(--text-muted)' }} />
                  </div>
                  <h3 className="font-display text-base font-semibold mb-2">{item.title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Clinical Safety Principles + Interactive Demo Scenarios */}
        <section
          id="scenarios"
          className="border-t py-16 lg:py-20"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div className="max-w-2xl">
                <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight mb-2">
                  Try interactive synthetic clinical scenarios
                </h2>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Test the full 5-step triage workflow immediately with synthetic handwritten ANC
                  cards and multilingual voice notes—no external API keys required.
                </p>
              </div>
              <button
                type="button"
                onClick={() => enterDemoMode('ANM / Nurse')}
                className="text-sm font-medium hover:underline whitespace-nowrap self-start md:self-auto cursor-pointer"
                style={{ color: 'var(--accent-primary)' }}
              >
                Open full dashboard →
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {DEMO_SCENARIOS.map((sc) => (
                <div
                  key={sc.id}
                  className="rounded-xl border p-6 flex flex-col justify-between"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div>
                    <p
                      className="text-xs font-medium mb-2"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Fictional Demo Case · {sc.patient.patientCode}
                    </p>
                    <h3 className="font-display text-lg font-semibold mb-2">{sc.title}</h3>
                    <p className="text-sm leading-relaxed mb-4" style={{ color: 'var(--text-secondary)' }}>
                      {sc.subtitle}
                    </p>
                    <p
                      className="text-xs font-medium pt-3 border-t"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      Expected workflow: {sc.expectedOutcome}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('new-assessment', { presetScenario: sc.id })}
                    className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    Run this scenario
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div
              id="safety"
              className="mt-12 rounded-xl border p-6"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <h3 className="font-display text-base font-semibold mb-2">
                Clinical Safety &amp; Governance Boundary
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Seeva Buddy is a decision-support and referral documentation
                prototype built for demonstration with synthetic patient records. It does not claim
                regulatory certification or replace examination by a qualified Medical Officer.
                Optional MaterniQ unsupervised clustering is strictly labeled as exploratory
                analytics and can never override acute maternal emergency rules.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer
        className="border-t py-8"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
      >
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs" style={{ color: 'var(--text-muted)' }}>
          <p>Seeva Buddy · Maternal Emergency Triage &amp; Referral Platform</p>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => navigate('login')} className="hover:underline cursor-pointer">
              Sign In
            </button>
            <button type="button" onClick={() => navigate('register')} className="hover:underline cursor-pointer">
              Register Facility
            </button>
            <button type="button" onClick={() => enterDemoMode('ANM / Nurse')} className="hover:underline cursor-pointer">
              Demo Workspace
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
