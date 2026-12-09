import { GoogleGenAI, Type } from '@google/genai';
import type {
  ANCCardExtractionResult,
  DangerSignFinding,
  EvidenceVerificationItem,
  NormalizedClinicalData,
  TriageCategory,
  VoiceExtractionResult,
} from '../src/types/clinical.ts';

/**
 * Dedicated Server-Side AI Service Layer
 * Keeps all Gemini model calls isolated behind typed service interfaces so models
 * can be upgraded or swapped without modifying UI or deterministic clinical logic.
 *
 * Models (per @google/genai guidance):
 * - Audio Transcription: 'gemini-3.5-transcribe'
 * - Multimodal ANC Card Extraction, Symptom Structuring, Independent Verification, Summary: 'gemini-4-hydrogen'
 */

let cachedClient: GoogleGenAI | null = null;

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key.length > 10);
}

function getAiClient(): GoogleGenAI {
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  try {
    const trimmed = (raw || '').trim();
    if (!trimmed) return fallback;
    return JSON.parse(trimmed) as T;
  } catch {
    return fallback;
  }
}

/**
 * Service 1 — Audio Processing & Multilingual Clinical Extraction
 */
export async function transcribeAndAnalyzeVoice(params: {
  audioBase64?: string;
  mimeType?: string;
  transcriptText?: string;
  preferredLanguage?: string;
  forceSimulated?: boolean;
}): Promise<VoiceExtractionResult> {
  const { audioBase64, mimeType, transcriptText, forceSimulated } = params;

  if (forceSimulated || !isGeminiConfigured()) {
    return runSimulatedVoiceAnalysis(transcriptText || '');
  }

  const ai = getAiClient();
  let originalTranscript = (transcriptText || '').trim();

  // Step 1A: If raw audio provided, transcribe via gemini-3.5-transcribe preserving Hindi/Punjabi/English
  if (audioBase64 && mimeType) {
    const transcribeRes = await callWithTransientRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: 'Transcribe this maternal healthcare voice recording verbatim in its original language (Hindi, Punjabi, English, or mixed). Do not translate or omit hesitations or negations.',
            },
          ],
        },
      }),
    );
    const transcribed = (transcribeRes.text || '').trim();
    if (transcribed) {
      originalTranscript = transcribed;
    }
  }

  if (!originalTranscript) {
    return runSimulatedVoiceAnalysis('');
  }

  // Step 1B: Extract structured symptoms, exact quotes, negations, and uncertainty via gemini-4-hydrogen
  const structuredRes = await callWithTransientRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
    contents: `Analyze this maternal frontline healthcare voice transcript and extract structured clinical observations.
CRITICAL RULES:
- Preserve originalTranscript verbatim.
- Produce a clear, concise normalizedEnglishTranscript.
- For each boolean symptom field, return true ONLY if positively reported, false ONLY if explicitly negated/denied, and null if NOT mentioned.
- NEVER invent symptoms or quotes. Every quote in symptomQuotes MUST be an exact verbatim substring from originalTranscript.
- Record uncertain or inaudible statements in uncertainStatements.

Original Transcript:
"""
${originalTranscript}
"""`,
    config: {
      systemInstruction:
        'You are a strict maternal clinical documentation assistant. Never diagnose, never invent missing facts, and distinguish explicit negations from missing mentions.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          normalizedEnglishTranscript: { type: Type.STRING },
          languageDetected: { type: Type.STRING },
          reportedSymptoms: {
            type: Type.OBJECT,
            properties: {
              severe_headache: { type: Type.BOOLEAN, nullable: true },
              visual_disturbances: { type: Type.BOOLEAN, nullable: true },
              vaginal_bleeding: { type: Type.BOOLEAN, nullable: true },
              reduced_fetal_movement: { type: Type.BOOLEAN, nullable: true },
              convulsions: { type: Type.BOOLEAN, nullable: true },
              severe_abdominal_pain: { type: Type.BOOLEAN, nullable: true },
              fever_or_infection: { type: Type.BOOLEAN, nullable: true },
              difficulty_breathing: { type: Type.BOOLEAN, nullable: true },
            },
          },
          symptomQuotesList: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                key: { type: Type.STRING },
                exactQuote: { type: Type.STRING },
              },
            },
          },
          negatedSymptoms: { type: Type.ARRAY, items: { type: Type.STRING } },
          uncertainStatements: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
    }),
  );

  const parsed = safeJsonParse<Record<string, unknown>>(structuredRes.text, {});
  const reported = (parsed.reportedSymptoms ?? {}) as Record<string, boolean | null | undefined>;
  const quotesRecord: Record<string, string> = {};
  if (Array.isArray(parsed.symptomQuotesList)) {
    for (const item of parsed.symptomQuotesList as Array<{ key?: string; exactQuote?: string }>) {
      if (item?.key && typeof item?.exactQuote === 'string' && originalTranscript.toLowerCase().includes(item.exactQuote.toLowerCase())) {
        quotesRecord[item.key] = item.exactQuote;
      }
    }
  }

  return {
    originalTranscript,
    normalizedEnglishTranscript:
      typeof parsed.normalizedEnglishTranscript === 'string' && parsed.normalizedEnglishTranscript
        ? parsed.normalizedEnglishTranscript
        : originalTranscript,
    languageDetected:
      typeof parsed.languageDetected === 'string' && parsed.languageDetected
        ? parsed.languageDetected
        : 'Multilingual',
    reportedSymptoms: {
      severe_headache: reported.severe_headache ?? null,
      visual_disturbances: reported.visual_disturbances ?? null,
      vaginal_bleeding: reported.vaginal_bleeding ?? null,
      reduced_fetal_movement: reported.reduced_fetal_movement ?? null,
      convulsions: reported.convulsions ?? null,
      severe_abdominal_pain: reported.severe_abdominal_pain ?? null,
      fever_or_infection: reported.fever_or_infection ?? null,
      difficulty_breathing: reported.difficulty_breathing ?? null,
    },
    symptomQuotes: quotesRecord,
    negatedSymptoms: Array.isArray(parsed.negatedSymptoms) ? (parsed.negatedSymptoms as string[]) : [],
    uncertainStatements: Array.isArray(parsed.uncertainStatements) ? (parsed.uncertainStatements as string[]) : [],
    aiMode: 'gemini',
  };
}

/**
 * Service 2 — Handwritten ANC Card Multimodal Extraction
 */
export async function extractAncCardDocument(params: {
  imageBase64?: string;
  mimeType?: string;
  forceSimulated?: boolean;
}): Promise<ANCCardExtractionResult> {
  const { imageBase64, mimeType, forceSimulated } = params;

  if (forceSimulated || !isGeminiConfigured() || !imageBase64 || !mimeType) {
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
      extraction_warnings: [
        'Simulated demo extraction mode active — review or enter handwritten ANC measurements manually.',
      ],
      aiMode: 'simulated_demo',
    };
  }

  const ai = getAiClient();
  const response = await callWithTransientRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: imageBase64,
            },
          },
          {
            text: `Extract handwritten and printed clinical measurements from this Antenatal Care (ANC) card image.
CRITICAL SAFETY RULES:
- Use null for ANY blank, smudged, illegible, or unavailable measurement.
- NEVER guess or hallucinate handwritten numbers.
- Provide exact OCR text in source_quote and a calibrated confidence score between 0.0 and 1.0.
- Add clear warnings to extraction_warnings whenever a field is blank, smudged, or ambiguous.`,
          },
        ],
      },
      config: {
        systemInstruction:
          'You are a medical document OCR extractor for antenatal care cards. Strict anti-hallucination policy: return null rather than guessing any unreadable number.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            blood_pressure: {
              type: Type.OBJECT,
              properties: {
                systolic: { type: Type.NUMBER, nullable: true },
                diastolic: { type: Type.NUMBER, nullable: true },
                source_quote: { type: Type.STRING, nullable: true },
                confidence: { type: Type.NUMBER },
              },
            },
            hemoglobin: {
              type: Type.OBJECT,
              properties: {
                value: { type: Type.NUMBER, nullable: true },
                source_quote: { type: Type.STRING, nullable: true },
                confidence: { type: Type.NUMBER },
              },
            },
            gestational_age_weeks: {
              type: Type.OBJECT,
              properties: {
                value: { type: Type.NUMBER, nullable: true },
                source_quote: { type: Type.STRING, nullable: true },
                confidence: { type: Type.NUMBER },
              },
            },
            weight_kg: {
              type: Type.OBJECT,
              properties: {
                value: { type: Type.NUMBER, nullable: true },
                source_quote: { type: Type.STRING, nullable: true },
                confidence: { type: Type.NUMBER },
              },
            },
            blood_sugar_mg_dl: {
              type: Type.OBJECT,
              properties: {
                value: { type: Type.NUMBER, nullable: true },
                source_quote: { type: Type.STRING, nullable: true },
                confidence: { type: Type.NUMBER },
              },
            },
            temperature_c: {
              type: Type.OBJECT,
              properties: {
                value: { type: Type.NUMBER, nullable: true },
                source_quote: { type: Type.STRING, nullable: true },
                confidence: { type: Type.NUMBER },
              },
            },
            medical_history: { type: Type.ARRAY, items: { type: Type.STRING } },
            previous_complications: { type: Type.ARRAY, items: { type: Type.STRING } },
            recorded_symptoms: { type: Type.ARRAY, items: { type: Type.STRING } },
            extraction_warnings: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    }),
  );

  interface AncCardRawPayload {
    blood_pressure?: { systolic?: number | null; diastolic?: number | null; source_quote?: string | null; confidence?: number };
    hemoglobin?: { value?: number | null; source_quote?: string | null; confidence?: number };
    gestational_age_weeks?: { value?: number | null; source_quote?: string | null; confidence?: number };
    weight_kg?: { value?: number | null; source_quote?: string | null; confidence?: number };
    blood_sugar_mg_dl?: { value?: number | null; source_quote?: string | null; confidence?: number };
    temperature_c?: { value?: number | null; source_quote?: string | null; confidence?: number };
    medical_history?: string[];
    previous_complications?: string[];
    recorded_symptoms?: string[];
    extraction_warnings?: string[];
  }

  const parsed = safeJsonParse<AncCardRawPayload>(response.text, {});
  return {
    imageUrls: [],
    blood_pressure: {
      systolic: parsed.blood_pressure?.systolic ?? null,
      diastolic: parsed.blood_pressure?.diastolic ?? null,
      unit: 'mmHg',
      source_quote: parsed.blood_pressure?.source_quote ?? null,
      confidence: Number(parsed.blood_pressure?.confidence ?? 0),
    },
    hemoglobin: {
      value: parsed.hemoglobin?.value ?? null,
      unit: 'g/dL',
      source_quote: parsed.hemoglobin?.source_quote ?? null,
      confidence: Number(parsed.hemoglobin?.confidence ?? 0),
    },
    gestational_age_weeks: {
      value: parsed.gestational_age_weeks?.value ?? null,
      source_quote: parsed.gestational_age_weeks?.source_quote ?? null,
      confidence: Number(parsed.gestational_age_weeks?.confidence ?? 0),
    },
    weight_kg: {
      value: parsed.weight_kg?.value ?? null,
      source_quote: parsed.weight_kg?.source_quote ?? null,
      confidence: Number(parsed.weight_kg?.confidence ?? 0),
    },
    blood_sugar_mg_dl: {
      value: parsed.blood_sugar_mg_dl?.value ?? null,
      source_quote: parsed.blood_sugar_mg_dl?.source_quote ?? null,
      confidence: Number(parsed.blood_sugar_mg_dl?.confidence ?? 0),
    },
    temperature_c: {
      value: parsed.temperature_c?.value ?? null,
      source_quote: parsed.temperature_c?.source_quote ?? null,
      confidence: Number(parsed.temperature_c?.confidence ?? 0),
    },
    medical_history: Array.isArray(parsed.medical_history) ? parsed.medical_history : [],
    previous_complications: Array.isArray(parsed.previous_complications)
      ? parsed.previous_complications
      : [],
    recorded_symptoms: Array.isArray(parsed.recorded_symptoms) ? parsed.recorded_symptoms : [],
    extraction_warnings: Array.isArray(parsed.extraction_warnings) ? parsed.extraction_warnings : [],
    aiMode: 'gemini',
  };
}

/**
 * Service 5 — Independent Evidence Verification Pass (Pass 2)
 * Strictly checks whether each deterministic rule finding is backed by exact verbatim evidence
 * in the original voice transcript, ANC card OCR quotes, or clinician manual entries.
 */
async function callWithTransientRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429') || msg.includes('high demand');
    if (isTransient) {
      await new Promise((r) => setTimeout(r, 700));
      return await fn();
    }
    throw err;
  }
}

export async function verifyEvidencePass(params: {
  findings: DangerSignFinding[];
  originalTranscript: string;
  ancSourceQuotes: string[];
  forceSimulated?: boolean;
}): Promise<{ verifications: EvidenceVerificationItem[]; usedFallback: boolean }> {
  const { findings, originalTranscript, ancSourceQuotes, forceSimulated } = params;
  const actionable = findings.filter(
    (f) => f.status === 'verified' || f.status === 'requires_human_review',
  );

  if (actionable.length === 0) return { verifications: [], usedFallback: Boolean(forceSimulated || !isGeminiConfigured()) };

  if (forceSimulated || !isGeminiConfigured()) {
    return {
      verifications: runDeterministicEvidenceAudit(actionable, originalTranscript, ancSourceQuotes),
      usedFallback: true,
    };
  }

  const ai = getAiClient();
  const prompt = `Perform an independent evidence verification audit on maternal clinical rule findings.
CRITICAL RULES:
- For each finding, verify whether exact supporting evidence exists in the Original Voice Transcript or ANC Card OCR Quotes.
- exact_original_quote MUST appear verbatim in the source text; NEVER invent or paraphrase a quote.
- NEVER invent new findings or upgrade a triage severity.
- Set verification_status strictly to one of: "supported", "unsupported", "contradictory", or "needs_human_review".

Original Voice Transcript:
"""
${originalTranscript || '(none provided)'}
"""

ANC Card OCR Quotes:
${ancSourceQuotes.length > 0 ? ancSourceQuotes.map((q, i) => `${i + 1}. ${q}`).join('\n') : '(none provided)'}

Findings to Verify:
${JSON.stringify(
  actionable.map((f) => ({
    rule_id: f.ruleId,
    flag: f.indicatorKey,
    indicator: f.clinicalIndicator,
    measuredValue: f.measuredValue,
    claimedQuote: f.originalQuote,
    sourceDocument: f.sourceDocument,
  })),
  null,
  2,
)}`;

  try {
    const response = await callWithTransientRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are an independent clinical evidence auditor. Verify exact source quotations strictly; mark any unsupported claim for human review.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                rule_id: { type: Type.STRING },
                flag: { type: Type.STRING },
                evidence_found: { type: Type.BOOLEAN },
                exact_original_quote: { type: Type.STRING, nullable: true },
                source_type: { type: Type.STRING, enum: ['voice', 'anc_card', 'manual', 'none'] },
                explanation: { type: Type.STRING },
                verification_status: {
                  type: Type.STRING,
                  enum: ['supported', 'unsupported', 'contradictory', 'needs_human_review'],
                },
                uncertainty: { type: Type.STRING, nullable: true },
              },
            },
          },
        },
      }),
    );

    const rawItems = safeJsonParse<EvidenceVerificationItem[]>(response.text, []);
    const combinedSource = `${originalTranscript}\n${ancSourceQuotes.join('\n')}`.toLowerCase();

    // Hard programmatic anti-hallucination guard: confirm any returned quote actually exists in sources!
    const normalizedItems = rawItems.map((item) => {
      const normalizedStatus =
        (item.verification_status as string) === 'verified'
          ? 'supported'
          : item.verification_status;
      const finding = actionable.find((f) => f.ruleId === item.rule_id);
      if (finding?.sourceDocument === 'manual_entry') {
        return {
          ...item,
          source_type: 'manual' as const,
          evidence_found: true,
          verification_status: 'supported' as const,
        };
      }
      if (
        item.evidence_found &&
        item.exact_original_quote &&
        !combinedSource.includes(item.exact_original_quote.trim().toLowerCase())
      ) {
        return {
          ...item,
          evidence_found: false,
          exact_original_quote: null,
          verification_status: 'needs_human_review' as const,
          uncertainty: 'Returned quote did not match verbatim source text; flagged for human review.',
        };
      }
      return {
        ...item,
        verification_status: normalizedStatus,
      };
    });

    return { verifications: normalizedItems, usedFallback: false };
  } catch (err) {
    console.warn(
      '[verifyEvidencePass] Gemini unavailable, using deterministic verbatim audit fallback:',
      err instanceof Error ? err.message : 'unknown',
    );
    return {
      verifications: runDeterministicEvidenceAudit(actionable, originalTranscript, ancSourceQuotes),
      usedFallback: true,
    };
  }
}

export async function generateClinicalSummaryText(params: {
  patientCode: string;
  gestationalAgeWeeks: number | null;
  facilityName: string;
  triageCategory: TriageCategory;
  triageRationale: string;
  normalized: NormalizedClinicalData;
  findings: DangerSignFinding[];
  forceSimulated?: boolean;
}): Promise<string> {
  const {
    patientCode,
    gestationalAgeWeeks,
    facilityName,
    triageCategory,
    triageRationale,
    normalized,
    findings,
    forceSimulated,
  } = params;

  const active = findings.filter(
    (f) => f.status === 'verified' || f.status === 'requires_human_review',
  );
  const bpText =
    normalized.systolicBp.value != null && normalized.diastolicBp.value != null
      ? `${normalized.systolicBp.value}/${normalized.diastolicBp.value} mmHg`
      : 'Not recorded';
  const hbText = normalized.hemoglobin.value != null ? `${normalized.hemoglobin.value} g/dL` : 'Not recorded';

  const deterministicSummary = `${patientCode} (${gestationalAgeWeeks != null ? `${gestationalAgeWeeks} weeks gestation` : 'GA unconfirmed'}, ${facilityName}) — Workflow Triage: ${triageCategory.replace('_', ' ')}. Recorded Vitals: BP ${bpText}, Hb ${hbText}. ${
    active.length > 0
      ? `Active Danger Signs: ${active
          .map((f) => `${f.clinicalIndicator} [${f.ruleId}, ${f.status.replace('_', ' ')}]`)
          .join('; ')}.`
      : 'No verified maternal danger signs detected in available inputs.'
  } ${triageRationale}`;

  if (forceSimulated || !isGeminiConfigured()) {
    return deterministicSummary;
  }

  try {
    const ai = getAiClient();
    const res = await callWithTransientRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Write a concise, objective 3-sentence clinical handoff summary for a receiving obstetric Medical Officer based ONLY on these verified facts. Clearly distinguish reported symptoms, extracted measurements, and missing information. Never diagnose or invent facts.\n\nBase facts:\n${deterministicSummary}\nMissing fields: ${normalized.missingCoreFields.join(', ') || 'None'}`,
      }),
    );
    return (res.text || deterministicSummary).trim();
  } catch {
    return deterministicSummary;
  }
}

/**
 * Deterministic Simulated Voice Extraction (clearly labeled `simulated_demo`)
 * Parses Hindi, Punjabi, and English transcripts with negation awareness.
 */
export function runSimulatedVoiceAnalysis(transcript: string): VoiceExtractionResult {
  const text = transcript.trim();
  const lower = text.toLowerCase();

  const detectLang = () => {
    const hasDevanagari = /[\u0900-\u097F]/.test(text);
    const hasGurmukhi = /[\u0A00-\u0A7F]/.test(text);
    const hasHinglish = /\b(hai|nahi|dard|bachay|kal|se|subah|sar|bukhar|kam|ho|gayi)\b/i.test(text);
    const hasPunjabi = /\b(bachay|kaafi|keh|rahi|pind|kamzori|haanji)\b/i.test(text);
    if (hasGurmukhi) return 'Punjabi (Gurmukhi)';
    if (hasDevanagari) return 'Hindi (Devanagari)';
    if (hasHinglish && hasPunjabi) return 'Hindi/Punjabi mixed';
    if (hasHinglish) return 'Hindi (Romanized)';
    return 'English';
  };

  const checkSymptom = (
    positiveRe: RegExp,
    negatedRe: RegExp,
  ): { val: boolean | null; quote: string | null } => {
    const negMatch = text.match(negatedRe);
    if (negMatch) return { val: false, quote: negMatch[0] };
    const posMatch = text.match(positiveRe);
    if (posMatch) return { val: true, quote: posMatch[0] };
    return { val: null, quote: null };
  };

  const checks = {
    severe_headache: checkSymptom(
      /(?:severe headache|tez sar dard|bahut.*sar dard|sir mein.*dard|ਸਿਰ ਦਰਦ|सिर दर्द)[^.,\n]*/i,
      /(?:no |denies |koi |nahi ).{0,25}(?:headache|sar dard|sir dard)[^.,\n]*/i,
    ),
    visual_disturbances: checkSymptom(
      /(?:blurred vision|dhundla dikh|flashing lights|vision blur|ਧੁੰਦਲਾ|धुंधला)[^.,\n]*/i,
      /(?:no |denies |koi ).{0,20}(?:blurred vision|visual disturbance|dhundla)[^.,\n]*/i,
    ),
    vaginal_bleeding: checkSymptom(
      /(?:vaginal bleeding|heavy bleeding|bleeding|khoon aa raha|ਖੂਨ|खून)[^.,\n]*/i,
      /(?:no |denies |koi ).{0,25}(?:bleeding|khoon)[^.,\n]*/i,
    ),
    reduced_fetal_movement: checkSymptom(
      /(?:reduced fetal movement|decreased fetal movement|bachay ki movement.{0,25}kam|movement.{0,25}kam|baby.{0,20}not moving|ਹਰਕਤ ਘੱਟ|हलचल कम)[^.,\n]*/i,
      /(?:normal fetal movement|movement normal|bachay ki movement normal)[^.,\n]*/i,
    ),
    convulsions: checkSymptom(
      /(?:convulsion|seizure|fits|daura|ਦੌਰਾ|दौरा)[^.,\n]*/i,
      /(?:no |denies |koi ).{0,25}(?:convulsion|seizure|fits|daura)[^.,\n]*/i,
    ),
    severe_abdominal_pain: checkSymptom(
      /(?:severe abdominal pain|epigastric pain|tez pet dard|pet mein.*dard|ਪੇਟ ਦਰਦ|पेट दर्द)[^.,\n]*/i,
      /(?:no |denies |koi ).{0,25}(?:abdominal pain|pet dard)[^.,\n]*/i,
    ),
    fever_or_infection: checkSymptom(
      /(?:high fever|tez bukhar|bukhar|chills|foul discharge|ਬੁਖ਼ਾਰ|बुखार)[^.,\n]*/i,
      /(?:no |denies |koi ).{0,25}(?:fever|bukhar)[^.,\n]*/i,
    ),
    difficulty_breathing: checkSymptom(
      /(?:difficulty breathing|shortness of breath|saans phool|saans lene mein dikkat|ਸਾਹ|सांस)[^.,\n]*/i,
      /(?:no |denies |koi ).{0,25}(?:breathing|dyspnea|saans)[^.,\n]*/i,
    ),
  };

  const symptomQuotes: Record<string, string> = {};
  const negatedSymptoms: string[] = [];
  const reportedSymptoms = {} as VoiceExtractionResult['reportedSymptoms'];

  for (const [key, res] of Object.entries(checks)) {
    reportedSymptoms[key as keyof VoiceExtractionResult['reportedSymptoms']] = res.val;
    if (res.quote) symptomQuotes[key] = res.quote.trim();
    if (res.val === false) negatedSymptoms.push(key);
  }

  const uncertainStatements: string[] = [];
  if (lower.includes('inaudible') || lower.includes('noise') || lower.includes('shayad')) {
    uncertainStatements.push('Transcript contains background noise or uncertain phrasing; verify verbally with patient.');
  }

  const positives = Object.entries(reportedSymptoms)
    .filter(([, v]) => v === true)
    .map(([k]) => k.replace(/_/g, ' '));
  const normalizedEnglishTranscript = text
    ? positives.length > 0
      ? `Normalized clinical note (simulated): Patient reports ${positives.join(', ')}.${negatedSymptoms.length > 0 ? ` Denies ${negatedSymptoms.map((s) => s.replace(/_/g, ' ')).join(', ')}.` : ''}`
      : `Normalized clinical note (simulated): ${text}`
    : '';

  return {
    originalTranscript: text,
    normalizedEnglishTranscript,
    languageDetected: detectLang(),
    reportedSymptoms,
    symptomQuotes,
    negatedSymptoms,
    uncertainStatements,
    aiMode: 'simulated_demo',
  };
}

function runDeterministicEvidenceAudit(
  findings: DangerSignFinding[],
  originalTranscript: string,
  ancSourceQuotes: string[],
): EvidenceVerificationItem[] {
  const transcriptLower = originalTranscript.toLowerCase();
  const ancLower = ancSourceQuotes.join('\n').toLowerCase();

  return findings.map((f) => {
    if (f.sourceDocument === 'manual_entry') {
      return {
        rule_id: f.ruleId,
        flag: f.indicatorKey,
        evidence_found: true,
        exact_original_quote: f.originalQuote || f.measuredValue,
        source_type: 'manual',
        explanation: 'Directly entered or confirmed by the healthcare worker during clinical review.',
        verification_status: 'supported',
        uncertainty: null,
      };
    }

    const quote = f.originalQuote?.trim() ?? '';
    const inVoice = Boolean(quote && transcriptLower.includes(quote.toLowerCase()));
    const inAnc = Boolean(quote && ancLower.includes(quote.toLowerCase()));

    if (inVoice || inAnc) {
      return {
        rule_id: f.ruleId,
        flag: f.indicatorKey,
        evidence_found: true,
        exact_original_quote: quote,
        source_type: inVoice ? 'voice' : 'anc_card',
        explanation: `Exact quotation confirmed verbatim in ${inVoice ? 'original voice transcript' : 'uploaded ANC card OCR output'}.`,
        verification_status: f.status === 'requires_human_review' ? 'needs_human_review' : 'supported',
        uncertainty: f.uncertaintyNote,
      };
    }

    return {
      rule_id: f.ruleId,
      flag: f.indicatorKey,
      evidence_found: false,
      exact_original_quote: null,
      source_type: 'none',
      explanation: 'No verbatim supporting quotation found in original transcript or ANC card text.',
      verification_status: 'needs_human_review',
      uncertainty: 'Flagged for manual clinician confirmation before acting solely on automated extraction.',
    };
  });
}
