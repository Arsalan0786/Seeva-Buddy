import type {
  ANCCardExtractionResult,
  ClinicalRuleDefinition,
  DangerSignFinding,
  DataSourceProvenance,
  EvidenceVerificationItem,
  NormalizedClinicalData,
  ProvenanceField,
  TriageCategory,
  VoiceExtractionResult,
} from '../types/clinical';

/**
 * Authoritative Versioned Clinical Ruleset
 * Grounded in:
 * - WHO Recommendations on Antenatal Care for a Positive Pregnancy Experience (2016 / 2023 updates)
 * - WHO Managing Complications in Pregnancy and Childbirth (IMPAC, 2nd Ed.)
 * - Indian MoHFW Mother & Child Protection (MCP) Card & LaQshya / DAKSHATA Maternal Danger Sign Protocols
 * - MoHFW Anaemia Mukt Bharat (AMB) Clinical Hemoglobin Thresholds
 *
 * NOTE: Clinical thresholds must be reviewed and approved by qualified medical officers
 * before real-world deployment. Never hardcode thresholds inside UI components or LLM prompts.
 */
export const DEFAULT_CLINICAL_RULES: ClinicalRuleDefinition[] = [
  {
    ruleId: 'WHO-HTN-001',
    indicatorKey: 'severe_hypertension',
    clinicalIndicator: 'Severe Hypertension',
    thresholdDescription: 'Systolic BP >= 160 mmHg or Diastolic BP >= 110 mmHg',
    gestationalContext: 'Any gestational age (critical >= 20 weeks for severe pre-eclampsia)',
    sourceGuideline: 'WHO IMPAC / MoHFW Gestational Hypertension Protocol',
    guidelineVersion: 'WHO-IMPAC-2e / MoHFW-2023.1',
    severity: 'EMERGENCY',
    requiredResponse:
      'Initiate immediate emergency referral to FRU / District Hospital per approved severe pre-eclampsia protocol. Repeat BP in 15 minutes without delaying stabilization.',
    enabled: true,
  },
  {
    ruleId: 'WHO-HTN-002',
    indicatorKey: 'elevated_blood_pressure',
    clinicalIndicator: 'Elevated Blood Pressure (Non-Severe Hypertension)',
    thresholdDescription: 'Systolic BP 140–159 mmHg or Diastolic BP 90–109 mmHg',
    gestationalContext: 'All pregnancies; heightened surveillance >= 20 weeks GA',
    sourceGuideline: 'WHO ANC Recommendations / MoHFW MCP Card Guidance',
    guidelineVersion: 'WHO-ANC-2023 / MoHFW-2023.1',
    severity: 'URGENT',
    requiredResponse:
      'Prompt medical officer evaluation for urine protein testing, repeat BP confirmation, and pre-eclampsia workup.',
    enabled: true,
  },
  {
    ruleId: 'WHO-PRE-003',
    indicatorKey: 'severe_headache_visual_disturbance',
    clinicalIndicator: 'Severe Headache with Visual Disturbances',
    thresholdDescription:
      'Severe persistent headache accompanied by blurred vision, flashing lights, or elevated BP (>= 140/90)',
    gestationalContext: '>= 20 weeks gestation (or postpartum)',
    sourceGuideline: 'WHO IMPAC Impending Eclampsia Danger Signs',
    guidelineVersion: 'WHO-IMPAC-2e',
    severity: 'EMERGENCY',
    requiredResponse:
      'Immediate emergency obstetric escalation for impending eclampsia assessment and antihypertensive/MgSO4 readiness per protocol.',
    enabled: true,
  },
  {
    ruleId: 'WHO-ECL-004',
    indicatorKey: 'convulsions',
    clinicalIndicator: 'Convulsions / Seizures',
    thresholdDescription: 'Any reported or observed seizure / fit during pregnancy',
    gestationalContext: 'Any gestational age',
    sourceGuideline: 'WHO IMPAC Eclampsia Emergency Protocol / MoHFW DAKSHATA',
    guidelineVersion: 'WHO-IMPAC-2e / DAKSHATA-2022',
    severity: 'EMERGENCY',
    requiredResponse:
      'Immediate emergency life-support positioning, airway protection, and urgent transfer to CEmOC facility per eclampsia protocol.',
    enabled: true,
  },
  {
    ruleId: 'WHO-BLEED-005',
    indicatorKey: 'vaginal_bleeding',
    clinicalIndicator: 'Vaginal Bleeding During Pregnancy',
    thresholdDescription: 'Any reported or observed vaginal bleeding during pregnancy',
    gestationalContext: 'Any gestational age (APH critical >= 20 weeks)',
    sourceGuideline: 'WHO IMPAC Antepartum Hemorrhage / MoHFW MCP Danger Signs',
    guidelineVersion: 'WHO-IMPAC-2e / MoHFW-2023.1',
    severity: 'EMERGENCY',
    requiredResponse:
      'Immediate emergency obstetric referral; avoid per-vaginal examination at primary level and arrange rapid transport.',
    enabled: true,
  },
  {
    ruleId: 'WHO-FM-006',
    indicatorKey: 'reduced_fetal_movement',
    clinicalIndicator: 'Reduced or Absent Fetal Movement',
    thresholdDescription: 'Maternal perception of decreased or absent fetal movements',
    gestationalContext: '>= 20 weeks gestation (especially >= 28 weeks)',
    sourceGuideline: 'WHO ANC / MoHFW MCP Card Maternal Danger Signs',
    guidelineVersion: 'WHO-ANC-2023 / MoHFW-2023.1',
    severity: 'URGENT',
    requiredResponse:
      'Prompt same-day evaluation by Medical Officer for fetal heart rate auscultation / NST and fetal well-being assessment.',
    enabled: true,
  },
  {
    ruleId: 'WHO-ABD-007',
    indicatorKey: 'severe_abdominal_pain',
    clinicalIndicator: 'Severe Abdominal Pain',
    thresholdDescription: 'Severe acute abdominal or epigastric pain during pregnancy',
    gestationalContext: 'Any gestational age',
    sourceGuideline: 'WHO IMPAC / MoHFW Maternal Danger Signs',
    guidelineVersion: 'WHO-IMPAC-2e / MoHFW-2023.1',
    severity: 'EMERGENCY',
    requiredResponse:
      'Immediate emergency obstetric evaluation to rule out placental abruption, ectopic pregnancy, HELLP, or uterine rupture.',
    enabled: true,
  },
  {
    ruleId: 'WHO-INF-008',
    indicatorKey: 'fever_or_infection',
    clinicalIndicator: 'High Fever / Signs of Infection',
    thresholdDescription: 'Measured temperature >= 38.0°C or reported high fever with chills / foul discharge',
    gestationalContext: 'Any gestational age',
    sourceGuideline: 'WHO Maternal Sepsis / MoHFW Antenatal Care Guidelines',
    guidelineVersion: 'WHO-Sepsis-2020 / MoHFW-2023.1',
    severity: 'URGENT',
    requiredResponse:
      'Prompt clinical assessment by Medical Officer for maternal sepsis screening, hydration, and targeted infection workup.',
    enabled: true,
  },
  {
    ruleId: 'WHO-RESP-009',
    indicatorKey: 'difficulty_breathing',
    clinicalIndicator: 'Difficulty Breathing / Severe Dyspnea',
    thresholdDescription: 'Reported shortness of breath at rest or severe breathing difficulty',
    gestationalContext: 'Any gestational age',
    sourceGuideline: 'WHO IMPAC Maternal Emergency Triage',
    guidelineVersion: 'WHO-IMPAC-2e',
    severity: 'EMERGENCY',
    requiredResponse:
      'Immediate emergency transfer to higher facility with oxygen and cardiopulmonary obstetric support.',
    enabled: true,
  },
  {
    ruleId: 'MOHFW-ANM-010',
    indicatorKey: 'severe_anemia',
    clinicalIndicator: 'Severe Maternal Anemia',
    thresholdDescription: 'Hemoglobin < 7.0 g/dL',
    gestationalContext: 'Any gestational age (critical in 3rd trimester)',
    sourceGuideline: 'MoHFW Anaemia Mukt Bharat (AMB) Operational Guidelines',
    guidelineVersion: 'MoHFW-AMB-2022',
    severity: 'EMERGENCY',
    requiredResponse:
      'Immediate referral to FRU / District Hospital for blood transfusion readiness and specialist obstetric management.',
    enabled: true,
  },
  {
    ruleId: 'MOHFW-ANM-011',
    indicatorKey: 'moderate_anemia',
    clinicalIndicator: 'Moderate Maternal Anemia',
    thresholdDescription: 'Hemoglobin 7.0–9.9 g/dL',
    gestationalContext: 'Any gestational age',
    sourceGuideline: 'MoHFW Anaemia Mukt Bharat (AMB) Operational Guidelines',
    guidelineVersion: 'MoHFW-AMB-2022',
    severity: 'URGENT',
    requiredResponse:
      'Prompt Medical Officer follow-up for IV iron sucrose / therapeutic iron protocol and hemoglobin recheck.',
    enabled: true,
  },
];

export const UNCERTAIN_CONFIDENCE_THRESHOLD = 0.7;

export interface ManualOverridesInput {
  systolicBp?: number | null;
  diastolicBp?: number | null;
  hemoglobin?: number | null;
  gestationalAgeWeeks?: number | null;
  weightKg?: number | null;
  bloodSugarMgDl?: number | null;
  temperatureC?: number | null;
  confirmedVitals?: Partial<Record<string, boolean>>;
  manualSymptoms?: Partial<Record<string, boolean | null>>;
}

/**
 * Parse raw blood pressure text (e.g., "164/112 mmHg" or "164 over 112")
 */
export function parseRawBloodPressure(raw: string | null | undefined): {
  systolic: number | null;
  diastolic: number | null;
} {
  if (!raw) return { systolic: null, diastolic: null };
  const match = raw.match(/(\d{2,3})\s*(?:\/|over|by)\s*(\d{2,3})/i);
  if (!match) return { systolic: null, diastolic: null };
  const systolic = Number(match[1]);
  const diastolic = Number(match[2]);
  if (systolic < 50 || systolic > 280 || diastolic < 30 || diastolic > 180) {
    return { systolic: null, diastolic: null };
  }
  return { systolic, diastolic };
}

/**
 * Parse gestational age strings ("34 wks", "34 weeks", "8 months")
 */
export function parseRawGestationalAge(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const weekMatch = raw.match(/(\d{1,2})\s*(?:wks?|weeks?|हफ्ते|ਹਫ਼ਤੇ)/i);
  if (weekMatch) {
    const val = Number(weekMatch[1]);
    return val >= 1 && val <= 45 ? val : null;
  }
  const monthMatch = raw.match(/(\d)\s*(?:months?|महीने|ਮਹੀਨੇ)/i);
  if (monthMatch) {
    const weeks = Math.round(Number(monthMatch[1]) * 4.3);
    return weeks >= 4 && weeks <= 44 ? weeks : null;
  }
  return null;
}

/**
 * Service 3 — Clinical Normalization
 * Combines voice extraction, ANC card OCR extraction, patient form metadata,
 * and clinician manual overrides while strictly preserving raw values and provenance.
 */
export function normalizeClinicalInputs(params: {
  patientGestationalAgeWeeks?: number | null;
  voiceData: VoiceExtractionResult | null;
  ancData: ANCCardExtractionResult | null;
  manual?: ManualOverridesInput;
}): NormalizedClinicalData {
  const { patientGestationalAgeWeeks, voiceData, ancData, manual } = params;
  const conflicts: string[] = [];
  const missingCoreFields: string[] = [];

  const makeField = <T>(
    manualVal: T | null | undefined,
    ancVal: T | null | undefined,
    ancRaw: string | null | undefined,
    ancConf: number | undefined,
    unit?: string,
    confirmed?: boolean,
  ): ProvenanceField<T> => {
    if (manualVal !== undefined && manualVal !== null) {
      return {
        value: manualVal,
        rawValue: String(manualVal),
        unit,
        source: 'manual_entry',
        sourceQuote: 'Manually entered / confirmed by healthcare worker',
        confidence: 1,
        clinicianConfirmed: true,
      };
    }
    if (ancVal !== undefined && ancVal !== null) {
      const conf = ancConf ?? 0.5;
      const isUncertain = conf < UNCERTAIN_CONFIDENCE_THRESHOLD;
      return {
        value: ancVal,
        rawValue: ancRaw ?? String(ancVal),
        unit,
        source: isUncertain ? 'ai_inferred_uncertain' : 'anc_card',
        sourceQuote: ancRaw ?? null,
        confidence: conf,
        clinicianConfirmed: Boolean(confirmed),
      };
    }
    return {
      value: null,
      rawValue: null,
      unit,
      source: 'ai_inferred_uncertain',
      sourceQuote: null,
      confidence: 0,
      clinicianConfirmed: false,
    };
  };

  // Detect BP conflicts if manual differs significantly from ANC
  if (
    manual?.systolicBp != null &&
    ancData?.blood_pressure.systolic != null &&
    Math.abs(manual.systolicBp - ancData.blood_pressure.systolic) >= 15
  ) {
    conflicts.push(
      `Systolic BP differs between ANC card (${ancData.blood_pressure.systolic} mmHg) and manual entry (${manual.systolicBp} mmHg).`,
    );
  }

  const systolicBp = makeField(
    manual?.systolicBp,
    ancData?.blood_pressure.systolic,
    ancData?.blood_pressure.source_quote,
    ancData?.blood_pressure.confidence,
    'mmHg',
    manual?.confirmedVitals?.blood_pressure,
  );
  const diastolicBp = makeField(
    manual?.diastolicBp,
    ancData?.blood_pressure.diastolic,
    ancData?.blood_pressure.source_quote,
    ancData?.blood_pressure.confidence,
    'mmHg',
    manual?.confirmedVitals?.blood_pressure,
  );
  const hemoglobin = makeField(
    manual?.hemoglobin,
    ancData?.hemoglobin.value,
    ancData?.hemoglobin.source_quote,
    ancData?.hemoglobin.confidence,
    'g/dL',
    manual?.confirmedVitals?.hemoglobin,
  );

  // Gestational age precedence: manual > ANC card > patient profile
  let gestationalAgeWeeks: ProvenanceField<number>;
  if (manual?.gestationalAgeWeeks != null) {
    gestationalAgeWeeks = {
      value: manual.gestationalAgeWeeks,
      rawValue: `${manual.gestationalAgeWeeks} weeks`,
      unit: 'weeks',
      source: 'manual_entry',
      sourceQuote: 'Manually confirmed gestational age',
      confidence: 1,
      clinicianConfirmed: true,
    };
  } else if (ancData?.gestational_age_weeks.value != null) {
    const conf = ancData.gestational_age_weeks.confidence;
    if (
      patientGestationalAgeWeeks != null &&
      Math.abs(patientGestationalAgeWeeks - ancData.gestational_age_weeks.value) >= 3
    ) {
      conflicts.push(
        `Gestational age differs between registration (${patientGestationalAgeWeeks} wks) and ANC card (${ancData.gestational_age_weeks.value} wks).`,
      );
    }
    gestationalAgeWeeks = {
      value: ancData.gestational_age_weeks.value,
      rawValue: ancData.gestational_age_weeks.source_quote ?? `${ancData.gestational_age_weeks.value} weeks`,
      unit: 'weeks',
      source: conf < UNCERTAIN_CONFIDENCE_THRESHOLD ? 'ai_inferred_uncertain' : 'anc_card',
      sourceQuote: ancData.gestational_age_weeks.source_quote,
      confidence: conf,
      clinicianConfirmed: Boolean(manual?.confirmedVitals?.gestational_age_weeks),
    };
  } else if (patientGestationalAgeWeeks != null) {
    gestationalAgeWeeks = {
      value: patientGestationalAgeWeeks,
      rawValue: `${patientGestationalAgeWeeks} weeks`,
      unit: 'weeks',
      source: 'manual_entry',
      sourceQuote: 'Entered in patient registration step',
      confidence: 0.95,
      clinicianConfirmed: true,
    };
  } else {
    gestationalAgeWeeks = {
      value: null,
      rawValue: null,
      unit: 'weeks',
      source: 'ai_inferred_uncertain',
      sourceQuote: null,
      confidence: 0,
      clinicianConfirmed: false,
    };
  }

  const weightKg = makeField(
    manual?.weightKg,
    ancData?.weight_kg.value,
    ancData?.weight_kg.source_quote,
    ancData?.weight_kg.confidence,
    'kg',
    manual?.confirmedVitals?.weight_kg,
  );
  const bloodSugarMgDl = makeField(
    manual?.bloodSugarMgDl,
    ancData?.blood_sugar_mg_dl.value,
    ancData?.blood_sugar_mg_dl.source_quote,
    ancData?.blood_sugar_mg_dl.confidence,
    'mg/dL',
    manual?.confirmedVitals?.blood_sugar_mg_dl,
  );
  const temperatureC = makeField(
    manual?.temperatureC,
    ancData?.temperature_c.value,
    ancData?.temperature_c.source_quote,
    ancData?.temperature_c.confidence,
    '°C',
    manual?.confirmedVitals?.temperature_c,
  );

  // Merge symptoms from voice, ANC notes, and manual inputs
  const symptomKeys: Array<keyof VoiceExtractionResult['reportedSymptoms']> = [
    'severe_headache',
    'visual_disturbances',
    'vaginal_bleeding',
    'reduced_fetal_movement',
    'convulsions',
    'severe_abdominal_pain',
    'fever_or_infection',
    'difficulty_breathing',
  ];

  const ancSymptomsLower = (ancData?.recorded_symptoms ?? []).join(' | ').toLowerCase();
  const ancSymptomPatterns: Record<string, RegExp> = {
    severe_headache: /headache|sar\s*dard|sir\s*dard/,
    visual_disturbances: /blur|vision|dhundla|flashing/,
    vaginal_bleeding: /bleed|khoon|hemorrhage/,
    reduced_fetal_movement: /reduced fetal|fetal movement|decreased.*movement|bach.*movement/,
    convulsions: /convuls|seizure|fit|daura/,
    severe_abdominal_pain: /abdominal pain|pet.*dard|epigastric/,
    fever_or_infection: /fever|bukhar|sepsis|infection/,
    difficulty_breathing: /breath|dyspnea|saans/,
  };

  const symptoms: Record<string, ProvenanceField<boolean>> = {};
  for (const key of symptomKeys) {
    const manualVal = manual?.manualSymptoms?.[key];
    const voiceVal = voiceData?.reportedSymptoms?.[key] ?? null;
    const ancMatch = ancSymptomPatterns[key]?.test(ancSymptomsLower) ? true : null;

    // Detect contradiction between voice negation and ANC card positive
    if (voiceVal === false && ancMatch === true) {
      conflicts.push(
        `Conflicting finding for ${key.replace(/_/g, ' ')}: negated in voice note but noted on ANC card.`,
      );
    }

    if (manualVal !== undefined && manualVal !== null) {
      symptoms[key] = {
        value: manualVal,
        rawValue: manualVal ? 'Confirmed present' : 'Confirmed absent',
        source: 'manual_entry',
        sourceQuote: 'Manually confirmed during clinical review',
        confidence: 1,
        clinicianConfirmed: true,
      };
    } else if (voiceVal !== null) {
      const quote = voiceData?.symptomQuotes?.[key] ?? null;
      symptoms[key] = {
        value: voiceVal,
        rawValue: quote ?? (voiceVal ? 'Reported in voice note' : 'Negated in voice note'),
        source: quote ? 'voice_recording' : 'ai_inferred_uncertain',
        sourceQuote: quote,
        confidence: quote ? 0.9 : 0.55,
        clinicianConfirmed: false,
      };
    } else if (ancMatch === true) {
      const matchedLine =
        ancData?.recorded_symptoms.find((line) =>
          ancSymptomPatterns[key].test(line.toLowerCase()),
        ) ?? ancSymptomsLower;
      symptoms[key] = {
        value: true,
        rawValue: matchedLine,
        source: 'anc_card',
        sourceQuote: matchedLine,
        confidence: 0.85,
        clinicianConfirmed: false,
      };
    } else {
      symptoms[key] = {
        value: null,
        rawValue: null,
        source: 'ai_inferred_uncertain',
        sourceQuote: null,
        confidence: 0,
        clinicianConfirmed: false,
      };
    }
  }

  // Track missing core fields (NEVER treated as negative!)
  if (systolicBp.value === null || diastolicBp.value === null) {
    missingCoreFields.push('Blood Pressure (Systolic / Diastolic mmHg)');
  }
  if (hemoglobin.value === null) {
    missingCoreFields.push('Hemoglobin (g/dL)');
  }
  if (gestationalAgeWeeks.value === null) {
    missingCoreFields.push('Gestational Age (weeks)');
  }
  const anySymptomReportedOrDenied = Object.values(symptoms).some((s) => s.value !== null);
  if (!anySymptomReportedOrDenied && !voiceData?.originalTranscript?.trim()) {
    missingCoreFields.push('Patient Symptom History / Voice Observation');
  }
  if ((ancData?.extraction_warnings?.length ?? 0) > 0) {
    for (const w of ancData!.extraction_warnings) {
      if (!missingCoreFields.includes(w)) {
        missingCoreFields.push(w);
      }
    }
  }

  return {
    systolicBp,
    diastolicBp,
    hemoglobin,
    gestationalAgeWeeks,
    weightKg,
    bloodSugarMgDl,
    temperatureC,
    symptoms,
    medicalHistory: ancData?.medical_history ?? [],
    previousComplications: ancData?.previous_complications ?? [],
    missingCoreFields,
    conflicts,
  };
}

export interface DeterministicEvaluationOutput {
  findings: DangerSignFinding[];
  provisionalTriageCategory: TriageCategory;
  rationale: string;
  requiresHumanReview: boolean;
}

/**
 * Service 4 — Deterministic Clinical Rules Engine
 * Evaluates normalized clinical values strictly against versioned WHO/MoHFW rules.
 * - Missing values are NEVER treated as negative findings.
 * - Uncertain values (confidence < 0.70 or unconfirmed AI-inferred) are marked `requires_human_review`.
 * - Most severe applicable rule always wins; no low score may override an EMERGENCY rule.
 */
export function evaluateClinicalRules(
  normalized: NormalizedClinicalData,
  rules: ClinicalRuleDefinition[] = DEFAULT_CLINICAL_RULES,
): DeterministicEvaluationOutput {
  const activeRules = rules.filter((r) => r.enabled);
  const findings: DangerSignFinding[] = [];
  let requiresHumanReview = normalized.conflicts.length > 0;

  const findRule = (id: string) => activeRules.find((r) => r.ruleId === id);

  const sbp = normalized.systolicBp;
  const dbp = normalized.diastolicBp;
  const bpAvailable = sbp.value !== null && dbp.value !== null;
  const bpConf = Math.min(sbp.confidence, dbp.confidence);
  const bpUncertain =
    bpAvailable && !sbp.clinicianConfirmed && bpConf < UNCERTAIN_CONFIDENCE_THRESHOLD;
  const bpFormatted = bpAvailable ? `${sbp.value}/${dbp.value} mmHg` : null;
  const bpSource: DataSourceProvenance | 'not_available' = bpAvailable ? sbp.source : 'not_available';

  // 1. WHO-HTN-001: Severe Hypertension (>= 160 / >= 110)
  const rSevereHtn = findRule('WHO-HTN-001');
  if (rSevereHtn) {
    if (!bpAvailable) {
      findings.push({
        ruleId: rSevereHtn.ruleId,
        indicatorKey: rSevereHtn.indicatorKey,
        clinicalIndicator: rSevereHtn.clinicalIndicator,
        severity: 'EMERGENCY',
        status: 'not_reported',
        measuredValue: null,
        originalQuote: null,
        sourceDocument: 'not_available',
        guidelineReference: rSevereHtn.sourceGuideline,
        guidelineVersion: rSevereHtn.guidelineVersion,
        requiredResponse: rSevereHtn.requiredResponse,
        confidence: 0,
        uncertaintyNote: 'Blood pressure not recorded; cannot rule out hypertension.',
      });
    } else if (sbp.value! >= 160 || dbp.value! >= 110) {
      const status = bpUncertain ? 'requires_human_review' : 'verified';
      if (bpUncertain) requiresHumanReview = true;
      findings.push({
        ruleId: rSevereHtn.ruleId,
        indicatorKey: rSevereHtn.indicatorKey,
        clinicalIndicator: rSevereHtn.clinicalIndicator,
        severity: 'EMERGENCY',
        status,
        measuredValue: bpFormatted,
        originalQuote: sbp.sourceQuote ?? bpFormatted,
        sourceDocument: bpSource,
        guidelineReference: rSevereHtn.sourceGuideline,
        guidelineVersion: rSevereHtn.guidelineVersion,
        requiredResponse: rSevereHtn.requiredResponse,
        confidence: bpConf,
        uncertaintyNote: bpUncertain
          ? 'Low OCR confidence on blood pressure; confirm measurement manually immediately.'
          : null,
      });
    } else {
      findings.push({
        ruleId: rSevereHtn.ruleId,
        indicatorKey: rSevereHtn.indicatorKey,
        clinicalIndicator: rSevereHtn.clinicalIndicator,
        severity: 'ROUTINE',
        status: 'negative_finding',
        measuredValue: bpFormatted,
        originalQuote: sbp.sourceQuote ?? bpFormatted,
        sourceDocument: bpSource,
        guidelineReference: rSevereHtn.sourceGuideline,
        guidelineVersion: rSevereHtn.guidelineVersion,
        requiredResponse: 'Continue routine antenatal BP monitoring.',
        confidence: bpConf,
        uncertaintyNote: null,
      });
    }
  }

  // 2. WHO-HTN-002: Elevated Blood Pressure (140-159 / 90-109)
  const rElevHtn = findRule('WHO-HTN-002');
  if (rElevHtn && bpAvailable && sbp.value! < 160 && dbp.value! < 110) {
    if (sbp.value! >= 140 || dbp.value! >= 90) {
      const status = bpUncertain ? 'requires_human_review' : 'verified';
      if (bpUncertain) requiresHumanReview = true;
      findings.push({
        ruleId: rElevHtn.ruleId,
        indicatorKey: rElevHtn.indicatorKey,
        clinicalIndicator: rElevHtn.clinicalIndicator,
        severity: 'URGENT',
        status,
        measuredValue: bpFormatted,
        originalQuote: sbp.sourceQuote ?? bpFormatted,
        sourceDocument: bpSource,
        guidelineReference: rElevHtn.sourceGuideline,
        guidelineVersion: rElevHtn.guidelineVersion,
        requiredResponse: rElevHtn.requiredResponse,
        confidence: bpConf,
        uncertaintyNote: bpUncertain ? 'Confirm blood pressure reading manually.' : null,
      });
    }
  }

  // 3. WHO-PRE-003: Severe Headache with Visual Disturbances (or severe headache + elevated BP)
  const rPreEclampsia = findRule('WHO-PRE-003');
  if (rPreEclampsia) {
    const headache = normalized.symptoms.severe_headache;
    const vision = normalized.symptoms.visual_disturbances;
    const elevatedBp = bpAvailable && (sbp.value! >= 140 || dbp.value! >= 90);

    if (headache?.value === true && (vision?.value === true || elevatedBp)) {
      const quoteParts = [headache.sourceQuote, vision?.sourceQuote].filter(Boolean);
      const conf = Math.min(headache.confidence || 0.6, vision?.value ? vision.confidence || 0.6 : bpConf || 0.8);
      const uncertain = !headache.clinicianConfirmed && conf < UNCERTAIN_CONFIDENCE_THRESHOLD;
      if (uncertain) requiresHumanReview = true;
      findings.push({
        ruleId: rPreEclampsia.ruleId,
        indicatorKey: rPreEclampsia.indicatorKey,
        clinicalIndicator: rPreEclampsia.clinicalIndicator,
        severity: 'EMERGENCY',
        status: uncertain ? 'requires_human_review' : 'verified',
        measuredValue: vision?.value ? 'Severe headache + visual disturbance' : `Severe headache + BP ${bpFormatted}`,
        originalQuote: quoteParts.join(' | ') || null,
        sourceDocument: headache.source,
        guidelineReference: rPreEclampsia.sourceGuideline,
        guidelineVersion: rPreEclampsia.guidelineVersion,
        requiredResponse: rPreEclampsia.requiredResponse,
        confidence: conf,
        uncertaintyNote: uncertain ? 'Verify impending eclampsia symptoms directly with patient.' : null,
      });
    } else if (headache?.value === true) {
      // Isolated severe headache still requires urgent clinical evaluation
      findings.push({
        ruleId: rPreEclampsia.ruleId,
        indicatorKey: 'severe_headache',
        clinicalIndicator: 'Severe Headache (Needs BP & Vision Check)',
        severity: 'URGENT',
        status: headache.sourceQuote ? 'verified' : 'requires_human_review',
        measuredValue: 'Severe headache reported',
        originalQuote: headache.sourceQuote,
        sourceDocument: headache.source,
        guidelineReference: rPreEclampsia.sourceGuideline,
        guidelineVersion: rPreEclampsia.guidelineVersion,
        requiredResponse: 'Check blood pressure and screen for visual disturbances promptly.',
        confidence: headache.confidence,
        uncertaintyNote: bpAvailable ? null : 'Blood pressure unavailable to rule out severe pre-eclampsia.',
      });
    } else if (headache?.value === false && vision?.value === false) {
      findings.push({
        ruleId: rPreEclampsia.ruleId,
        indicatorKey: rPreEclampsia.indicatorKey,
        clinicalIndicator: rPreEclampsia.clinicalIndicator,
        severity: 'ROUTINE',
        status: 'negative_finding',
        measuredValue: 'Denied',
        originalQuote: headache.sourceQuote,
        sourceDocument: headache.source,
        guidelineReference: rPreEclampsia.sourceGuideline,
        guidelineVersion: rPreEclampsia.guidelineVersion,
        requiredResponse: 'Routine surveillance.',
        confidence: headache.confidence,
        uncertaintyNote: null,
      });
    }
  }

  // Helper for boolean symptom danger signs
  const evalSymptomRule = (ruleId: string, symptomKey: string) => {
    const rule = findRule(ruleId);
    if (!rule) return;
    const sym = normalized.symptoms[symptomKey];
    if (!sym || sym.value === null) {
      findings.push({
        ruleId: rule.ruleId,
        indicatorKey: rule.indicatorKey,
        clinicalIndicator: rule.clinicalIndicator,
        severity: rule.severity,
        status: 'not_reported',
        measuredValue: null,
        originalQuote: null,
        sourceDocument: 'not_available',
        guidelineReference: rule.sourceGuideline,
        guidelineVersion: rule.guidelineVersion,
        requiredResponse: rule.requiredResponse,
        confidence: 0,
        uncertaintyNote: 'Not mentioned in available voice note or ANC card.',
      });
      return;
    }

    if (sym.value === false) {
      findings.push({
        ruleId: rule.ruleId,
        indicatorKey: rule.indicatorKey,
        clinicalIndicator: rule.clinicalIndicator,
        severity: 'ROUTINE',
        status: 'negative_finding',
        measuredValue: 'Explicitly negated',
        originalQuote: sym.sourceQuote,
        sourceDocument: sym.source,
        guidelineReference: rule.sourceGuideline,
        guidelineVersion: rule.guidelineVersion,
        requiredResponse: 'No immediate escalation for this indicator.',
        confidence: sym.confidence,
        uncertaintyNote: null,
      });
      return;
    }

    const uncertain = !sym.clinicianConfirmed && (sym.confidence < UNCERTAIN_CONFIDENCE_THRESHOLD || !sym.sourceQuote);
    if (uncertain) requiresHumanReview = true;

    // Context note for reduced fetal movement
    let uncertaintyNote: string | null = uncertain
      ? 'Reported without high-confidence exact quote; confirm with patient.'
      : null;
    if (symptomKey === 'reduced_fetal_movement' && normalized.gestationalAgeWeeks.value !== null && normalized.gestationalAgeWeeks.value < 20) {
      uncertaintyNote = 'Gestational age < 20 weeks; fetal movement perception may normally be absent. Clinician review advised.';
      requiresHumanReview = true;
    }

    findings.push({
      ruleId: rule.ruleId,
      indicatorKey: rule.indicatorKey,
      clinicalIndicator: rule.clinicalIndicator,
      severity: rule.severity,
      status: uncertain ? 'requires_human_review' : 'verified',
      measuredValue: 'Reported positive',
      originalQuote: sym.sourceQuote,
      sourceDocument: sym.source,
      guidelineReference: rule.sourceGuideline,
      guidelineVersion: rule.guidelineVersion,
      requiredResponse: rule.requiredResponse,
      confidence: sym.confidence,
      uncertaintyNote,
    });
  };

  evalSymptomRule('WHO-ECL-004', 'convulsions');
  evalSymptomRule('WHO-BLEED-005', 'vaginal_bleeding');
  evalSymptomRule('WHO-FM-006', 'reduced_fetal_movement');
  evalSymptomRule('WHO-ABD-007', 'severe_abdominal_pain');
  evalSymptomRule('WHO-RESP-009', 'difficulty_breathing');

  // 8. WHO-INF-008: Fever / Infection (measured temp >= 38.0 OR reported fever)
  const rFever = findRule('WHO-INF-008');
  if (rFever) {
    const temp = normalized.temperatureC;
    const symFever = normalized.symptoms.fever_or_infection;
    if (temp.value !== null && temp.value >= 38.0) {
      const uncertain = !temp.clinicianConfirmed && temp.confidence < UNCERTAIN_CONFIDENCE_THRESHOLD;
      if (uncertain) requiresHumanReview = true;
      findings.push({
        ruleId: rFever.ruleId,
        indicatorKey: rFever.indicatorKey,
        clinicalIndicator: rFever.clinicalIndicator,
        severity: 'URGENT',
        status: uncertain ? 'requires_human_review' : 'verified',
        measuredValue: `${temp.value}°C`,
        originalQuote: temp.sourceQuote ?? `${temp.value}°C`,
        sourceDocument: temp.source,
        guidelineReference: rFever.sourceGuideline,
        guidelineVersion: rFever.guidelineVersion,
        requiredResponse: rFever.requiredResponse,
        confidence: temp.confidence,
        uncertaintyNote: uncertain ? 'Confirm thermometer reading.' : null,
      });
    } else if (symFever?.value === true) {
      const uncertain = !symFever.clinicianConfirmed && symFever.confidence < UNCERTAIN_CONFIDENCE_THRESHOLD;
      if (uncertain) requiresHumanReview = true;
      findings.push({
        ruleId: rFever.ruleId,
        indicatorKey: rFever.indicatorKey,
        clinicalIndicator: rFever.clinicalIndicator,
        severity: 'URGENT',
        status: uncertain ? 'requires_human_review' : 'verified',
        measuredValue: 'Fever reported',
        originalQuote: symFever.sourceQuote,
        sourceDocument: symFever.source,
        guidelineReference: rFever.sourceGuideline,
        guidelineVersion: rFever.guidelineVersion,
        requiredResponse: rFever.requiredResponse,
        confidence: symFever.confidence,
        uncertaintyNote: uncertain ? 'Measure temperature to confirm.' : null,
      });
    }
  }

  // 9 & 10. MoHFW Anemia rules (Hb < 7.0 Emergency, 7.0–9.9 Urgent)
  const hb = normalized.hemoglobin;
  const rSevAnemia = findRule('MOHFW-ANM-010');
  const rModAnemia = findRule('MOHFW-ANM-011');
  if (hb.value !== null) {
    const hbUncertain = !hb.clinicianConfirmed && hb.confidence < UNCERTAIN_CONFIDENCE_THRESHOLD;
    if (hb.value < 7.0 && rSevAnemia) {
      if (hbUncertain) requiresHumanReview = true;
      findings.push({
        ruleId: rSevAnemia.ruleId,
        indicatorKey: rSevAnemia.indicatorKey,
        clinicalIndicator: rSevAnemia.clinicalIndicator,
        severity: 'EMERGENCY',
        status: hbUncertain ? 'requires_human_review' : 'verified',
        measuredValue: `${hb.value} g/dL`,
        originalQuote: hb.sourceQuote ?? `${hb.value} g/dL`,
        sourceDocument: hb.source,
        guidelineReference: rSevAnemia.sourceGuideline,
        guidelineVersion: rSevAnemia.guidelineVersion,
        requiredResponse: rSevAnemia.requiredResponse,
        confidence: hb.confidence,
        uncertaintyNote: hbUncertain ? 'Low OCR confidence on hemoglobin value; confirm lab slip.' : null,
      });
    } else if (hb.value < 10.0 && rModAnemia) {
      if (hbUncertain) requiresHumanReview = true;
      findings.push({
        ruleId: rModAnemia.ruleId,
        indicatorKey: rModAnemia.indicatorKey,
        clinicalIndicator: rModAnemia.clinicalIndicator,
        severity: 'URGENT',
        status: hbUncertain ? 'requires_human_review' : 'verified',
        measuredValue: `${hb.value} g/dL`,
        originalQuote: hb.sourceQuote ?? `${hb.value} g/dL`,
        sourceDocument: hb.source,
        guidelineReference: rModAnemia.sourceGuideline,
        guidelineVersion: rModAnemia.guidelineVersion,
        requiredResponse: rModAnemia.requiredResponse,
        confidence: hb.confidence,
        uncertaintyNote: hbUncertain ? 'Confirm hemoglobin reading on ANC card.' : null,
      });
    } else if (rSevAnemia) {
      findings.push({
        ruleId: rSevAnemia.ruleId,
        indicatorKey: 'hemoglobin_screen',
        clinicalIndicator: 'Hemoglobin Screening',
        severity: 'ROUTINE',
        status: 'negative_finding',
        measuredValue: `${hb.value} g/dL`,
        originalQuote: hb.sourceQuote ?? `${hb.value} g/dL`,
        sourceDocument: hb.source,
        guidelineReference: rSevAnemia.sourceGuideline,
        guidelineVersion: rSevAnemia.guidelineVersion,
        requiredResponse: 'Continue prophylactic IFA supplementation per MoHFW schedule.',
        confidence: hb.confidence,
        uncertaintyNote: null,
      });
    }
  } else if (rSevAnemia) {
    findings.push({
      ruleId: rSevAnemia.ruleId,
      indicatorKey: 'hemoglobin_screen',
      clinicalIndicator: 'Hemoglobin Screening',
      severity: 'URGENT',
      status: 'not_reported',
      measuredValue: null,
      originalQuote: null,
      sourceDocument: 'not_available',
      guidelineReference: rSevAnemia.sourceGuideline,
      guidelineVersion: rSevAnemia.guidelineVersion,
      requiredResponse: 'Obtain hemoglobin measurement before concluding low risk.',
      confidence: 0,
      uncertaintyNote: 'Hemoglobin missing from ANC card.',
    });
  }

  // Determine provisional triage category using strict highest-severity escalation
  const verifiedEmergency = findings.filter(
    (f) => f.severity === 'EMERGENCY' && f.status === 'verified',
  );
  const reviewEmergency = findings.filter(
    (f) => f.severity === 'EMERGENCY' && f.status === 'requires_human_review',
  );
  const verifiedUrgent = findings.filter(
    (f) => f.severity === 'URGENT' && f.status === 'verified',
  );
  const reviewUrgent = findings.filter(
    (f) => f.severity === 'URGENT' && f.status === 'requires_human_review',
  );

  let provisionalTriageCategory: TriageCategory;
  let rationale: string;

  if (verifiedEmergency.length > 0) {
    provisionalTriageCategory = 'EMERGENCY';
    rationale = `Immediate emergency escalation triggered by ${verifiedEmergency
      .map((f) => `${f.clinicalIndicator} (${f.ruleId})`)
      .join(', ')}.`;
  } else if (reviewEmergency.length > 0) {
    // Unverified but potentially serious emergency symptom must NOT be silently discarded
    provisionalTriageCategory = 'EMERGENCY';
    requiresHumanReview = true;
    rationale = `Potential emergency indicator requires immediate clinician verification (${reviewEmergency
      .map((f) => f.clinicalIndicator)
      .join(', ')}). Escalated safely pending human confirmation.`;
  } else if (verifiedUrgent.length > 0) {
    provisionalTriageCategory = 'URGENT';
    rationale = `Prompt Medical Officer assessment required for ${verifiedUrgent
      .map((f) => `${f.clinicalIndicator} (${f.ruleId})`)
      .join(', ')}.`;
  } else if (reviewUrgent.length > 0) {
    provisionalTriageCategory = 'URGENT';
    requiresHumanReview = true;
    rationale = `Unconfirmed urgent indicator (${reviewUrgent
      .map((f) => f.clinicalIndicator)
      .join(', ')}) escalated for prompt human clinical review.`;
  } else if (
    !bpAvailable ||
    normalized.missingCoreFields.length >= 2 ||
    normalized.conflicts.length > 0
  ) {
    provisionalTriageCategory = 'INSUFFICIENT_INFORMATION';
    requiresHumanReview = true;
    rationale =
      'Required core clinical measurements (such as blood pressure or hemoglobin) are missing, unreadable, or conflicting. Cannot assign Routine status without verification.';
  } else {
    provisionalTriageCategory = 'ROUTINE';
    rationale =
      'No emergency or urgent maternal danger signs identified in available verified inputs. Continue scheduled routine antenatal care and danger-sign counseling.';
  }

  return {
    findings,
    provisionalTriageCategory,
    rationale,
    requiresHumanReview,
  };
}

/**
 * Service 6 — Reconcile Deterministic Findings with Independent Evidence Verification Pass
 * CRITICAL SAFETY INVARIANTS:
 * 1. The second AI verification pass can NEVER independently upgrade a risk category or invent findings.
 * 2. If a verified finding is marked `unsupported` or `contradictory` by Pass 2, downgrade its status
 *    to `requires_human_review` (never silently discard a potentially serious flag).
 */
export function reconcileVerificationWithFindings(
  evaluation: DeterministicEvaluationOutput,
  verifications: EvidenceVerificationItem[],
  missingCoreFields: string[],
): {
  findings: DangerSignFinding[];
  triageCategory: TriageCategory;
  triageRationale: string;
  requiresHumanReview: boolean;
} {
  let requiresHumanReview = evaluation.requiresHumanReview;
  const verMap = new Map(verifications.map((v) => [v.rule_id, v]));

  const reconciledFindings = evaluation.findings.map((finding) => {
    const v = verMap.get(finding.ruleId);
    if (!v) return finding;

    if (finding.status === 'verified') {
      if (v.verification_status === 'supported' && v.evidence_found) {
        return {
          ...finding,
          originalQuote: v.exact_original_quote || finding.originalQuote,
        };
      }
      // Unsupported, contradictory, or needs_human_review -> mark for human review
      requiresHumanReview = true;
      return {
        ...finding,
        status: 'requires_human_review' as const,
        uncertaintyNote:
          v.uncertainty ||
          `Evidence verification flagged as ${v.verification_status}: ${v.explanation}`,
      };
    }

    return finding;
  });

  // Re-evaluate final triage category without allowing Pass 2 to silently discard serious unverified flags
  const activeEmergency = reconciledFindings.filter(
    (f) => f.severity === 'EMERGENCY' && (f.status === 'verified' || f.status === 'requires_human_review'),
  );
  const activeUrgent = reconciledFindings.filter(
    (f) => f.severity === 'URGENT' && (f.status === 'verified' || f.status === 'requires_human_review'),
  );

  let triageCategory: TriageCategory = evaluation.provisionalTriageCategory;
  let triageRationale = evaluation.rationale;

  if (activeEmergency.length > 0) {
    triageCategory = 'EMERGENCY';
    const unverifiedCount = activeEmergency.filter((f) => f.status === 'requires_human_review').length;
    triageRationale =
      unverifiedCount > 0
        ? `EMERGENCY escalation maintained (${activeEmergency.map((f) => f.clinicalIndicator).join(', ')}). ${unverifiedCount} finding(s) require immediate clinician confirmation.`
        : `EMERGENCY escalation confirmed by deterministic rules and supporting source evidence (${activeEmergency.map((f) => f.clinicalIndicator).join(', ')}).`;
  } else if (activeUrgent.length > 0) {
    triageCategory = 'URGENT';
    const unverifiedCount = activeUrgent.filter((f) => f.status === 'requires_human_review').length;
    triageRationale =
      unverifiedCount > 0
        ? `URGENT clinical review required (${activeUrgent.map((f) => f.clinicalIndicator).join(', ')}). ${unverifiedCount} finding(s) flagged for clinician confirmation.`
        : `URGENT assessment confirmed for ${activeUrgent.map((f) => f.clinicalIndicator).join(', ')}.`;
  } else if (missingCoreFields.length >= 2 || requiresHumanReview) {
    triageCategory = 'INSUFFICIENT_INFORMATION';
    triageRationale =
      'Required antenatal measurements are incomplete or flagged for human review. Please collect missing vital signs before assigning Routine care.';
  } else {
    triageCategory = 'ROUTINE';
  }

  return {
    findings: reconciledFindings,
    triageCategory,
    triageRationale,
    requiresHumanReview,
  };
}
