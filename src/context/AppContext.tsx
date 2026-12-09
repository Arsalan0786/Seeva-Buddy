import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_CLINICAL_RULES } from '../clinical/rulesEngine';
import { createInitialDemoState } from '../data/demoScenarios';
import {
  loadUserProfileFromFirestore,
  persistAssessmentToFirestore,
  persistPatientToFirestore,
  persistReferralToFirestore,
  signInWithGoogle,
  signOutFirebase,
  subscribeAuth,
  updateReferralStatusInFirestore,
  updateUserProfileInFirestore,
} from '../lib/firebase';
import {
  isSafeAvatarSrc,
  loadStoredProfilePrefs,
  saveStoredProfilePrefs,
} from '../lib/avatar';
import type {
  AppLanguage,
  AppNotification,
  AppRoute,
  AppearanceMode,
  AuditLogEntry,
  AvatarAccent,
  ClinicalRuleDefinition,
  ColorPalette,
  PatientRecord,
  ReferralRecord,
  ReferralStatus,
  TriageAssessmentRecord,
  UserProfile,
  WorkerRole,
} from '../types/clinical';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'error' | 'info' | 'warning';
}

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: WorkerRole;
  facility: string;
  active: boolean;
}

interface AppContextValue {
  route: AppRoute;
  navigate: (route: AppRoute, opts?: { patientId?: string; assessmentId?: string; referralId?: string; presetScenario?: 'scenario-a' | 'scenario-b' | 'scenario-c' }) => void;
  selectedPatientId: string | null;
  selectedAssessmentId: string | null;
  selectedReferralId: string | null;
  presetScenarioId: 'scenario-a' | 'scenario-b' | 'scenario-c' | null;
  clearPresetScenario: () => void;

  // Theme & Language
  appearance: AppearanceMode;
  setAppearance: (mode: AppearanceMode) => void;
  palette: ColorPalette;
  setPalette: (palette: ColorPalette) => void;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  resolvedDark: boolean;

  // Auth & Role
  user: UserProfile | null;
  enterDemoMode: (role?: WorkerRole, customName?: string, facility?: string) => void;
  signInGoogleAccount: () => Promise<void>;
  signOutUser: () => Promise<void>;
  setActiveRole: (role: WorkerRole) => void;
  updateUserProfile: (updates: {
    displayName?: string;
    photoUrl?: string | null;
    avatarAccent?: AvatarAccent;
  }) => void;

  // Clinical Data
  patients: PatientRecord[];
  assessments: TriageAssessmentRecord[];
  referrals: ReferralRecord[];
  rules: ClinicalRuleDefinition[];
  auditLogs: AuditLogEntry[];
  notifications: AppNotification[];
  managedUsers: ManagedUser[];

  // Settings & AI Mode
  geminiServerConfigured: boolean;
  useSimulatedMode: boolean;
  setUseSimulatedMode: (v: boolean) => void;
  materniqEnabled: boolean;
  setMaterniqEnabled: (v: boolean) => void;
  retentionDays: number;
  setRetentionDays: (days: number) => void;

  // Mutations
  saveCompletedAssessment: (
    assessment: TriageAssessmentRecord,
    patientMeta: Omit<PatientRecord, 'id' | 'createdAt' | 'updatedAt' | 'latestTriageCategory'>,
  ) => void;
  createReferralFromAssessment: (
    assessment: TriageAssessmentRecord,
    destinationHospital: string,
    clinicianNotes: string,
  ) => ReferralRecord;
  advanceReferralStatus: (
    referralId: string,
    nextStatus: ReferralStatus,
    note: string,
    followUpNotes?: string,
  ) => void;
  toggleClinicalRule: (ruleId: string) => void;
  updateManagedUserRole: (userId: string, role: WorkerRole) => void;
  addManagedUser: (name: string, email: string, role: WorkerRole, facility: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoData: () => void;

  // Toasts
  toasts: ToastMessage[];
  pushToast: (title: string, tone?: ToastMessage['tone'], description?: string) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const STORAGE_KEY_STATE = 'metb_workspace_state_v1';
const STORAGE_KEY_APPEARANCE = 'metb_appearance';
const STORAGE_KEY_PALETTE = 'metb_palette';
const STORAGE_KEY_LANG = 'metb_language';

const INITIAL_MANAGED_USERS: ManagedUser[] = [
  {
    id: 'usr-1',
    name: 'Sunita Kaur',
    email: 'sunita.anm@demo.health.in',
    role: 'ANM / Nurse',
    facility: 'PHC Raikot Rural',
    active: true,
  },
  {
    id: 'usr-2',
    name: 'Manjit Kaur',
    email: 'manjit.asha@demo.health.in',
    role: 'ASHA Worker',
    facility: 'CHC Khanna Maternal Wing',
    active: true,
  },
  {
    id: 'usr-3',
    name: 'Dr. R. Malhotra',
    email: 'r.malhotra@demo.health.in',
    role: 'Medical Officer',
    facility: 'Civil Hospital Ludhiana (CEmOC)',
    active: true,
  },
  {
    id: 'usr-4',
    name: 'Dr. Kavita Sharma',
    email: 'k.sharma@demo.health.in',
    role: 'Hospital Administrator',
    facility: 'District Maternal Health Office, Ludhiana',
    active: true,
  },
];

function loadSavedWorkspace() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STATE);
    if (!raw) return createInitialDemoState();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.patients) && Array.isArray(parsed.assessments)) {
      return parsed;
    }
  } catch {
    // ignore storage corruption
  }
  return createInitialDemoState();
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [appearance, setAppearanceState] = useState<AppearanceMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_APPEARANCE) as AppearanceMode | null;
    return saved && ['light', 'dark', 'system'].includes(saved) ? saved : 'light';
  });
  const [palette, setPaletteState] = useState<ColorPalette>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_PALETTE) as ColorPalette | null;
    return saved && ['clinical-blue', 'healthcare-teal', 'modern-indigo'].includes(saved)
      ? saved
      : 'clinical-blue';
  });
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_LANG) as AppLanguage | null;
    return saved && ['en', 'hi', 'pa'].includes(saved) ? saved : 'en';
  });
  const [resolvedDark, setResolvedDark] = useState(false);

  const [route, setRoute] = useState<AppRoute>(autostart ? 'dashboard' : 'landing');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | null>('asmt-demo-104');
  const [selectedReferralId, setSelectedReferralId] = useState<string | null>('ref-demo-104');
  const [presetScenarioId, setPresetScenarioId] = useState<
    'scenario-a' | 'scenario-b' | 'scenario-c' | null
  >(null);

  const buildDemoUser = useCallback(
    (role: WorkerRole = 'ANM / Nurse', customName?: string, facility?: string): UserProfile => {
      const uid = 'demo-worker-01';
      const saved = loadStoredProfilePrefs(uid);
      return {
        uid,
        displayName:
          customName?.trim() ||
          saved.displayName ||
          (role === 'Medical Officer' ? 'Dr. R. Malhotra' : 'Sunita Kaur'),
        email: 'sunita.anm@demo.health.in',
        role,
        facilityName: facility?.trim() || 'PHC Raikot Rural',
        district: 'Ludhiana, Punjab',
        preferredLanguage: language,
        photoUrl: saved.photoUrl ?? null,
        avatarAccent: saved.avatarAccent ?? 'clinical-blue',
        isDemoAccount: true,
      };
    },
    [language],
  );

  const [user, setUser] = useState<UserProfile | null>(() => {
    if (!autostart) return null;
    const saved = loadStoredProfilePrefs('demo-worker-01');
    return {
      uid: 'demo-worker-01',
      displayName: saved.displayName || 'Sunita Kaur',
      email: 'sunita.anm@demo.health.in',
      role: 'ANM / Nurse',
      facilityName: 'PHC Raikot Rural',
      district: 'Ludhiana, Punjab',
      preferredLanguage: 'en',
      photoUrl: saved.photoUrl ?? null,
      avatarAccent: saved.avatarAccent ?? 'clinical-blue',
      isDemoAccount: true,
    };
  });

  const initial = useMemo(() => loadSavedWorkspace(), []);
  const [patients, setPatients] = useState<PatientRecord[]>(initial.patients);
  const [assessments, setAssessments] = useState<TriageAssessmentRecord[]>(initial.assessments);
  const [referrals, setReferrals] = useState<ReferralRecord[]>(initial.referrals);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(initial.auditLogs);
  const [notifications, setNotifications] = useState<AppNotification[]>(initial.notifications);
  const [rules, setRules] = useState<ClinicalRuleDefinition[]>(DEFAULT_CLINICAL_RULES);
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>(INITIAL_MANAGED_USERS);

  const [geminiServerConfigured, setGeminiServerConfigured] = useState(false);
  const [useSimulatedMode, setUseSimulatedMode] = useState(false);
  const [materniqEnabled, setMaterniqEnabled] = useState(true);
  const [retentionDays, setRetentionDays] = useState(90);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (title: string, tone: ToastMessage['tone'] = 'info', description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Apply Light / Dark / System + Palette tokens + document lang to <html>
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const isDark = appearance === 'dark' || (appearance === 'system' && media.matches);
      document.documentElement.classList.toggle('dark', isDark);
      document.documentElement.setAttribute('data-palette', palette);
      document.documentElement.lang = language;
      setResolvedDark(isDark);
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [appearance, palette, language]);

  // Persist theme & language preferences
  const setAppearance = useCallback((mode: AppearanceMode) => {
    setAppearanceState(mode);
    localStorage.setItem(STORAGE_KEY_APPEARANCE, mode);
  }, []);

  const setPalette = useCallback((pal: ColorPalette) => {
    setPaletteState(pal);
    localStorage.setItem(STORAGE_KEY_PALETTE, pal);
  }, []);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    localStorage.setItem(STORAGE_KEY_LANG, lang);
  }, []);

  // Persist workspace records locally
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_STATE,
        JSON.stringify({ patients, assessments, referrals, auditLogs, notifications }),
      );
    } catch {
      // ignore quota errors
    }
  }, [patients, assessments, referrals, auditLogs, notifications]);

  // Check backend health & Gemini availability once
  useEffect(() => {
    fetch('/api/v1/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setGeminiServerConfigured(Boolean(data.geminiConfigured));
          if (!data.geminiConfigured) {
            setUseSimulatedMode(true);
          }
        }
      })
      .catch(() => {
        setGeminiServerConfigured(false);
        setUseSimulatedMode(true);
      });
  }, []);

  // Subscribe to Firebase Auth changes
  useEffect(() => {
    const unsub = subscribeAuth((fbUser) => {
      if (fbUser) {
        const localSaved = loadStoredProfilePrefs(fbUser.uid);
        const googlePhoto = isSafeAvatarSrc(fbUser.photoURL) ? fbUser.photoURL : null;
        const resolvedPhoto =
          localSaved.photoUrl !== undefined ? localSaved.photoUrl : googlePhoto;
        setUser({
          uid: fbUser.uid,
          displayName: localSaved.displayName || fbUser.displayName || 'Healthcare Worker',
          email: fbUser.email || '',
          role:
            fbUser.email === 'sheikharsalan8146@gmail.com'
              ? 'Hospital Administrator'
              : 'ANM / Nurse',
          facilityName: 'PHC Raikot Rural',
          district: 'Ludhiana, Punjab',
          preferredLanguage: language,
          photoUrl: resolvedPhoto,
          googlePhotoUrl: googlePhoto,
          avatarAccent: localSaved.avatarAccent ?? 'clinical-blue',
          isDemoAccount: false,
        });
        loadUserProfileFromFirestore(fbUser.uid)
          .then((remote) => {
            if (!remote) return;
            setUser((prev) => {
              if (!prev || prev.uid !== fbUser.uid) return prev;
              const nextPhoto =
                localSaved.photoUrl !== undefined
                  ? localSaved.photoUrl
                  : remote.photoUrl !== undefined
                    ? remote.photoUrl
                    : prev.photoUrl;
              return {
                ...prev,
                displayName: localSaved.displayName || remote.displayName || prev.displayName,
                photoUrl: nextPhoto,
                avatarAccent: localSaved.avatarAccent || remote.avatarAccent || prev.avatarAccent,
              };
            });
          })
          .catch(() => undefined);
      }
    });
    return unsub;
  }, [language]);

  const navigate = useCallback(
    (
      nextRoute: AppRoute,
      opts?: {
        patientId?: string;
        assessmentId?: string;
        referralId?: string;
        presetScenario?: 'scenario-a' | 'scenario-b' | 'scenario-c';
      },
    ) => {
      if (opts?.patientId) setSelectedPatientId(opts.patientId);
      if (opts?.assessmentId) setSelectedAssessmentId(opts.assessmentId);
      if (opts?.referralId) setSelectedReferralId(opts.referralId);
      if (opts?.presetScenario) setPresetScenarioId(opts.presetScenario);
      // Auto-enter demo account when navigating to an authenticated workspace page from landing
      if (
        !user &&
        !['landing', 'login', 'register', 'forgot-password'].includes(nextRoute)
      ) {
        setUser(buildDemoUser('ANM / Nurse'));
      }
      setRoute(nextRoute);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [buildDemoUser, user],
  );

  const enterDemoMode = useCallback(
    (role: WorkerRole = 'ANM / Nurse', customName?: string, facility?: string) => {
      setUser(buildDemoUser(role, customName, facility));
      setRoute('dashboard');
      pushToast(`Entered demo workspace as ${role}`, 'success');
    },
    [buildDemoUser, pushToast],
  );

  const signInGoogleAccount = useCallback(async () => {
    try {
      const fbUser = await signInWithGoogle();
      const localSaved = loadStoredProfilePrefs(fbUser.uid);
      const googlePhoto = isSafeAvatarSrc(fbUser.photoURL) ? fbUser.photoURL : null;
      const resolvedPhoto =
        localSaved.photoUrl !== undefined ? localSaved.photoUrl : googlePhoto;
      setUser({
        uid: fbUser.uid,
        displayName: localSaved.displayName || fbUser.displayName || 'Healthcare Worker',
        email: fbUser.email || '',
        role:
          fbUser.email === 'sheikharsalan8146@gmail.com'
            ? 'Hospital Administrator'
            : 'ANM / Nurse',
        facilityName: 'PHC Raikot Rural',
        district: 'Ludhiana, Punjab',
        preferredLanguage: language,
        photoUrl: resolvedPhoto,
        googlePhotoUrl: googlePhoto,
        avatarAccent: localSaved.avatarAccent ?? 'clinical-blue',
        isDemoAccount: false,
      });
      setRoute('dashboard');
      pushToast('Signed in with Google', 'success', 'Firestore cloud persistence enabled.');
    } catch (err) {
      pushToast(
        'Google Sign-In unavailable',
        'warning',
        err instanceof Error ? err.message : 'You can continue with Demo Mode.',
      );
    }
  }, [language, pushToast]);

  const signOutUser = useCallback(async () => {
    if (!user?.isDemoAccount) {
      await signOutFirebase().catch(() => undefined);
    }
    setUser(null);
    setRoute('landing');
    pushToast('Signed out safely', 'info');
  }, [pushToast, user?.isDemoAccount]);

  const setActiveRole = useCallback(
    (role: WorkerRole) => {
      setUser((prev) => (prev ? { ...prev, role } : prev));
      pushToast(`Active role switched to ${role}`, 'info');
    },
    [pushToast],
  );

  const updateUserProfile = useCallback(
    (updates: { displayName?: string; photoUrl?: string | null; avatarAccent?: AvatarAccent }) => {
      if (!user) return;
      const sanitizedName =
        typeof updates.displayName === 'string' && updates.displayName.trim()
          ? updates.displayName.trim().slice(0, 120)
          : undefined;
      const sanitizedPhoto =
        updates.photoUrl === undefined
          ? undefined
          : updates.photoUrl === null
            ? null
            : isSafeAvatarSrc(updates.photoUrl)
              ? updates.photoUrl
              : undefined;

      setUser((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          ...(sanitizedName !== undefined ? { displayName: sanitizedName } : {}),
          ...(sanitizedPhoto !== undefined ? { photoUrl: sanitizedPhoto } : {}),
          ...(updates.avatarAccent !== undefined ? { avatarAccent: updates.avatarAccent } : {}),
        };
      });

      saveStoredProfilePrefs(user.uid, {
        ...(sanitizedName !== undefined ? { displayName: sanitizedName } : {}),
        ...(sanitizedPhoto !== undefined ? { photoUrl: sanitizedPhoto } : {}),
        ...(updates.avatarAccent !== undefined ? { avatarAccent: updates.avatarAccent } : {}),
      });

      if (!user.isDemoAccount) {
        updateUserProfileInFirestore({
          displayName: sanitizedName,
          photoUrl: sanitizedPhoto,
          avatarAccent: updates.avatarAccent,
        }).catch(() => undefined);
      }
    },
    [user],
  );

  const saveCompletedAssessment = useCallback(
    (
      assessment: TriageAssessmentRecord,
      patientMeta: Omit<PatientRecord, 'id' | 'createdAt' | 'updatedAt' | 'latestTriageCategory'>,
    ) => {
      const nowIso = new Date().toISOString();
      let patientId = assessment.patientId;
      let upsertedPatient: PatientRecord | null = null;

      setPatients((prev) => {
        const idx = prev.findIndex(
          (p) => p.patientCode.toLowerCase() === patientMeta.patientCode.toLowerCase(),
        );
        if (idx >= 0) {
          patientId = prev[idx].id;
          upsertedPatient = {
            ...prev[idx],
            ...patientMeta,
            latestTriageCategory: assessment.triageCategory,
            updatedAt: nowIso,
          };
          const copy = [...prev];
          copy[idx] = upsertedPatient;
          return copy;
        }
        upsertedPatient = {
          id: patientId,
          ...patientMeta,
          latestTriageCategory: assessment.triageCategory,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        return [upsertedPatient, ...prev];
      });

      const finalAssessment: TriageAssessmentRecord = {
        ...assessment,
        patientId,
      };

      setAssessments((prev) => [finalAssessment, ...prev]);
      setSelectedAssessmentId(finalAssessment.id);

      setAuditLogs((prev) => [
        {
          id: `aud-${Date.now()}`,
          timestamp: nowIso,
          actorName: user?.displayName || assessment.workerName,
          actorRole: user?.role || 'ANM / Nurse',
          action: 'TRIAGE_ASSESSMENT_COMPLETED',
          resourceType: 'assessment',
          resourceId: finalAssessment.id,
          summary: `${finalAssessment.patientCode} triaged as ${finalAssessment.triageCategory} (${finalAssessment.aiMode}).`,
        },
        ...prev,
      ]);

      if (
        finalAssessment.triageCategory === 'EMERGENCY' ||
        finalAssessment.triageCategory === 'URGENT' ||
        finalAssessment.requiresHumanReview
      ) {
        setNotifications((prev) => [
          {
            id: `notif-${Date.now()}`,
            title: `${finalAssessment.triageCategory.replace('_', ' ')} — ${finalAssessment.patientCode}`,
            message: finalAssessment.triageRationale,
            severity:
              finalAssessment.triageCategory === 'EMERGENCY'
                ? 'emergency'
                : 'urgent',
            timestamp: nowIso,
            read: false,
            targetRoute: 'results',
            targetId: finalAssessment.id,
          },
          ...prev,
        ]);
      }

      // Sync to Firestore when signed in with verified Google account
      if (user && !user.isDemoAccount) {
        const patientToPersist: PatientRecord = upsertedPatient ?? {
          id: patientId,
          ...patientMeta,
          latestTriageCategory: finalAssessment.triageCategory,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        persistPatientToFirestore(patientToPersist)
          .then(() => persistAssessmentToFirestore(finalAssessment))
          .catch(() => {
            // Structured error already logged by handleFirestoreError
          });
      }
    },
    [user],
  );

  const createReferralFromAssessment = useCallback(
    (
      assessment: TriageAssessmentRecord,
      destinationHospital: string,
      clinicianNotes: string,
    ): ReferralRecord => {
      const nowIso = new Date().toISOString();
      const id = `ref-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const activeFindings = assessment.findings.filter(
        (f) => f.status === 'verified' || f.status === 'requires_human_review',
      );
      const bp =
        assessment.normalizedData.systolicBp.value != null &&
        assessment.normalizedData.diastolicBp.value != null
          ? `BP ${assessment.normalizedData.systolicBp.value}/${assessment.normalizedData.diastolicBp.value} mmHg`
          : 'BP Not Recorded';
      const hb =
        assessment.normalizedData.hemoglobin.value != null
          ? `Hb ${assessment.normalizedData.hemoglobin.value} g/dL`
          : 'Hb Not Recorded';
      const wt =
        assessment.normalizedData.weightKg.value != null
          ? `Wt ${assessment.normalizedData.weightKg.value} kg`
          : 'Wt Not Recorded';

      const referral: ReferralRecord = {
        id,
        assessmentId: assessment.id,
        patientId: assessment.patientId,
        patientCode: assessment.patientCode,
        patientName: assessment.patientName,
        gestationalAgeWeeks: assessment.gestationalAgeWeeks,
        referringFacility: assessment.facilityName,
        destinationHospital,
        triageCategory: assessment.triageCategory,
        status: assessment.requiresHumanReview ? 'Awaiting clinician review' : 'Referred',
        reasonForReferral: assessment.triageRationale,
        presentingComplaints:
          assessment.voiceData?.normalizedEnglishTranscript ||
          assessment.ancData?.recorded_symptoms.join('; ') ||
          'See structured clinical review.',
        relevantHistory:
          [
            ...assessment.normalizedData.medicalHistory,
            ...assessment.normalizedData.previousComplications,
          ].join('; ') || 'No prior history extracted.',
        vitalSignsSummary: `${bp} · ${hb} · ${wt} · GA ${assessment.gestationalAgeWeeks ?? 'Unconfirmed'} wks`,
        dangerSignsSummary:
          activeFindings.length > 0
            ? activeFindings.map(
                (f) => `${f.clinicalIndicator} (${f.ruleId}) — ${f.status.replace(/_/g, ' ')}`,
              )
            : ['No active danger signs flagged'],
        supportingEvidenceSummary: assessment.verifications.map(
          (v) =>
            `${v.rule_id} [${v.verification_status}]: ${v.exact_original_quote ? `"${v.exact_original_quote}"` : v.explanation}`,
        ),
        clinicianConfirmedNotes: clinicianNotes,
        responsibleWorker: user?.displayName || assessment.workerName,
        followUpNotes: '',
        createdAt: nowIso,
        updatedAt: nowIso,
        events: [
          {
            id: `ev-${Date.now()}`,
            referralId: id,
            fromStatus: 'Created',
            toStatus: assessment.requiresHumanReview ? 'Awaiting clinician review' : 'Referred',
            actorName: user?.displayName || assessment.workerName,
            actorRole: user?.role || 'ANM / Nurse',
            note: `Referral initiated to ${destinationHospital}.`,
            timestamp: nowIso,
          },
        ],
      };

      setReferrals((prev) => [referral, ...prev]);
      setSelectedReferralId(referral.id);
      setAuditLogs((prev) => [
        {
          id: `aud-${Date.now()}`,
          timestamp: nowIso,
          actorName: user?.displayName || assessment.workerName,
          actorRole: user?.role || 'ANM / Nurse',
          action: 'REFERRAL_CREATED',
          resourceType: 'referral',
          resourceId: referral.id,
          summary: `Created ${referral.triageCategory} referral for ${referral.patientCode} -> ${destinationHospital}.`,
        },
        ...prev,
      ]);

      fetch('/api/v1/referrals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(referral),
      }).catch(() => undefined);

      if (user && !user.isDemoAccount) {
        persistReferralToFirestore(referral).catch(() => undefined);
      }

      pushToast('Hospital referral created and tracked', 'success', `${referral.patientCode} -> ${destinationHospital}`);
      return referral;
    },
    [pushToast, user],
  );

  const advanceReferralStatus = useCallback(
    (referralId: string, nextStatus: ReferralStatus, note: string, followUpNotes?: string) => {
      const nowIso = new Date().toISOString();
      setReferrals((prev) =>
        prev.map((ref) => {
          if (ref.id !== referralId) return ref;
          const updated: ReferralRecord = {
            ...ref,
            status: nextStatus,
            acknowledgedBy:
              nextStatus === 'Hospital acknowledged' || nextStatus === 'Patient received'
                ? user?.displayName || 'Receiving MO'
                : ref.acknowledgedBy,
            followUpNotes: followUpNotes !== undefined ? followUpNotes : ref.followUpNotes,
            updatedAt: nowIso,
            events: [
              ...ref.events,
              {
                id: `ev-${Date.now()}`,
                referralId: ref.id,
                fromStatus: ref.status,
                toStatus: nextStatus,
                actorName: user?.displayName || 'Duty Clinician',
                actorRole: user?.role || 'Medical Officer',
                note: note.trim() || `Status updated to ${nextStatus}`,
                timestamp: nowIso,
              },
            ],
          };
          return updated;
        }),
      );

      setAuditLogs((prev) => [
        {
          id: `aud-${Date.now()}`,
          timestamp: nowIso,
          actorName: user?.displayName || 'Duty Clinician',
          actorRole: user?.role || 'Medical Officer',
          action: 'REFERRAL_STATUS_UPDATED',
          resourceType: 'referral',
          resourceId: referralId,
          summary: `Updated referral ${referralId} to ${nextStatus}.`,
        },
        ...prev,
      ]);

      fetch(`/api/v1/referrals/${encodeURIComponent(referralId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          followUpNotes,
          actorName: user?.displayName,
          actorRole: user?.role,
          note,
        }),
      }).catch(() => undefined);

      if (user && !user.isDemoAccount) {
        updateReferralStatusInFirestore(referralId, nextStatus, followUpNotes ?? '').catch(
          () => undefined,
        );
      }

      pushToast(`Referral updated to "${nextStatus}"`, 'success');
    },
    [pushToast, user],
  );

  const toggleClinicalRule = useCallback(
    (ruleId: string) => {
      setRules((prev) =>
        prev.map((r) => (r.ruleId === ruleId ? { ...r, enabled: !r.enabled } : r)),
      );
      pushToast(`Clinical rule ${ruleId} toggled`, 'info');
    },
    [pushToast],
  );

  const updateManagedUserRole = useCallback(
    (userId: string, role: WorkerRole) => {
      setManagedUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
      pushToast('User role updated', 'success');
    },
    [pushToast],
  );

  const addManagedUser = useCallback(
    (name: string, email: string, role: WorkerRole, facility: string) => {
      const id = `usr-${Date.now()}`;
      setManagedUsers((prev) => [{ id, name, email, role, facility, active: true }, ...prev]);
      pushToast(`Added ${name} (${role})`, 'success');
    },
    [pushToast],
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    pushToast('All notifications marked as read', 'info');
  }, [pushToast]);

  const resetDemoData = useCallback(() => {
    const fresh = createInitialDemoState();
    setPatients(fresh.patients);
    setAssessments(fresh.assessments);
    setReferrals(fresh.referrals);
    setAuditLogs(fresh.auditLogs);
    setNotifications(fresh.notifications);
    setRules(DEFAULT_CLINICAL_RULES);
    setSelectedAssessmentId(fresh.assessments[0]?.id ?? null);
    setSelectedReferralId(fresh.referrals[0]?.id ?? null);
    localStorage.removeItem(STORAGE_KEY_STATE);
    pushToast('Demo workspace reset to initial synthetic scenarios', 'success');
  }, [pushToast]);

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        selectedPatientId,
        selectedAssessmentId,
        selectedReferralId,
        presetScenarioId,
        clearPresetScenario: () => setPresetScenarioId(null),
        appearance,
        setAppearance,
        palette,
        setPalette,
        language,
        setLanguage,
        resolvedDark,
        user,
        enterDemoMode,
        signInGoogleAccount,
        signOutUser,
        setActiveRole,
        updateUserProfile,
        patients,
        assessments,
        referrals,
        rules,
        auditLogs,
        notifications,
        managedUsers,
        geminiServerConfigured,
        useSimulatedMode,
        setUseSimulatedMode,
        materniqEnabled,
        setMaterniqEnabled,
        retentionDays,
        setRetentionDays,
        saveCompletedAssessment,
        createReferralFromAssessment,
        advanceReferralStatus,
        toggleClinicalRule,
        updateManagedUserRole,
        addManagedUser,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoData,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
