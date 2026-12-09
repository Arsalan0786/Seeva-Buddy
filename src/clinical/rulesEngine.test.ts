import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CLINICAL_RULES,
  evaluateClinicalRules,
  normalizeClinicalInputs,
  parseRawBloodPressure,
  parseRawGestationalAge,
  reconcileVerificationWithFindings,
} from './rulesEngine';
import { computeMaterniQProfile } from './materniq';
import { runSimulatedVoiceAnalysis } from '../../server/aiPipeline';
import type { ANCCardExtractionResult, VoiceExtractionResult } from '../types/clinical';

function makeEmptyVoice(overrides?: Partial<VoiceExtractionResult>): VoiceExtractionResult {
  return {
    originalTranscript: '',
    normalizedEnglishTranscript: '',
    languageDetected: 'English',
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
    uncertainStatements: [],
    aiMode: 'simulated_demo',
    ...overrides,
  };
}

function makeEmptyANC(overrides?: Partial<ANCCardExtractionResult>): ANCCardExtractionResult {
  return {
    imageUrls: [],
    blood_pressure: { systolic: null, diastolic: null, unit: 'mmHg', source_quote: null, confidence: 0 },
    hemoglobin: { value: null, unit: 'g/dL', source_quote: null, confidence: 0 },
    gestational_age_weeks: { value: null, source_quote: null, confidence: 0 },
    weight_kg: { value: null, source_quote: null, confidence: 0 },
    blood_sugar_mg_dl: { value: null, source_quote: null, confidence: 0 },
    temperature_c: { value: null, source_quote: null, confidence: 0 },
    medical_history: [],
    previous_complications: [],
    recorded_symptoms: [],
    extraction_warnings: [],
    aiMode: 'simulated_demo',
    ...overrides,
  };
}

test('parses raw blood pressure and gestational age strings accurately', () => {
  assert.deepEqual(parseRawBloodPressure('BP: 164/112 mmHg'), { systolic: 164, diastolic: 112 });
  assert.deepEqual(parseRawBloodPressure('142 over 94'), { systolic: 142, diastolic: 94 });
  assert.deepEqual(parseRawBloodPressure('unreadable'), { systolic: null, diastolic: null });
  assert.equal(parseRawGestationalAge('34 weeks'), 34);
  assert.equal(parseRawGestationalAge('~28 wks?'), 28);
  assert.equal(parseRawGestationalAge('8 months'), 34);
});

test('WHO-HTN-001 & WHO-PRE-003: Severe hypertension + headache/blurred vision triggers EMERGENCY', () => {
  const anc = makeEmptyANC({
    blood_pressure: { systolic: 164, diastolic: 112, unit: 'mmHg', source_quote: 'BP: 164/112 mmHg', confidence: 0.94 },
    hemoglobin: { value: 9.8, unit: 'g/dL', source_quote: 'Hb: 9.8 g/dL', confidence: 0.91 },
    gestational_age_weeks: { value: 34, source_quote: 'GA: 34 weeks', confidence: 0.95 },
    recorded_symptoms: ['Severe headache, blurred vision since morning'],
  });
  const voice = makeEmptyVoice({
    originalTranscript: 'Patient ko subah se bahut tez sar dard hai aur aankhon ke aage dhundla dikh raha hai.',
    reportedSymptoms: {
      ...makeEmptyVoice().reportedSymptoms,
      severe_headache: true,
      visual_disturbances: true,
    },
    symptomQuotes: {
      severe_headache: 'subah se bahut tez sar dard hai',
      visual_disturbances: 'aankhon ke aage dhundla dikh raha hai',
    },
  });

  const normalized = normalizeClinicalInputs({ voiceData: voice, ancData: anc });
  const evalResult = evaluateClinicalRules(normalized, DEFAULT_CLINICAL_RULES);

  assert.equal(evalResult.provisionalTriageCategory, 'EMERGENCY');
  assert.ok(evalResult.findings.some((f) => f.ruleId === 'WHO-HTN-001' && f.status === 'verified'));
  assert.ok(evalResult.findings.some((f) => f.ruleId === 'WHO-PRE-003' && f.status === 'verified'));
  assert.ok(evalResult.findings.some((f) => f.ruleId === 'MOHFW-ANM-011' && f.status === 'verified'));
});

test('WHO-FM-006: Reduced fetal movement at 36 weeks with normal BP triggers URGENT', () => {
  const anc = makeEmptyANC({
    blood_pressure: { systolic: 128, diastolic: 84, unit: 'mmHg', source_quote: '128/84 mmHg', confidence: 0.95 },
    hemoglobin: { value: 10.6, unit: 'g/dL', source_quote: '10.6 g/dL', confidence: 0.93 },
    gestational_age_weeks: { value: 36, source_quote: '36 weeks', confidence: 0.96 },
  });
  const voice = makeEmptyVoice({
    originalTranscript: 'Patient keh rahi hai ke bachay ki movement kal se kam ho gayi hai.',
    languageDetected: 'Hindi/Punjabi mixed',
    reportedSymptoms: {
      ...makeEmptyVoice().reportedSymptoms,
      reduced_fetal_movement: true,
    },
    symptomQuotes: {
      reduced_fetal_movement: 'bachay ki movement kal se kam ho gayi hai',
    },
  });

  const normalized = normalizeClinicalInputs({ voiceData: voice, ancData: anc });
  const evalResult = evaluateClinicalRules(normalized);

  assert.equal(evalResult.provisionalTriageCategory, 'URGENT');
  const fmFinding = evalResult.findings.find((f) => f.ruleId === 'WHO-FM-006');
  assert.equal(fmFinding?.status, 'verified');
  assert.equal(fmFinding?.originalQuote, 'bachay ki movement kal se kam ho gayi hai');
});

test('Missing BP and Hb are NEVER treated as negative findings and return INSUFFICIENT_INFORMATION', () => {
  const anc = makeEmptyANC({
    gestational_age_weeks: { value: 28, source_quote: 'GA: ~28 wks?', confidence: 0.55 },
    extraction_warnings: ['Blood pressure line is blank on ANC card', 'Hemoglobin marked not done'],
  });
  const normalized = normalizeClinicalInputs({ voiceData: null, ancData: anc });
  const evalResult = evaluateClinicalRules(normalized);

  assert.equal(evalResult.provisionalTriageCategory, 'INSUFFICIENT_INFORMATION');
  assert.equal(evalResult.requiresHumanReview, true);
  const htn = evalResult.findings.find((f) => f.ruleId === 'WHO-HTN-001');
  assert.equal(htn?.status, 'not_reported');
  assert.notEqual(htn?.status, 'negative_finding');
});

test('Low-confidence severe BP is NOT treated as verified, escalated safely for human review', () => {
  const anc = makeEmptyANC({
    blood_pressure: { systolic: 168, diastolic: 110, unit: 'mmHg', source_quote: '168/110 (smudged)', confidence: 0.45 },
    hemoglobin: { value: 11.2, unit: 'g/dL', source_quote: '11.2', confidence: 0.9 },
    gestational_age_weeks: { value: 32, source_quote: '32 wks', confidence: 0.9 },
  });
  const normalized = normalizeClinicalInputs({ voiceData: null, ancData: anc });
  const evalResult = evaluateClinicalRules(normalized);

  assert.equal(normalized.systolicBp.source, 'ai_inferred_uncertain');
  assert.equal(evalResult.provisionalTriageCategory, 'EMERGENCY');
  assert.equal(evalResult.requiresHumanReview, true);
  const htn = evalResult.findings.find((f) => f.ruleId === 'WHO-HTN-001');
  assert.equal(htn?.status, 'requires_human_review');
});

test('Conflicting voice negation vs ANC card positive is detected and flagged', () => {
  const anc = makeEmptyANC({
    blood_pressure: { systolic: 120, diastolic: 78, unit: 'mmHg', source_quote: '120/78', confidence: 0.95 },
    hemoglobin: { value: 11.0, unit: 'g/dL', source_quote: '11.0', confidence: 0.95 },
    gestational_age_weeks: { value: 30, source_quote: '30 wks', confidence: 0.95 },
    recorded_symptoms: ['Vaginal bleeding noted yesterday'],
  });
  const voice = makeEmptyVoice({
    originalTranscript: 'Patient denies any bleeding today.',
    reportedSymptoms: {
      ...makeEmptyVoice().reportedSymptoms,
      vaginal_bleeding: false,
    },
    symptomQuotes: {
      vaginal_bleeding: 'denies any bleeding today',
    },
  });

  const normalized = normalizeClinicalInputs({ voiceData: voice, ancData: anc });
  assert.ok(normalized.conflicts.length > 0);
  const evalResult = evaluateClinicalRules(normalized);
  assert.equal(evalResult.requiresHumanReview, true);
});

test('All major emergency symptoms (convulsions, bleeding, severe abdominal pain, dyspnea, severe anemia) trigger EMERGENCY', () => {
  const emergencySymptoms = [
    ['convulsions', 'WHO-ECL-004'],
    ['vaginal_bleeding', 'WHO-BLEED-005'],
    ['severe_abdominal_pain', 'WHO-ABD-007'],
    ['difficulty_breathing', 'WHO-RESP-009'],
  ] as const;

  for (const [sym, ruleId] of emergencySymptoms) {
    const voice = makeEmptyVoice({
      originalTranscript: `Patient reports ${sym}`,
      reportedSymptoms: { ...makeEmptyVoice().reportedSymptoms, [sym]: true },
      symptomQuotes: { [sym]: `Patient reports ${sym}` },
    });
    const anc = makeEmptyANC({
      blood_pressure: { systolic: 118, diastolic: 76, unit: 'mmHg', source_quote: '118/76', confidence: 0.95 },
      hemoglobin: { value: 11.5, unit: 'g/dL', source_quote: '11.5', confidence: 0.95 },
      gestational_age_weeks: { value: 31, source_quote: '31w', confidence: 0.95 },
    });
    const normalized = normalizeClinicalInputs({ voiceData: voice, ancData: anc });
    const evalResult = evaluateClinicalRules(normalized);
    assert.equal(evalResult.provisionalTriageCategory, 'EMERGENCY', `Expected EMERGENCY for ${sym}`);
    assert.ok(evalResult.findings.some((f) => f.ruleId === ruleId && f.status === 'verified'));
  }

  // Severe anemia Hb < 7.0 g/dL
  const anemiaAnc = makeEmptyANC({
    blood_pressure: { systolic: 114, diastolic: 72, unit: 'mmHg', source_quote: '114/72', confidence: 0.95 },
    hemoglobin: { value: 6.4, unit: 'g/dL', source_quote: 'Hb 6.4 g/dL', confidence: 0.94 },
    gestational_age_weeks: { value: 33, source_quote: '33 wks', confidence: 0.95 },
  });
  const evalAnemia = evaluateClinicalRules(normalizeClinicalInputs({ voiceData: null, ancData: anemiaAnc }));
  assert.equal(evalAnemia.provisionalTriageCategory, 'EMERGENCY');
  assert.ok(evalAnemia.findings.some((f) => f.ruleId === 'MOHFW-ANM-010' && f.status === 'verified'));
});

test('Evidence verification Pass 2 unsupported flag downgrades finding to human review without discarding emergency escalation', () => {
  const voice = makeEmptyVoice({
    originalTranscript: 'Patient feels tired.',
    reportedSymptoms: { ...makeEmptyVoice().reportedSymptoms, vaginal_bleeding: true },
    symptomQuotes: { vaginal_bleeding: 'bleeding' },
  });
  const anc = makeEmptyANC({
    blood_pressure: { systolic: 118, diastolic: 76, unit: 'mmHg', source_quote: '118/76', confidence: 0.95 },
    hemoglobin: { value: 11.4, unit: 'g/dL', source_quote: '11.4', confidence: 0.95 },
    gestational_age_weeks: { value: 30, source_quote: '30 wks', confidence: 0.95 },
  });
  const normalized = normalizeClinicalInputs({ voiceData: voice, ancData: anc });
  const evalResult = evaluateClinicalRules(normalized);

  const reconciled = reconcileVerificationWithFindings(
    evalResult,
    [
      {
        rule_id: 'WHO-BLEED-005',
        flag: 'vaginal_bleeding',
        evidence_found: false,
        exact_original_quote: null,
        source_type: 'voice',
        explanation: 'Quote "bleeding" does not appear in original transcript.',
        verification_status: 'unsupported',
        uncertainty: 'Potential hallucinated symptom from pass 1; clinician must verify.',
      },
    ],
    normalized.missingCoreFields,
  );

  assert.equal(reconciled.requiresHumanReview, true);
  assert.equal(reconciled.triageCategory, 'EMERGENCY');
  const bleed = reconciled.findings.find((f) => f.ruleId === 'WHO-BLEED-005');
  assert.equal(bleed?.status, 'requires_human_review');
});

test('Routine case with normal vitals and denied danger signs returns ROUTINE', () => {
  const anc = makeEmptyANC({
    blood_pressure: { systolic: 116, diastolic: 74, unit: 'mmHg', source_quote: '116/74', confidence: 0.96 },
    hemoglobin: { value: 11.4, unit: 'g/dL', source_quote: '11.4', confidence: 0.95 },
    gestational_age_weeks: { value: 26, source_quote: '26 wks', confidence: 0.96 },
  });
  const voice = makeEmptyVoice({
    originalTranscript: 'Routine checkup, feeling well, normal fetal movement, no headache or bleeding.',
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
      severe_headache: 'no headache',
      vaginal_bleeding: 'no headache or bleeding',
    },
  });
  const normalized = normalizeClinicalInputs({ voiceData: voice, ancData: anc });
  const evalResult = evaluateClinicalRules(normalized);
  assert.equal(evalResult.provisionalTriageCategory, 'ROUTINE');
});

test('MaterniQ exploratory risk cluster computes cleanly and never overrides EMERGENCY rule', () => {
  const anc = makeEmptyANC({
    blood_pressure: { systolic: 114, diastolic: 72, unit: 'mmHg', source_quote: '114/72', confidence: 0.95 },
    hemoglobin: { value: 11.5, unit: 'g/dL', source_quote: '11.5', confidence: 0.95 },
    gestational_age_weeks: { value: 30, source_quote: '30 wks', confidence: 0.95 },
  });
  const voice = makeEmptyVoice({
    originalTranscript: 'Patient has heavy vaginal bleeding right now.',
    reportedSymptoms: { ...makeEmptyVoice().reportedSymptoms, vaginal_bleeding: true },
    symptomQuotes: { vaginal_bleeding: 'heavy vaginal bleeding right now' },
  });
  const normalized = normalizeClinicalInputs({ voiceData: voice, ancData: anc });
  const evalResult = evaluateClinicalRules(normalized);
  const mq = computeMaterniQProfile({ age: 24, normalized });

  assert.equal(mq.available, true);
  assert.equal(mq.clusterId, 0); // Low-variance vitals cluster
  assert.equal(evalResult.provisionalTriageCategory, 'EMERGENCY'); // Acute bleeding STILL EMERGENCY!
});

test('Simulated multilingual voice extraction detects Hindi/Punjabi positive symptoms and explicit negations accurately', () => {
  const res = runSimulatedVoiceAnalysis(
    'Patient keh rahi hai ke bachay ki movement kal se kam ho gayi hai, lekin koi bleeding nahi hai aur no headache.',
  );
  assert.equal(res.languageDetected, 'Hindi/Punjabi mixed');
  assert.equal(res.reportedSymptoms.reduced_fetal_movement, true);
  assert.equal(res.reportedSymptoms.vaginal_bleeding, false);
  assert.equal(res.reportedSymptoms.severe_headache, false);
  assert.equal(res.reportedSymptoms.convulsions, null);
  assert.ok(res.negatedSymptoms.includes('vaginal_bleeding'));
  assert.ok(res.symptomQuotes.reduced_fetal_movement?.includes('bachay ki movement'));
});

test('Clinician manual vitals override low-confidence OCR values with verified confidence', () => {
  const anc = makeEmptyANC({
    blood_pressure: { systolic: 168, diastolic: 112, unit: 'mmHg', source_quote: 'smudged', confidence: 0.38 },
    hemoglobin: { value: null, unit: 'g/dL', source_quote: null, confidence: 0 },
    gestational_age_weeks: { value: 32, source_quote: '32 wks', confidence: 0.9 },
  });
  const normalized = normalizeClinicalInputs({
    voiceData: null,
    ancData: anc,
    manual: {
      systolicBp: 146,
      diastolicBp: 94,
      hemoglobin: 10.4,
    },
  });
  assert.equal(normalized.systolicBp.value, 146);
  assert.equal(normalized.systolicBp.source, 'manual_entry');
  assert.equal(normalized.systolicBp.confidence, 1);
  assert.equal(normalized.hemoglobin.value, 10.4);
  const evalResult = evaluateClinicalRules(normalized);
  assert.equal(evalResult.provisionalTriageCategory, 'URGENT');
  assert.ok(evalResult.findings.some((f) => f.ruleId === 'WHO-HTN-002' && f.status === 'verified'));
  assert.ok(evalResult.findings.every((f) => f.ruleId !== 'WHO-HTN-001' || f.status !== 'verified'));
});

test('Disabled governance rules are skipped during deterministic evaluation', () => {
  const anc = makeEmptyANC({
    blood_pressure: { systolic: 118, diastolic: 76, unit: 'mmHg', source_quote: '118/76', confidence: 0.95 },
    hemoglobin: { value: 9.6, unit: 'g/dL', source_quote: 'Hb 9.6', confidence: 0.94 },
    gestational_age_weeks: { value: 30, source_quote: '30 wks', confidence: 0.95 },
  });
  const normalized = normalizeClinicalInputs({ voiceData: null, ancData: anc });
  const customRules = DEFAULT_CLINICAL_RULES.map((r) =>
    r.ruleId === 'MOHFW-ANM-011' ? { ...r, enabled: false } : r,
  );
  const evalResult = evaluateClinicalRules(normalized, customRules);
  assert.equal(evalResult.findings.some((f) => f.ruleId === 'MOHFW-ANM-011'), false);
  assert.equal(evalResult.provisionalTriageCategory, 'ROUTINE');
});

test('Boundary thresholds: BP 160/110 and Hb 6.9 trigger EMERGENCY while BP 140/90 and Hb 7.0 trigger URGENT', () => {
  const emergencyAnc = makeEmptyANC({
    blood_pressure: { systolic: 160, diastolic: 100, unit: 'mmHg', source_quote: '160/100', confidence: 0.95 },
    hemoglobin: { value: 6.9, unit: 'g/dL', source_quote: '6.9', confidence: 0.95 },
    gestational_age_weeks: { value: 34, source_quote: '34w', confidence: 0.95 },
  });
  const emergencyEval = evaluateClinicalRules(normalizeClinicalInputs({ voiceData: null, ancData: emergencyAnc }));
  assert.equal(emergencyEval.provisionalTriageCategory, 'EMERGENCY');
  assert.ok(emergencyEval.findings.some((f) => f.ruleId === 'WHO-HTN-001' && f.status === 'verified'));
  assert.ok(emergencyEval.findings.some((f) => f.ruleId === 'MOHFW-ANM-010' && f.status === 'verified'));

  const urgentAnc = makeEmptyANC({
    blood_pressure: { systolic: 140, diastolic: 90, unit: 'mmHg', source_quote: '140/90', confidence: 0.95 },
    hemoglobin: { value: 7.0, unit: 'g/dL', source_quote: '7.0', confidence: 0.95 },
    gestational_age_weeks: { value: 34, source_quote: '34w', confidence: 0.95 },
  });
  const urgentEval = evaluateClinicalRules(normalizeClinicalInputs({ voiceData: null, ancData: urgentAnc }));
  assert.equal(urgentEval.provisionalTriageCategory, 'URGENT');
  assert.ok(urgentEval.findings.some((f) => f.ruleId === 'WHO-HTN-002' && f.status === 'verified'));
  assert.ok(urgentEval.findings.some((f) => f.ruleId === 'MOHFW-ANM-011' && f.status === 'verified'));
});
