# Seeva Buddy

> *From frontline observations to faster, safer maternal care.*

**Seeva Buddy** is a clinical decision-support and hospital referral platform designed for frontline maternal healthcare workers (ASHA workers, ANMs, nurses, and rural Medical Officers). It converts unstructured multilingual voice notes (Hindi, Punjabi, English) and photographed handwritten Antenatal Care (ANC) cards into structured, provenance-tracked, deterministic WHO/MoHFW maternal emergency referrals.

---

## Core Architecture

1. **Multimodal AI Service Layer (`server/aiPipeline.ts`)**:
   - **Service 1 — Audio Processing**: Server-side transcription (`gemini-3.5-transcribe`) and multilingual clinical extraction (`gemini-4-hydrogen`) preserving original transcripts, explicit negations, and uncertainty.
   - **Service 2 — Handwritten ANC Card Extraction**: Multimodal image OCR returning strict structured JSON with `null` on unreadable fields and calibrated confidence scores.
   - **Service 5 — Independent Evidence Verification (Pass 2)**: Verifies every active deterministic flag verbatim against original voice transcripts and ANC card quotes; unsupported items route to human clinician review and Pass 2 can never independently upgrade risk or invent quotes.
   - **Hackathon Simulated Fallback Mode**: Works end-to-end without external API keys with clearly labeled `Simulated Demo Mode` indicators.

2. **Deterministic Clinical Rules Engine (`src/clinical/rulesEngine.ts`)**:
   - Versioned rules grounded in **WHO IMPAC / ANC Recommendations** and **Indian MoHFW MCP Card / Anaemia Mukt Bharat** guidelines (`WHO-HTN-001`, `WHO-HTN-002`, `WHO-PRE-003`, `WHO-ECL-004`, `WHO-BLEED-005`, `WHO-FM-006`, `WHO-ABD-007`, `WHO-INF-008`, `WHO-RESP-009`, `MOHFW-ANM-010`, `MOHFW-ANM-011`).
   - Completely independent of Gemini and UI components.
   - Missing measurements are **never** treated as negative findings; uncertain readings route safely to human review.
   - Covered by automated unit tests (`npm test`).

3. **Optional MaterniQ Exploratory Analytics (`src/clinical/materniq.ts`)**:
   - Unsupervised K-Means (`k=3`) antenatal risk pattern module referencing Tanzania primary-clinic cohort (`n = 8,817`) and UCI Maternal Health Risk benchmark (`n = 1,014`).
   - Strictly labeled as exploratory analytics and **never** overrides acute maternal emergency rules.

4. **Security, Persistence & Referral Tracking**:
   - Firebase Authentication (Google Sign-In) & Cloud Firestore with hardened, ESLint-verified security rules (`firestore.rules`) and PII isolation (`/users/{uid}/private/info`).
   - Express REST API (`/api/v1/*`) with Zod input validation, MIME/file-size limits, per-IP rate limiting, and server-only `GEMINI_API_KEY` handling.
   - Structured Hospital Referral PDF generation (`jsPDF`), print styling, and full referral lifecycle audit trails.

---

## REST API Endpoints

- `GET /api/v1/health` — Server status & Gemini configuration check
- `POST /api/v1/audio/transcribe` — Multilingual audio transcription & symptom extraction
- `POST /api/v1/documents/extract` — Handwritten ANC card multimodal extraction
- `POST /api/v1/clinical/normalize` — Clinical normalization with source provenance
- `POST /api/v1/clinical/evaluate` — Deterministic WHO/MoHFW rules evaluation
- `POST /api/v1/clinical/verify` — Independent Pass 2 verbatim evidence verification
- `POST /api/v1/triage/generate` — End-to-end orchestrated triage pipeline
- `POST / GET /api/v1/assessments` & `GET /api/v1/assessments/:assessmentId`
- `POST / GET /api/v1/referrals` & `PATCH /api/v1/referrals/:referralId`
- `GET /api/v1/analytics/overview`

---

## Running Locally & Testing

```bash
npm install
npm test          # Runs deterministic clinical rules & MaterniQ safety unit tests
npm run lint      # TypeScript type check
npm run build     # Production Vite frontend build
npm run dev       # Starts full-stack Express + Vite server on port 3000
```

Configure `GEMINI_API_KEY` in environment secrets for live multimodal Gemini processing. Without a key, the application automatically enables clearly labeled Simulated Demo Mode with 3 synthetic clinical scenarios.

---

## Clinical Safety Notice

This hackathon prototype uses fictional synthetic patient data for demonstration. It is a triage workflow and referral documentation support tool—**not** a medical diagnosis system and **not** certified for unsupervised clinical deployment. All clinical thresholds must be reviewed and approved by qualified medical authorities before production use.
