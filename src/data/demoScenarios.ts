import {
  DEFAULT_CLINICAL_RULES,
  evaluateClinicalRules,
  normalizeClinicalInputs,
  reconcileVerificationWithFindings,
} from '../clinical/rulesEngine';
import { computeMaterniQProfile } from '../clinical/materniq';
import type {
  ANCCardExtractionResult,
  AppNotification,
  AuditLogEntry,
  EvidenceVerificationItem,
  PatientRecord,
  ReferralRecord,
  TriageAssessmentRecord,
  VoiceExtractionResult,
} from '../types/clinical';

export const ASSET_HERO_CLINIC = '/src/assets/images/hero_maternal_clinic_1796849635568.jpg';
export const ASSET_ANC_SCENARIO_A = '/src/assets/images/anc_card_severe_htn_1796849635858.jpg';
export const ASSET_ANC_SCENARIO_B = '/src/assets/images/anc_card_reduced_fm_1796849635921.jpg';
export const ASSET_ANC_SCENARIO_C = '/src/assets/images/anc_card_incomplete_1796849636618.jpg';

export interface DemoScenarioBundle {
  id: 'scenario-a' | 'scenario-b' | 'scenario-c';
  title: string;
  subtitle: string;
  expectedOutcome: string;
  patient: {
    patientCode: string;
    displayName: string;
    age: number | null;
    gestationalAgeWeeks: number | null;
    gravidity: number | null;
    parity: number | null;
    village: string;
    facilityName: string;
    assignedWorkerName: string;
  };
  voice: VoiceExtractionResult;
  anc: ANCCardExtractionResult;
}

export const DEMO_SCENARIOS: DemoScenarioBundle[] = [
  {
    id: 'scenario-a',
    title: 'Scenario A — Severe Hypertension & Impending Eclampsia',
    subtitle: 'Fictional ANC-DEMO-104 · 34 wks GA · Hindi voice note + handwritten MCP card (BP 164/112)',
    expectedOutcome: 'EMERGENCY escalation (WHO-HTN-001, WHO-PRE-003)',
    patient: {
      patientCode: 'ANC-DEMO-104',
      displayName: 'Priya S. (Synthetic Demo)',
      age: 24,
      gestationalAgeWeeks: 34,
      gravidity: 2,
      parity: 1,
      village: 'Raikot Block, Village Talwandi',
      facilityName: 'PHC Raikot Rural',
      assignedWorkerName: 'Sunita Kaur (ANM)',
    },
    voice: {
      originalTranscript:
        'Namaste doctor sahab, patient ANC-DEMO-104 ko subah se bahut tez sar dard hai aur aankhon ke aage dhundla dikh raha hai. Pairon mein sujan bhi badh gayi hai. Koi bleeding ya daura nahi hua hai.',
      normalizedEnglishTranscript:
        'Patient ANC-DEMO-104 reports severe persistent headache since morning accompanied by blurred vision and worsening pedal edema. Explicitly denies vaginal bleeding or convulsions.',
      languageDetected: 'Hindi (Romanized)',
      durationSeconds: 18,
      reportedSymptoms: {
        severe_headache: true,
        visual_disturbances: true,
        vaginal_bleeding: false,
        reduced_fetal_movement: null,
        convulsions: false,
        severe_abdominal_pain: null,
        fever_or_infection: null,
        difficulty_breathing: null,
      },
      symptomQuotes: {
        severe_headache: 'subah se bahut tez sar dard hai',
        visual_disturbances: 'aankhon ke aage dhundla dikh raha hai',
        vaginal_bleeding: 'Koi bleeding ya daura nahi hua hai',
        convulsions: 'Koi bleeding ya daura nahi hua hai',
      },
      negatedSymptoms: ['vaginal_bleeding', 'convulsions'],
      uncertainStatements: [],
      aiMode: 'simulated_demo',
    },
    anc: {
      imageUrls: [ASSET_ANC_SCENARIO_A],
      blood_pressure: {
        systolic: 164,
        diastolic: 112,
        unit: 'mmHg',
        source_quote: 'BP: 164/112 mmHg',
        confidence: 0.96,
      },
      hemoglobin: {
        value: 9.8,
        unit: 'g/dL',
        source_quote: 'Hb: 9.8 g/dL',
        confidence: 0.94,
      },
      gestational_age_weeks: {
        value: 34,
        source_quote: 'GA: 34 weeks',
        confidence: 0.97,
      },
      weight_kg: {
        value: 64,
        source_quote: 'Wt: 64 kg',
        confidence: 0.93,
      },
      blood_sugar_mg_dl: {
        value: 108,
        source_quote: 'RBS 108 mg/dL (prior visit)',
        confidence: 0.85,
      },
      temperature_c: {
        value: 36.8,
        source_quote: null,
        confidence: 0.8,
      },
      medical_history: ['Urine Protein +', 'Pedal Edema ++', 'Iron + Folic Acid tablets given'],
      previous_complications: ['Mild gestational edema in first pregnancy'],
      recorded_symptoms: ['Severe headache, blurred vision since morning'],
      extraction_warnings: [],
      aiMode: 'simulated_demo',
    },
  },
  {
    id: 'scenario-b',
    title: 'Scenario B — Reduced Fetal Movement (Hindi / Punjabi Mixed)',
    subtitle: 'Fictional ANC-DEMO-209 · 36 wks GA · Mixed Hindi/Punjabi voice note + ANC card',
    expectedOutcome: 'URGENT same-day obstetric assessment (WHO-FM-006)',
    patient: {
      patientCode: 'ANC-DEMO-209',
      displayName: 'Harpreet K. (Synthetic Demo)',
      age: 29,
      gestationalAgeWeeks: 36,
      gravidity: 2,
      parity: 1,
      village: 'Khanna Block, Village Isru',
      facilityName: 'CHC Khanna Maternal Wing',
      assignedWorkerName: 'Manjit Kaur (ASHA)',
    },
    voice: {
      originalTranscript:
        'Patient keh rahi hai ke bachay ki movement kal shaam se kaafi kam ho gayi hai. Halka thakaan hai par koi bleeding, tez bukhar ya sar dard nahi hai.',
      normalizedEnglishTranscript:
        'Patient reports markedly reduced fetal movement since yesterday evening. Mild fatigue noted; denies vaginal bleeding, high fever, or severe headache.',
      languageDetected: 'Hindi/Punjabi mixed',
      durationSeconds: 15,
      reportedSymptoms: {
        severe_headache: false,
        visual_disturbances: false,
        vaginal_bleeding: false,
        reduced_fetal_movement: true,
        convulsions: false,
        severe_abdominal_pain: false,
        fever_or_infection: false,
        difficulty_breathing: false,
      },
      symptomQuotes: {
        reduced_fetal_movement: 'bachay ki movement kal shaam se kaafi kam ho gayi hai',
        vaginal_bleeding: 'koi bleeding, tez bukhar ya sar dard nahi hai',
        fever_or_infection: 'koi bleeding, tez bukhar ya sar dard nahi hai',
        severe_headache: 'koi bleeding, tez bukhar ya sar dard nahi hai',
      },
      negatedSymptoms: ['vaginal_bleeding', 'fever_or_infection', 'severe_headache'],
      uncertainStatements: [],
      aiMode: 'simulated_demo',
    },
    anc: {
      imageUrls: [ASSET_ANC_SCENARIO_B],
      blood_pressure: {
        systolic: 128,
        diastolic: 84,
        unit: 'mmHg',
        source_quote: 'BP: 128/84 mmHg',
        confidence: 0.95,
      },
      hemoglobin: {
        value: 10.6,
        unit: 'g/dL',
        source_quote: 'Hb: 10.6 g/dL',
        confidence: 0.94,
      },
      gestational_age_weeks: {
        value: 36,
        source_quote: '36 weeks',
        confidence: 0.97,
      },
      weight_kg: {
        value: 61,
        source_quote: '61 kg',
        confidence: 0.95,
      },
      blood_sugar_mg_dl: {
        value: 96,
        source_quote: null,
        confidence: 0.8,
      },
      temperature_c: {
        value: 36.7,
        source_quote: null,
        confidence: 0.8,
      },
      medical_history: ['Normal BP trend across 3 ANC visits'],
      previous_complications: [],
      recorded_symptoms: ['Reduced fetal movement since yesterday evening'],
      extraction_warnings: [],
      aiMode: 'simulated_demo',
    },
  },
  {
    id: 'scenario-c',
    title: 'Scenario C — Incomplete ANC Card & Unclear Audio',
    subtitle: 'Fictional ANC-DEMO-312 · ~28 wks? · Missing BP & Hb + noisy background audio',
    expectedOutcome: 'INSUFFICIENT INFORMATION — Human review & vitals capture required',
    patient: {
      patientCode: 'ANC-DEMO-312',
      displayName: 'Meena D. (Synthetic Demo)',
      age: 27,
      gestationalAgeWeeks: 28,
      gravidity: 2,
      parity: 1,
      village: 'Jagraon Block, Village Sidhwan Bet',
      facilityName: 'Sub-Center Sidhwan Bet',
      assignedWorkerName: 'Rekha Devi (ASHA)',
    },
    voice: {
      originalTranscript:
        '[Background clinic noise] Patient aayi hai checkup ke liye... shayad pichle hafte BP check nahi hua tha... [inaudible segment]... bol rahi hai thodi kamzori lagti hai.',
      normalizedEnglishTranscript:
        'Patient arrived for checkup; blood pressure may not have been checked last week; audio partially inaudible; reports mild generalized weakness.',
      languageDetected: 'Hindi (Low Clarity)',
      durationSeconds: 12,
      reportedSymptoms: {
        severe_headache: null,
        visual_disturbances: null,
        vaginal_bleeding: null,
        reduced_fetal_movement: null,
        convulsions: null,
        severe_abdominal_pain: null,
        fever_or_infection: null,
        difficulty_breathing: null,
      },
      symptomQuotes: {},
      negatedSymptoms: [],
      uncertainStatements: [
        'Audio contains inaudible segment; danger sign screening incomplete.',
        'Patient mentions weakness without confirmed hemoglobin measurement.',
      ],
      aiMode: 'simulated_demo',
    },
    anc: {
      imageUrls: [ASSET_ANC_SCENARIO_C],
      blood_pressure: {
        systolic: null,
        diastolic: null,
        unit: 'mmHg',
        source_quote: 'BP: ___ / ___ (blank)',
        confidence: 0,
      },
      hemoglobin: {
        value: null,
        unit: 'g/dL',
        source_quote: 'Hb: not done',
        confidence: 0,
      },
      gestational_age_weeks: {
        value: 28,
        source_quote: 'GA: ~28 wks?',
        confidence: 0.52,
      },
      weight_kg: {
        value: 55,
        source_quote: 'Wt: 55 kg',
        confidence: 0.91,
      },
      blood_sugar_mg_dl: {
        value: null,
        source_quote: null,
        confidence: 0,
      },
      temperature_c: {
        value: null,
        source_quote: null,
        confidence: 0,
      },
      medical_history: ['Gravida 2, Para 1'],
      previous_complications: [],
      recorded_symptoms: [],
      extraction_warnings: [
        'Blood pressure field is blank on uploaded ANC card.',
        'Hemoglobin is explicitly marked "not done".',
        'Gestational age ("~28 wks?") has low certainty (52%) and requires clinician confirmation.',
      ],
      aiMode: 'simulated_demo',
    },
  },
];

function buildSeededAssessment(
  scenario: DemoScenarioBundle,
  id: string,
  patientId: string,
  hoursAgo: number,
): TriageAssessmentRecord {
  const created = new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString();
  const normalized = normalizeClinicalInputs({
    patientGestationalAgeWeeks: scenario.patient.gestationalAgeWeeks,
    voiceData: scenario.voice,
    ancData: scenario.anc,
  });
  const evalOut = evaluateClinicalRules(normalized, DEFAULT_CLINICAL_RULES);
  const verifications: EvidenceVerificationItem[] = evalOut.findings
    .filter((f) => f.status === 'verified' || f.status === 'requires_human_review')
    .map((f) => ({
      rule_id: f.ruleId,
      flag: f.indicatorKey,
      evidence_found: Boolean(f.originalQuote),
      exact_original_quote: f.originalQuote,
      source_type:
        f.sourceDocument === 'voice_recording'
          ? 'voice'
          : f.sourceDocument === 'anc_card'
            ? 'anc_card'
            : f.sourceDocument === 'manual_entry'
              ? 'manual'
              : 'none',
      explanation: f.originalQuote
        ? `Exact evidence confirmed in ${f.sourceDocument.replace('_', ' ')}: "${f.originalQuote}".`
        : 'Measurement or symptom requires manual confirmation.',
      verification_status: f.status === 'verified' ? 'supported' : 'needs_human_review',
      uncertainty: f.uncertaintyNote,
    }));

  const reconciled = reconcileVerificationWithFindings(
    evalOut,
    verifications,
    normalized.missingCoreFields,
  );
  const materniq = computeMaterniQProfile({
    age: scenario.patient.age,
    normalized,
    enabled: true,
  });

  const activeFlags = reconciled.findings.filter(
    (f) => f.status === 'verified' || f.status === 'requires_human_review',
  );
  const summary =
    activeFlags.length > 0
      ? `${scenario.patient.patientCode} (${scenario.patient.gestationalAgeWeeks ?? 'Unknown'} wks GA, ${scenario.patient.facilityName}): ${reconciled.triageCategory} workflow classification. Flagged indicators: ${activeFlags
          .map((f) => `${f.clinicalIndicator} (${f.measuredValue ?? 'reported'})`)
          .join('; ')}. ${reconciled.triageRationale}`
      : `${scenario.patient.patientCode} (${scenario.patient.gestationalAgeWeeks ?? 'Unknown'} wks GA, ${scenario.patient.facilityName}): ${reconciled.triageCategory}. ${reconciled.triageRationale}`;

  return {
    id,
    patientId,
    patientCode: scenario.patient.patientCode,
    patientName: scenario.patient.displayName,
    gestationalAgeWeeks: normalized.gestationalAgeWeeks.value,
    facilityName: scenario.patient.facilityName,
    workerName: scenario.patient.assignedWorkerName,
    assessmentDate: created.slice(0, 10),
    createdAt: created,
    updatedAt: created,
    status: reconciled.requiresHumanReview ? 'completed' : 'reviewed',
    aiMode: 'simulated_demo',
    triageCategory: reconciled.triageCategory,
    triageRationale: reconciled.triageRationale,
    voiceData: scenario.voice,
    ancData: scenario.anc,
    normalizedData: normalized,
    findings: reconciled.findings,
    verifications,
    materniq,
    clinicalSummary: summary,
    missingInformation: normalized.missingCoreFields,
    requiresHumanReview: reconciled.requiresHumanReview,
    isDemoData: true,
  };
}

export function createInitialDemoState(): {
  patients: PatientRecord[];
  assessments: TriageAssessmentRecord[];
  referrals: ReferralRecord[];
  auditLogs: AuditLogEntry[];
  notifications: AppNotification[];
} {
  const now = Date.now();
  const iso = (hAgo: number) => new Date(now - hAgo * 3600 * 1000).toISOString();

  const a1 = buildSeededAssessment(DEMO_SCENARIOS[0], 'asmt-demo-104', 'pat-demo-104', 1.5);
  const a2 = buildSeededAssessment(DEMO_SCENARIOS[1], 'asmt-demo-209', 'pat-demo-209', 4.2);
  const a3 = buildSeededAssessment(DEMO_SCENARIOS[2], 'asmt-demo-312', 'pat-demo-312', 7.0);

  // Add a 4th synthetic routine patient so Analytics charts reflect all 4 triage categories
  const routineAnc: ANCCardExtractionResult = {
    imageUrls: [],
    blood_pressure: { systolic: 116, diastolic: 74, unit: 'mmHg', source_quote: 'BP 116/74 mmHg', confidence: 0.96 },
    hemoglobin: { value: 11.4, unit: 'g/dL', source_quote: 'Hb 11.4 g/dL', confidence: 0.95 },
    gestational_age_weeks: { value: 26, source_quote: 'GA 26 weeks', confidence: 0.96 },
    weight_kg: { value: 58, source_quote: 'Wt 58 kg', confidence: 0.95 },
    blood_sugar_mg_dl: { value: 92, source_quote: 'RBS 92 mg/dL', confidence: 0.92 },
    temperature_c: { value: 36.6, source_quote: '36.6 C', confidence: 0.94 },
    medical_history: ['Tetanus toxoid complete', 'Regular IFA adherence'],
    previous_complications: [],
    recorded_symptoms: [],
    extraction_warnings: [],
    aiMode: 'simulated_demo',
  };
  const routineVoice: VoiceExtractionResult = {
    originalTranscript:
      'Patient ANC-DEMO-418 routine ANC visit. Bachay ki movement normal hai, koi sar dard, bleeding ya bukhar nahi hai.',
    normalizedEnglishTranscript:
      'Routine antenatal checkup. Normal fetal movement reported. Explicitly denies headache, vaginal bleeding, or fever.',
    languageDetected: 'English/Hindi mixed',
    durationSeconds: 11,
    reportedSymptoms: {
      severe_headache: false,
      visual_disturbances: false,
      vaginal_bleeding: false,
      reduced_fetal_movement: false,
      convulsions: false,
      severe_abdominal_pain: false,
      fever_or_infection: false,
      difficulty_breathing: false,
    },
    symptomQuotes: {
      severe_headache: 'koi sar dard, bleeding ya bukhar nahi hai',
      vaginal_bleeding: 'koi sar dard, bleeding ya bukhar nahi hai',
      fever_or_infection: 'koi sar dard, bleeding ya bukhar nahi hai',
      reduced_fetal_movement: 'Bachay ki movement normal hai',
    },
    negatedSymptoms: ['severe_headache', 'vaginal_bleeding', 'fever_or_infection', 'reduced_fetal_movement'],
    uncertainStatements: [],
    aiMode: 'simulated_demo',
  };
  const routineScenario: DemoScenarioBundle = {
    id: 'scenario-c',
    title: 'Routine Antenatal Checkup',
    subtitle: 'ANC-DEMO-418',
    expectedOutcome: 'ROUTINE',
    patient: {
      patientCode: 'ANC-DEMO-418',
      displayName: 'Gurpreet B. (Synthetic Demo)',
      age: 26,
      gestationalAgeWeeks: 26,
      gravidity: 1,
      parity: 0,
      village: 'Samrala Block, Village Ghulal',
      facilityName: 'PHC Raikot Rural',
      assignedWorkerName: 'Sunita Kaur (ANM)',
    },
    voice: routineVoice,
    anc: routineAnc,
  };
  const a4 = buildSeededAssessment(routineScenario, 'asmt-demo-418', 'pat-demo-418', 26);

  const patients: PatientRecord[] = [
    {
      id: 'pat-demo-104',
      ...DEMO_SCENARIOS[0].patient,
      latestTriageCategory: a1.triageCategory,
      createdAt: iso(48),
      updatedAt: a1.updatedAt,
      isDemoData: true,
    },
    {
      id: 'pat-demo-209',
      ...DEMO_SCENARIOS[1].patient,
      latestTriageCategory: a2.triageCategory,
      createdAt: iso(72),
      updatedAt: a2.updatedAt,
      isDemoData: true,
    },
    {
      id: 'pat-demo-312',
      ...DEMO_SCENARIOS[2].patient,
      latestTriageCategory: a3.triageCategory,
      createdAt: iso(30),
      updatedAt: a3.updatedAt,
      isDemoData: true,
    },
    {
      id: 'pat-demo-418',
      ...routineScenario.patient,
      latestTriageCategory: a4.triageCategory,
      createdAt: iso(96),
      updatedAt: a4.updatedAt,
      isDemoData: true,
    },
  ];

  const referrals: ReferralRecord[] = [
    {
      id: 'ref-demo-104',
      assessmentId: a1.id,
      patientId: 'pat-demo-104',
      patientCode: 'ANC-DEMO-104',
      patientName: 'Priya S. (Synthetic Demo)',
      gestationalAgeWeeks: 34,
      referringFacility: 'PHC Raikot Rural',
      destinationHospital: 'Civil Hospital Ludhiana (CEmOC)',
      triageCategory: 'EMERGENCY',
      status: 'Hospital acknowledged',
      reasonForReferral:
        'Severe hypertension (164/112 mmHg) with severe headache and blurred vision at 34 weeks gestation (WHO-HTN-001, WHO-PRE-003).',
      presentingComplaints:
        'Severe persistent headache since morning with blurred vision and pedal edema ++.',
      relevantHistory: 'G2P1 · Urine Protein + · Moderate anemia (Hb 9.8 g/dL).',
      vitalSignsSummary: 'BP 164/112 mmHg (ANC card, 96% conf) · Hb 9.8 g/dL · Weight 64 kg · GA 34 wks',
      dangerSignsSummary: [
        'Severe Hypertension (WHO-HTN-001) — Verified',
        'Severe Headache with Visual Disturbances (WHO-PRE-003) — Verified',
        'Moderate Maternal Anemia (MOHFW-ANM-011) — Verified',
      ],
      supportingEvidenceSummary: [
        'ANC Card OCR: "BP: 164/112 mmHg"',
        'Voice Note (Hindi): "subah se bahut tez sar dard hai" / "aankhon ke aage dhundla dikh raha hai"',
      ],
      clinicianConfirmedNotes: '108 ambulance dispatched; patient positioned in left lateral tilt.',
      responsibleWorker: 'Sunita Kaur (ANM)',
      acknowledgedBy: 'Dr. R. Malhotra (Obstetric Duty MO)',
      followUpNotes: 'Labor room obstetric team notified for MgSO4 & labetalol readiness.',
      createdAt: iso(1.3),
      updatedAt: iso(0.6),
      isDemoData: true,
      events: [
        {
          id: 'ev-1',
          referralId: 'ref-demo-104',
          fromStatus: 'Created',
          toStatus: 'Referred',
          actorName: 'Sunita Kaur (ANM)',
          actorRole: 'ANM / Nurse',
          note: 'Emergency referral generated after verified WHO-HTN-001 & WHO-PRE-003 findings.',
          timestamp: iso(1.3),
        },
        {
          id: 'ev-2',
          referralId: 'ref-demo-104',
          fromStatus: 'Referred',
          toStatus: 'Hospital acknowledged',
          actorName: 'Dr. R. Malhotra',
          actorRole: 'Medical Officer',
          note: 'Emergency obstetric bay prepared at Civil Hospital Ludhiana.',
          timestamp: iso(0.6),
        },
      ],
    },
    {
      id: 'ref-demo-209',
      assessmentId: a2.id,
      patientId: 'pat-demo-209',
      patientCode: 'ANC-DEMO-209',
      patientName: 'Harpreet K. (Synthetic Demo)',
      gestationalAgeWeeks: 36,
      referringFacility: 'CHC Khanna Maternal Wing',
      destinationHospital: 'Sub-Divisional Hospital Khanna',
      triageCategory: 'URGENT',
      status: 'Assessment completed',
      reasonForReferral:
        'Reduced fetal movement reported since previous evening at 36 weeks gestation (WHO-FM-006).',
      presentingComplaints: 'Decreased fetal movement x 24 hours; no bleeding or hypertension.',
      relevantHistory: 'G2P1 · Normal antenatal BP trend.',
      vitalSignsSummary: 'BP 128/84 mmHg · Hb 10.6 g/dL · Weight 61 kg · GA 36 wks',
      dangerSignsSummary: ['Reduced or Absent Fetal Movement (WHO-FM-006) — Verified'],
      supportingEvidenceSummary: [
        'Voice Note (Hindi/Punjabi): "bachay ki movement kal shaam se kaafi kam ho gayi hai"',
        'ANC Card OCR: "Reduced fetal movement since yesterday evening"',
      ],
      clinicianConfirmedNotes: 'Same-day NST and Doppler completed.',
      responsibleWorker: 'Manjit Kaur (ASHA)',
      acknowledgedBy: 'Dr. S. Gill (MO)',
      followUpNotes: 'Reactive NST confirmed; advised daily kick count monitoring & 48h review.',
      createdAt: iso(4.0),
      updatedAt: iso(2.0),
      isDemoData: true,
      events: [
        {
          id: 'ev-3',
          referralId: 'ref-demo-209',
          fromStatus: 'Created',
          toStatus: 'Referred',
          actorName: 'Manjit Kaur (ASHA)',
          actorRole: 'ASHA Worker',
          note: 'Urgent same-day obstetric referral created.',
          timestamp: iso(4.0),
        },
        {
          id: 'ev-4',
          referralId: 'ref-demo-209',
          fromStatus: 'Referred',
          toStatus: 'Patient received',
          actorName: 'Dr. S. Gill',
          actorRole: 'Medical Officer',
          note: 'Patient arrived at SDH Khanna antenatal triage.',
          timestamp: iso(3.1),
        },
        {
          id: 'ev-5',
          referralId: 'ref-demo-209',
          fromStatus: 'Patient received',
          toStatus: 'Assessment completed',
          actorName: 'Dr. S. Gill',
          actorRole: 'Medical Officer',
          note: 'FHR 142 bpm, reactive NST. Discharged with kick-count chart.',
          timestamp: iso(2.0),
        },
      ],
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'aud-1',
      timestamp: iso(1.5),
      actorName: 'Sunita Kaur (ANM)',
      actorRole: 'ANM / Nurse',
      action: 'TRIAGE_COMPLETED',
      resourceType: 'assessment',
      resourceId: a1.id,
      summary: 'Completed multimodal triage for ANC-DEMO-104 -> EMERGENCY (WHO-HTN-001, WHO-PRE-003).',
    },
    {
      id: 'aud-2',
      timestamp: iso(0.6),
      actorName: 'Dr. R. Malhotra',
      actorRole: 'Medical Officer',
      action: 'REFERRAL_ACKNOWLEDGED',
      resourceType: 'referral',
      resourceId: 'ref-demo-104',
      summary: 'Civil Hospital Ludhiana acknowledged emergency referral for ANC-DEMO-104.',
    },
    {
      id: 'aud-3',
      timestamp: iso(7.0),
      actorName: 'Rekha Devi (ASHA)',
      actorRole: 'ASHA Worker',
      action: 'HUMAN_REVIEW_FLAGGED',
      resourceType: 'assessment',
      resourceId: a3.id,
      summary: 'ANC-DEMO-312 classified INSUFFICIENT_INFORMATION due to missing BP and Hb.',
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: 'notif-1',
      title: 'Emergency Escalation — ANC-DEMO-104',
      message:
        'Severe hypertension (164/112 mmHg) with blurred vision verified. Civil Hospital Ludhiana acknowledged transfer.',
      severity: 'emergency',
      timestamp: iso(0.6),
      read: false,
      targetRoute: 'results',
      targetId: a1.id,
    },
    {
      id: 'notif-2',
      title: 'Human Review Needed — ANC-DEMO-312',
      message:
        'Blood pressure and hemoglobin missing from ANC card; audio unclear. Manual vital signs capture required.',
      severity: 'urgent',
      timestamp: iso(6.9),
      read: false,
      targetRoute: 'results',
      targetId: a3.id,
    },
    {
      id: 'notif-3',
      title: 'Referral Completed — ANC-DEMO-209',
      message:
        'SDH Khanna completed fetal well-being assessment for reduced fetal movement. 48-hour follow-up scheduled.',
      severity: 'info',
      timestamp: iso(2.0),
      read: true,
      targetRoute: 'referrals',
      targetId: 'ref-demo-209',
    },
  ];

  return {
    patients,
    assessments: [a1, a2, a3, a4],
    referrals,
    auditLogs,
    notifications,
  };
}

/**
 * Generates a real playable short synthetic WAV audio URL (gentle clinical chime/tone)
 * so demo scenarios have an interactive HTML5 audio player even without external audio assets.
 */
export function createDemoWavDataUrl(durationSec = 3.5, baseFreq = 260): string {
  const sampleRate = 8000;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    // Soft speech-cadence modulated tone so audio waveform/playback is gentle & realistic
    const env = Math.sin(Math.PI * (t / durationSec)) * (0.4 + 0.6 * Math.abs(Math.sin(t * 4.5)));
    const sample =
      0.16 *
      env *
      (Math.sin(2 * Math.PI * baseFreq * t) + 0.45 * Math.sin(2 * Math.PI * (baseFreq * 1.48) * t));
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true);
  }

  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}
