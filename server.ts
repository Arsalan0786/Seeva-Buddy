import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  DEFAULT_CLINICAL_RULES,
  evaluateClinicalRules,
  normalizeClinicalInputs,
  reconcileVerificationWithFindings,
} from './src/clinical/rulesEngine.ts';
import { computeMaterniQProfile } from './src/clinical/materniq.ts';
import {
  extractAncCardDocument,
  generateClinicalSummaryText,
  isGeminiConfigured,
  transcribeAndAnalyzeVoice,
  verifyEvidencePass,
} from './server/aiPipeline.ts';
import type {
  ANCCardExtractionResult,
  ClinicalRuleDefinition,
  ReferralRecord,
  ReferralStatus,
  TriageAssessmentRecord,
  VoiceExtractionResult,
} from './src/types/clinical.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '16mb' }));

// Security headers compatible with iframe preview hosting
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=()');
  next();
});

// Simple per-IP in-memory rate limiter for API endpoints (120 req/min) with periodic cleanup
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(req: express.Request, res: express.Response, next: express.NextFunction) {
  const ip = req.ip || 'local';
  const now = Date.now();
  if (rateBuckets.size > 500) {
    for (const [key, entry] of rateBuckets.entries()) {
      if (now > entry.resetAt) rateBuckets.delete(key);
    }
  }
  const bucket = rateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  if (bucket.count >= 120) {
    return res.status(429).json({ error: 'Too many requests. Please wait a moment and retry.' });
  }
  bucket.count += 1;
  return next();
}
app.use('/api/v1', rateLimit);

// Server-side in-memory store for REST API endpoints (client also persists to Firestore when signed in)
const serverAssessments: TriageAssessmentRecord[] = [];
const serverReferrals: ReferralRecord[] = [];

const allowedAudioMimes = new Set([
  'audio/webm',
  'audio/mp3',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
]);

const allowedDocMimes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf']);

const transcribeSchema = z.object({
  audioBase64: z.string().max(14_000_000).optional(),
  mimeType: z.string().max(64).optional(),
  transcriptText: z.string().max(5000).optional(),
  preferredLanguage: z.string().max(32).optional(),
  forceSimulated: z.boolean().optional(),
});

const extractDocSchema = z.object({
  imageBase64: z.string().max(14_000_000).optional(),
  mimeType: z.string().max(64).optional(),
  forceSimulated: z.boolean().optional(),
});

const referralCreateSchema = z.object({
  id: z.string().max(128).optional(),
  assessmentId: z.string().min(1).max(128),
  patientId: z.string().min(1).max(128),
  patientCode: z.string().min(1).max(64),
  patientName: z.string().max(120).default(''),
  gestationalAgeWeeks: z.number().nullable().default(null),
  referringFacility: z.string().min(1).max(160),
  destinationHospital: z.string().min(1).max(160),
  triageCategory: z.enum(['EMERGENCY', 'URGENT', 'ROUTINE', 'INSUFFICIENT_INFORMATION']),
  reasonForReferral: z.string().min(1).max(1500),
  presentingComplaints: z.string().max(1500).default(''),
  relevantHistory: z.string().max(1500).default(''),
  vitalSignsSummary: z.string().max(1000).default(''),
  dangerSignsSummary: z.array(z.string().max(300)).max(20).default([]),
  supportingEvidenceSummary: z.array(z.string().max(500)).max(20).default([]),
  clinicianConfirmedNotes: z.string().max(1500).default(''),
  responsibleWorker: z.string().min(1).max(120),
});

const referralPatchSchema = z.object({
  status: z
    .enum([
      'Draft',
      'Awaiting clinician review',
      'Referred',
      'Hospital acknowledged',
      'Patient received',
      'Assessment completed',
      'Follow-up required',
    ])
    .optional(),
  destinationHospital: z.string().max(160).optional(),
  followUpNotes: z.string().max(2000).optional(),
  acknowledgedBy: z.string().max(120).optional(),
  actorName: z.string().max(120).optional(),
  actorRole: z
    .enum(['ASHA Worker', 'ANM / Nurse', 'Medical Officer', 'Hospital Administrator'])
    .optional(),
  note: z.string().max(1000).optional(),
});

// GET /api/v1/health
app.get('/api/v1/health', (_req, res) => {
  res.json({
    status: 'ok',
    geminiConfigured: isGeminiConfigured(),
    rulesVersion: 'WHO-IMPAC-2e / MoHFW-2023.1',
    rulesCount: DEFAULT_CLINICAL_RULES.length,
  });
});

// POST /api/v1/audio/transcribe
app.post('/api/v1/audio/transcribe', async (req, res) => {
  const parsed = transcribeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid audio transcription request payload.' });
  }
  const { audioBase64, mimeType, transcriptText, preferredLanguage, forceSimulated } = parsed.data;
  if (mimeType && !allowedAudioMimes.has(mimeType.toLowerCase())) {
    return res.status(400).json({ error: `Unsupported audio MIME type: ${mimeType}` });
  }
  try {
    const result = await transcribeAndAnalyzeVoice({
      audioBase64,
      mimeType,
      transcriptText,
      preferredLanguage,
      forceSimulated,
    });
    return res.json(result);
  } catch (err) {
    console.error('[audio/transcribe] error:', err instanceof Error ? err.message : 'unknown');
    return res.status(502).json({
      error: 'Unable to process audio via Gemini API. Verify API key or switch to Simulated Demo Mode.',
    });
  }
});

// POST /api/v1/documents/extract
app.post('/api/v1/documents/extract', async (req, res) => {
  const parsed = extractDocSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid ANC document extraction payload.' });
  }
  const { imageBase64, mimeType, forceSimulated } = parsed.data;
  if (mimeType && !allowedDocMimes.has(mimeType.toLowerCase())) {
    return res.status(400).json({ error: `Unsupported document MIME type: ${mimeType}` });
  }
  try {
    const result = await extractAncCardDocument({
      imageBase64,
      mimeType,
      forceSimulated,
    });
    return res.json(result);
  } catch (err) {
    console.error('[documents/extract] error:', err instanceof Error ? err.message : 'unknown');
    return res.status(502).json({
      error: 'Unable to extract ANC document via Gemini API. Verify API key or switch to Simulated Demo Mode.',
    });
  }
});

// POST /api/v1/clinical/normalize
app.post('/api/v1/clinical/normalize', (req, res) => {
  try {
    const normalized = normalizeClinicalInputs({
      patientGestationalAgeWeeks: req.body?.patientGestationalAgeWeeks ?? null,
      voiceData: req.body?.voiceData ?? null,
      ancData: req.body?.ancData ?? null,
      manual: req.body?.manual ?? undefined,
    });
    return res.json(normalized);
  } catch {
    return res.status(400).json({ error: 'Could not normalize clinical inputs.' });
  }
});

// POST /api/v1/clinical/evaluate
app.post('/api/v1/clinical/evaluate', (req, res) => {
  try {
    const { normalizedData, rules } = req.body ?? {};
    if (!normalizedData) {
      return res.status(400).json({ error: 'normalizedData is required.' });
    }
    const evaluation = evaluateClinicalRules(
      normalizedData,
      Array.isArray(rules) && rules.length > 0 ? rules : DEFAULT_CLINICAL_RULES,
    );
    return res.json(evaluation);
  } catch {
    return res.status(400).json({ error: 'Clinical rules evaluation failed.' });
  }
});

// POST /api/v1/clinical/verify
app.post('/api/v1/clinical/verify', async (req, res) => {
  try {
    const { findings, originalTranscript, ancSourceQuotes, forceSimulated } = req.body ?? {};
    if (!Array.isArray(findings)) {
      return res.status(400).json({ error: 'findings array is required.' });
    }
    const { verifications, usedFallback } = await verifyEvidencePass({
      findings,
      originalTranscript: typeof originalTranscript === 'string' ? originalTranscript : '',
      ancSourceQuotes: Array.isArray(ancSourceQuotes) ? ancSourceQuotes : [],
      forceSimulated: Boolean(forceSimulated),
    });
    return res.json({ verifications, usedFallback });
  } catch (err) {
    console.error('[clinical/verify] error:', err instanceof Error ? err.message : 'unknown');
    return res.status(502).json({ error: 'Independent evidence verification pass failed.' });
  }
});

const isRecordObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const triageGenerateSchema = z.object({
  patient: z.object({
    id: z.string().max(128).optional(),
    patientCode: z.string().trim().min(2).max(64),
    displayName: z.string().max(120).optional(),
    age: z.number().min(10).max(70).nullable().optional(),
    gestationalAgeWeeks: z.number().min(1).max(46).nullable().optional(),
    facilityName: z.string().max(160).optional(),
    assignedWorkerName: z.string().max(120).optional(),
    assessmentDate: z.string().max(32).optional(),
  }),
  voiceData: z.custom<VoiceExtractionResult>(isRecordObject).nullable().optional(),
  ancData: z.custom<ANCCardExtractionResult>(isRecordObject).nullable().optional(),
  manual: z
    .custom<Parameters<typeof normalizeClinicalInputs>[0]['manual']>(isRecordObject)
    .optional(),
  rules: z.array(z.custom<ClinicalRuleDefinition>(isRecordObject)).max(50).optional(),
  materniqEnabled: z.boolean().optional(),
  forceSimulated: z.boolean().optional(),
});

// POST /api/v1/triage/generate — Full orchestrated pipeline (Services 3 -> 4 -> 5 -> 6 + MaterniQ)
app.post('/api/v1/triage/generate', async (req, res) => {
  try {
    const parsedReq = triageGenerateSchema.safeParse(req.body);
    if (!parsedReq.success) {
      return res.status(400).json({ error: 'Invalid triage assessment payload. Ensure Patient ID and valid vital ranges are provided.' });
    }
    const {
      patient,
      voiceData,
      ancData,
      manual,
      rules,
      materniqEnabled = true,
      forceSimulated = false,
    } = parsedReq.data;

    // 1. Service 3: Normalize clinical values
    const normalized = normalizeClinicalInputs({
      patientGestationalAgeWeeks: patient.gestationalAgeWeeks ?? null,
      voiceData: voiceData ?? null,
      ancData: ancData ?? null,
      manual,
    });

    // 2. Service 4: Deterministic clinical rules engine
    const activeRules = Array.isArray(rules) && rules.length > 0 ? rules : DEFAULT_CLINICAL_RULES;
    const evaluation = evaluateClinicalRules(normalized, activeRules);

    // 3. Service 5: Independent evidence verification pass
    const ancSourceQuotes = [
      ancData?.blood_pressure?.source_quote,
      ancData?.hemoglobin?.source_quote,
      ancData?.gestational_age_weeks?.source_quote,
      ancData?.weight_kg?.source_quote,
      ...(ancData?.recorded_symptoms ?? []),
      ...(ancData?.medical_history ?? []),
    ].filter((q): q is string => Boolean(q));

    const { verifications, usedFallback } = await verifyEvidencePass({
      findings: evaluation.findings,
      originalTranscript: voiceData?.originalTranscript ?? '',
      ancSourceQuotes,
      forceSimulated: Boolean(forceSimulated),
    });

    // 4. Service 6: Reconcile verification & compute transparent triage category
    const reconciled = reconcileVerificationWithFindings(
      evaluation,
      verifications,
      normalized.missingCoreFields,
    );

    // 5. Optional MaterniQ exploratory analytics (never overrides emergency rules)
    const materniq = computeMaterniQProfile({
      age: typeof patient.age === 'number' ? patient.age : null,
      normalized,
      enabled: Boolean(materniqEnabled),
    });

    // 6. Generate concise handoff summary (transparently mark simulated_demo if fallback was used)
    const aiMode: 'gemini' | 'simulated_demo' =
      !forceSimulated && isGeminiConfigured() && !usedFallback ? 'gemini' : 'simulated_demo';

    const clinicalSummary = await generateClinicalSummaryText({
      patientCode: patient.patientCode,
      gestationalAgeWeeks: normalized.gestationalAgeWeeks.value,
      facilityName: patient.facilityName || 'Primary Health Center',
      triageCategory: reconciled.triageCategory,
      triageRationale: reconciled.triageRationale,
      normalized,
      findings: reconciled.findings,
      forceSimulated: aiMode === 'simulated_demo',
    });

    const nowIso = new Date().toISOString();
    const record: TriageAssessmentRecord = {
      id: `asmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      patientId: patient.id || `pat-${Date.now()}`,
      patientCode: patient.patientCode,
      patientName: patient.displayName || patient.patientCode,
      gestationalAgeWeeks: normalized.gestationalAgeWeeks.value,
      facilityName: patient.facilityName || 'Primary Health Center',
      workerName: patient.assignedWorkerName || 'Frontline Health Worker',
      assessmentDate: patient.assessmentDate || nowIso.slice(0, 10),
      createdAt: nowIso,
      updatedAt: nowIso,
      status: 'completed',
      aiMode,
      triageCategory: reconciled.triageCategory,
      triageRationale: reconciled.triageRationale,
      voiceData: voiceData ?? null,
      ancData: ancData ?? null,
      normalizedData: normalized,
      findings: reconciled.findings,
      verifications,
      materniq,
      clinicalSummary,
      missingInformation: normalized.missingCoreFields,
      requiresHumanReview: reconciled.requiresHumanReview,
    };

    serverAssessments.unshift(record);
    return res.status(201).json(record);
  } catch (err) {
    console.error('[triage/generate] error:', err instanceof Error ? err.message : 'unknown');
    return res.status(500).json({ error: 'Triage assessment pipeline encountered an error.' });
  }
});

// Assessments REST endpoints
app.post('/api/v1/assessments', (req, res) => {
  const body = req.body as Partial<TriageAssessmentRecord> | undefined;
  if (typeof body?.id !== 'string' || !body.id.trim() || typeof body?.patientCode !== 'string' || !body.patientCode.trim()) {
    return res.status(400).json({ error: 'Assessment id and patientCode are required.' });
  }
  const assessment = body as TriageAssessmentRecord;
  const existingIdx = serverAssessments.findIndex((a) => a.id === assessment.id);
  if (existingIdx >= 0) {
    serverAssessments[existingIdx] = assessment;
  } else {
    serverAssessments.unshift(assessment);
  }
  return res.status(201).json(assessment);
});

app.get('/api/v1/assessments', (_req, res) => {
  return res.json({ items: serverAssessments });
});

app.get('/api/v1/assessments/:assessmentId', (req, res) => {
  const found = serverAssessments.find((a) => a.id === req.params.assessmentId);
  if (!found) return res.status(404).json({ error: 'Assessment not found.' });
  return res.json(found);
});

// Referrals REST endpoints
app.post('/api/v1/referrals', (req, res) => {
  const parsed = referralCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid referral payload.' });
  }
  const nowIso = new Date().toISOString();
  const data = parsed.data;
  const referralId = data.id || `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const referral: ReferralRecord = {
    id: referralId,
    assessmentId: data.assessmentId,
    patientId: data.patientId,
    patientCode: data.patientCode,
    patientName: data.patientName || data.patientCode,
    gestationalAgeWeeks: data.gestationalAgeWeeks,
    referringFacility: data.referringFacility,
    destinationHospital: data.destinationHospital,
    triageCategory: data.triageCategory,
    status: 'Referred',
    reasonForReferral: data.reasonForReferral,
    presentingComplaints: data.presentingComplaints,
    relevantHistory: data.relevantHistory,
    vitalSignsSummary: data.vitalSignsSummary,
    dangerSignsSummary: data.dangerSignsSummary,
    supportingEvidenceSummary: data.supportingEvidenceSummary,
    clinicianConfirmedNotes: data.clinicianConfirmedNotes,
    responsibleWorker: data.responsibleWorker,
    followUpNotes: '',
    createdAt: nowIso,
    updatedAt: nowIso,
    events: [
      {
        id: `ev-${Date.now()}`,
        referralId,
        fromStatus: 'Created',
        toStatus: 'Referred',
        actorName: data.responsibleWorker,
        actorRole: 'ANM / Nurse',
        note: 'Referral created and dispatched via Seeva Buddy.',
        timestamp: nowIso,
      },
    ],
  };
  serverReferrals.unshift(referral);
  return res.status(201).json(referral);
});

app.get('/api/v1/referrals', (_req, res) => {
  return res.json({ items: serverReferrals });
});

app.patch('/api/v1/referrals/:referralId', (req, res) => {
  const parsed = referralPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid referral update payload.' });
  }
  const idx = serverReferrals.findIndex((r) => r.id === req.params.referralId);
  if (idx < 0) return res.status(404).json({ error: 'Referral not found.' });

  const current = serverReferrals[idx];
  const nowIso = new Date().toISOString();
  const nextStatus: ReferralStatus = parsed.data.status ?? current.status;
  const updated: ReferralRecord = {
    ...current,
    status: nextStatus,
    destinationHospital: parsed.data.destinationHospital ?? current.destinationHospital,
    followUpNotes: parsed.data.followUpNotes ?? current.followUpNotes,
    acknowledgedBy: parsed.data.acknowledgedBy ?? current.acknowledgedBy,
    updatedAt: nowIso,
    events: [
      ...current.events,
      {
        id: `ev-${Date.now()}`,
        referralId: current.id,
        fromStatus: current.status,
        toStatus: nextStatus,
        actorName: parsed.data.actorName || 'Duty Clinician',
        actorRole: parsed.data.actorRole || 'Medical Officer',
        note: parsed.data.note || `Updated status to ${nextStatus}`,
        timestamp: nowIso,
      },
    ],
  };
  serverReferrals[idx] = updated;
  return res.json(updated);
});

// Analytics overview endpoint
app.get('/api/v1/analytics/overview', (_req, res) => {
  const triageDistribution = {
    EMERGENCY: serverAssessments.filter((a) => a.triageCategory === 'EMERGENCY').length,
    URGENT: serverAssessments.filter((a) => a.triageCategory === 'URGENT').length,
    ROUTINE: serverAssessments.filter((a) => a.triageCategory === 'ROUTINE').length,
    INSUFFICIENT_INFORMATION: serverAssessments.filter(
      (a) => a.triageCategory === 'INSUFFICIENT_INFORMATION',
    ).length,
  };
  return res.json({
    totalAssessments: serverAssessments.length,
    totalReferrals: serverReferrals.length,
    triageDistribution,
  });
});

// Clean JSON syntax error handler so malformed JSON returns 400 JSON instead of HTML 500
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    if (err instanceof SyntaxError && 'status' in err) {
      return res.status(400).json({ error: 'Malformed JSON request body.' });
    }
    return next(err);
  },
);

async function startServer() {
  const PORT = Number(process.env.PORT || 3000);
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Seeva Buddy listening on http://localhost:${PORT}`);
  });
}

startServer();
