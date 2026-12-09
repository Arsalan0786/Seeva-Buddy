export type AppearanceMode = 'light' | 'dark' | 'system';
export type ColorPalette = 'clinical-blue' | 'healthcare-teal' | 'modern-indigo';
export type AppLanguage = 'en' | 'hi' | 'pa';

export type WorkerRole =
  | 'ASHA Worker'
  | 'ANM / Nurse'
  | 'Medical Officer'
  | 'Hospital Administrator';

export type TriageCategory =
  | 'EMERGENCY'
  | 'URGENT'
  | 'ROUTINE'
  | 'INSUFFICIENT_INFORMATION';

export type DataSourceProvenance =
  | 'voice_recording'
  | 'anc_card'
  | 'manual_entry'
  | 'ai_inferred_uncertain';

export type FindingStatus =
  | 'verified'
  | 'unverified'
  | 'not_reported'
  | 'negative_finding'
  | 'requires_human_review';

export type VerificationStatus =
  | 'supported'
  | 'unsupported'
  | 'contradictory'
  | 'needs_human_review';

export type ReferralStatus =
  | 'Draft'
  | 'Awaiting clinician review'
  | 'Referred'
  | 'Hospital acknowledged'
  | 'Patient received'
  | 'Assessment completed'
  | 'Follow-up required';

export type AppRoute =
  | 'landing'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'dashboard'
  | 'patients'
  | 'patient-profile'
  | 'new-assessment'
  | 'audio-review'
  | 'anc-review'
  | 'results'
  | 'evidence'
  | 'referral-note'
  | 'referrals'
  | 'analytics'
  | 'notifications'
  | 'settings'
  | 'roles'
  | 'guidelines';

export type AvatarAccent =
  | 'clinical-blue'
  | 'healthcare-teal'
  | 'modern-indigo'
  | 'emerald'
  | 'amber'
  | 'slate';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: WorkerRole;
  facilityName: string;
  district: string;
  preferredLanguage: AppLanguage;
  photoUrl?: string | null;
  googlePhotoUrl?: string | null;
  avatarAccent?: AvatarAccent;
  isDemoAccount?: boolean;
}

export interface PatientRecord {
  id: string;
  patientCode: string;
  displayName: string;
  age: number | null;
  gestationalAgeWeeks: number | null;
  gravidity: number | null;
  parity: number | null;
  village: string;
  facilityName: string;
  assignedWorkerName: string;
  latestTriageCategory?: TriageCategory;
  createdAt: string;
  updatedAt: string;
  isDemoData?: boolean;
}

export interface ProvenanceField<T> {
  value: T | null;
  rawValue: string | null;
  unit?: string;
  source: DataSourceProvenance;
  sourceQuote: string | null;
  confidence: number; // 0 to 1
  clinicianConfirmed: boolean;
}

export interface VoiceExtractionResult {
  originalTranscript: string;
  normalizedEnglishTranscript: string;
  languageDetected: string;
  durationSeconds?: number;
  reportedSymptoms: {
    severe_headache: boolean | null;
    visual_disturbances: boolean | null;
    vaginal_bleeding: boolean | null;
    reduced_fetal_movement: boolean | null;
    convulsions: boolean | null;
    severe_abdominal_pain: boolean | null;
    fever_or_infection: boolean | null;
    difficulty_breathing: boolean | null;
  };
  symptomQuotes: Record<string, string>;
  negatedSymptoms: string[];
  uncertainStatements: string[];
  aiMode: 'gemini' | 'simulated_demo';
}

export interface ANCCardExtractionResult {
  imageUrls: string[];
  blood_pressure: {
    systolic: number | null;
    diastolic: number | null;
    unit: 'mmHg';
    source_quote: string | null;
    confidence: number;
  };
  hemoglobin: {
    value: number | null;
    unit: 'g/dL';
    source_quote: string | null;
    confidence: number;
  };
  gestational_age_weeks: {
    value: number | null;
    source_quote: string | null;
    confidence: number;
  };
  weight_kg: {
    value: number | null;
    source_quote: string | null;
    confidence: number;
  };
  blood_sugar_mg_dl: {
    value: number | null;
    source_quote: string | null;
    confidence: number;
  };
  temperature_c: {
    value: number | null;
    source_quote: string | null;
    confidence: number;
  };
  medical_history: string[];
  previous_complications: string[];
  recorded_symptoms: string[];
  extraction_warnings: string[];
  aiMode: 'gemini' | 'simulated_demo';
}

export interface NormalizedClinicalData {
  systolicBp: ProvenanceField<number>;
  diastolicBp: ProvenanceField<number>;
  hemoglobin: ProvenanceField<number>;
  gestationalAgeWeeks: ProvenanceField<number>;
  weightKg: ProvenanceField<number>;
  bloodSugarMgDl: ProvenanceField<number>;
  temperatureC: ProvenanceField<number>;
  symptoms: Record<string, ProvenanceField<boolean>>;
  medicalHistory: string[];
  previousComplications: string[];
  missingCoreFields: string[];
  conflicts: string[];
}

export interface ClinicalRuleDefinition {
  ruleId: string;
  indicatorKey: string;
  clinicalIndicator: string;
  thresholdDescription: string;
  gestationalContext: string;
  sourceGuideline: string;
  guidelineVersion: string;
  severity: 'EMERGENCY' | 'URGENT';
  requiredResponse: string;
  enabled: boolean;
}

export interface DangerSignFinding {
  ruleId: string;
  indicatorKey: string;
  clinicalIndicator: string;
  severity: 'EMERGENCY' | 'URGENT' | 'ROUTINE';
  status: FindingStatus;
  measuredValue: string | null;
  originalQuote: string | null;
  sourceDocument: DataSourceProvenance | 'not_available';
  guidelineReference: string;
  guidelineVersion: string;
  requiredResponse: string;
  confidence: number;
  uncertaintyNote: string | null;
}

export interface EvidenceVerificationItem {
  rule_id: string;
  flag: string;
  evidence_found: boolean;
  exact_original_quote: string | null;
  source_type: 'voice' | 'anc_card' | 'manual' | 'none';
  explanation: string;
  verification_status: VerificationStatus;
  uncertainty: string | null;
}

export interface MaterniQProfile {
  available: boolean;
  modelVersion: string;
  datasetProvenance: string;
  clusterId: 0 | 1 | 2 | null;
  clusterLabel: string;
  exploratoryRiskTier: 'Low-Variance Pattern' | 'Moderate-Strain Pattern' | 'High-Variance Pattern' | 'Unavailable';
  featureCoverage: string[];
  disclaimer: string;
}

export interface TriageAssessmentRecord {
  id: string;
  patientId: string;
  patientCode: string;
  patientName: string;
  gestationalAgeWeeks: number | null;
  facilityName: string;
  workerName: string;
  assessmentDate: string;
  createdAt: string;
  updatedAt: string;
  status: 'draft' | 'completed' | 'reviewed';
  aiMode: 'gemini' | 'simulated_demo';
  triageCategory: TriageCategory;
  triageRationale: string;
  voiceData: VoiceExtractionResult | null;
  ancData: ANCCardExtractionResult | null;
  normalizedData: NormalizedClinicalData;
  findings: DangerSignFinding[];
  verifications: EvidenceVerificationItem[];
  materniq: MaterniQProfile;
  clinicalSummary: string;
  missingInformation: string[];
  requiresHumanReview: boolean;
  isDemoData?: boolean;
}

export interface ReferralEvent {
  id: string;
  referralId: string;
  fromStatus: ReferralStatus | 'Created';
  toStatus: ReferralStatus;
  actorName: string;
  actorRole: WorkerRole;
  note: string;
  timestamp: string;
}

export interface ReferralRecord {
  id: string;
  assessmentId: string;
  patientId: string;
  patientCode: string;
  patientName: string;
  gestationalAgeWeeks: number | null;
  referringFacility: string;
  destinationHospital: string;
  triageCategory: TriageCategory;
  status: ReferralStatus;
  reasonForReferral: string;
  presentingComplaints: string;
  relevantHistory: string;
  vitalSignsSummary: string;
  dangerSignsSummary: string[];
  supportingEvidenceSummary: string[];
  clinicianConfirmedNotes: string;
  responsibleWorker: string;
  acknowledgedBy?: string;
  followUpNotes: string;
  createdAt: string;
  updatedAt: string;
  events: ReferralEvent[];
  isDemoData?: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: WorkerRole;
  action: string;
  resourceType: 'assessment' | 'referral' | 'patient' | 'guideline' | 'role';
  resourceId: string;
  summary: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  severity: 'emergency' | 'urgent' | 'info';
  timestamp: string;
  read: boolean;
  targetRoute: AppRoute;
  targetId?: string;
}
