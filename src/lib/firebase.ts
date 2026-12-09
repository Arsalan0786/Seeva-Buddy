import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AvatarAccent,
  PatientRecord,
  ReferralRecord,
  TriageAssessmentRecord,
  WorkerRole,
} from '../types/clinical';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connectivity test (per Firebase integration guidelines)
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  const user = cred.user;
  // Sync non-PII user profile & isolated PII private doc
  if (user.emailVerified) {
    try {
      const safeHttpsPhoto =
        user.photoURL && /^https:\/\/[^\s]+$/i.test(user.photoURL) && user.photoURL.length <= 512
          ? user.photoURL
          : null;
      await setDoc(
        doc(db, 'users', user.uid),
        {
          uid: user.uid,
          displayName: (user.displayName || 'Healthcare Worker').slice(0, 120),
          role: 'ANM / Nurse' as WorkerRole,
          facilityName: 'PHC Raikot Rural',
          preferredLanguage: 'en',
          ...(safeHttpsPhoto ? { photoUrl: safeHttpsPhoto } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      if (user.email) {
        await setDoc(
          doc(db, 'users', user.uid, 'private', 'info'),
          {
            uid: user.uid,
            email: user.email.slice(0, 160),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      }
    } catch {
      // Existing profile may fail create-only timestamp rule on re-login; ignore gracefully
    }
  }
  return user;
}

export async function loadUserProfileFromFirestore(uid: string): Promise<{
  displayName?: string;
  photoUrl?: string | null;
  avatarAccent?: AvatarAccent;
} | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.uid !== uid) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      displayName: typeof data.displayName === 'string' ? data.displayName : undefined,
      photoUrl: typeof data.photoUrl === 'string' || data.photoUrl === null ? data.photoUrl : undefined,
      avatarAccent: typeof data.avatarAccent === 'string' ? (data.avatarAccent as AvatarAccent) : undefined,
    };
  } catch {
    return null;
  }
}

export async function updateUserProfileInFirestore(updates: {
  displayName?: string;
  photoUrl?: string | null;
  avatarAccent?: AvatarAccent;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.displayName === 'string' && updates.displayName.trim()) {
    payload.displayName = updates.displayName.trim().slice(0, 120);
  }
  if (updates.avatarAccent) {
    payload.avatarAccent = updates.avatarAccent;
  }
  // Never store base64 blobs in Firestore; only sync null or validated https:// URLs <= 512 chars
  if (updates.photoUrl === null) {
    payload.photoUrl = null;
  } else if (
    typeof updates.photoUrl === 'string' &&
    /^https:\/\/[^\s]+$/i.test(updates.photoUrl) &&
    updates.photoUrl.length <= 512
  ) {
    payload.photoUrl = updates.photoUrl;
  }
  if (Object.keys(payload).length <= 1) return;
  const path = `users/${user.uid}`;
  try {
    await updateDoc(doc(db, 'users', user.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function signOutFirebase(): Promise<void> {
  await firebaseSignOut(auth);
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function persistPatientToFirestore(patient: PatientRecord): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const path = `patients/${patient.id}`;
  try {
    await setDoc(doc(db, 'patients', patient.id), {
      ownerId: user.uid,
      patientCode: patient.patientCode.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64),
      displayName: patient.displayName.slice(0, 120),
      ...(patient.age != null ? { age: patient.age } : {}),
      ...(patient.gestationalAgeWeeks != null
        ? { gestationalAgeWeeks: patient.gestationalAgeWeeks }
        : {}),
      ...(patient.gravidity != null ? { gravidity: patient.gravidity } : {}),
      ...(patient.parity != null ? { parity: patient.parity } : {}),
      village: (patient.village || '').slice(0, 120),
      facilityName: patient.facilityName.slice(0, 160),
      assignedWorkerName: (patient.assignedWorkerName || '').slice(0, 120),
      ...(patient.latestTriageCategory ? { latestTriageCategory: patient.latestTriageCategory } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistAssessmentToFirestore(
  assessment: TriageAssessmentRecord,
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const path = `assessments/${assessment.id}`;
  try {
    await setDoc(doc(db, 'assessments', assessment.id), {
      ownerId: user.uid,
      patientId: assessment.patientId,
      patientCode: assessment.patientCode.slice(0, 64),
      triageCategory: assessment.triageCategory,
      aiMode: assessment.aiMode,
      status: assessment.status,
      facilityName: assessment.facilityName.slice(0, 160),
      workerName: (assessment.workerName || '').slice(0, 120),
      languageDetected: (assessment.voiceData?.languageDetected || 'Not recorded').slice(0, 64),
      originalTranscript: (assessment.voiceData?.originalTranscript || '').slice(0, 4000),
      normalizedTranscript: (assessment.voiceData?.normalizedEnglishTranscript || '').slice(0, 4000),
      clinicalSummary: assessment.clinicalSummary.slice(0, 4000),
      dangerSignCount: assessment.findings.filter((f) => f.status === 'verified').length,
      unverifiedFlagCount: assessment.findings.filter((f) => f.status === 'requires_human_review')
        .length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistReferralToFirestore(referral: ReferralRecord): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const path = `referrals/${referral.id}`;
  try {
    await setDoc(doc(db, 'referrals', referral.id), {
      ownerId: user.uid,
      assessmentId: referral.assessmentId,
      patientId: referral.patientId,
      patientCode: referral.patientCode.slice(0, 64),
      referringFacility: referral.referringFacility.slice(0, 160),
      destinationHospital: referral.destinationHospital.slice(0, 160),
      triageCategory: referral.triageCategory,
      status: referral.status,
      reasonForReferral: referral.reasonForReferral.slice(0, 1200),
      responsibleWorker: referral.responsibleWorker.slice(0, 120),
      followUpNotes: (referral.followUpNotes || '').slice(0, 2000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateReferralStatusInFirestore(
  referralId: string,
  status: ReferralRecord['status'],
  followUpNotes: string,
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const path = `referrals/${referralId}`;
  try {
    await updateDoc(doc(db, 'referrals', referralId), {
      status,
      followUpNotes: followUpNotes.slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadUserCountsFromFirestore(): Promise<{
  patientsCount: number;
  assessmentsCount: number;
}> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return { patientsCount: 0, assessmentsCount: 0 };
  try {
    const pSnap = await getDocs(
      query(collection(db, 'patients'), where('ownerId', '==', user.uid), limit(50)),
    );
    const aSnap = await getDocs(
      query(collection(db, 'assessments'), where('ownerId', '==', user.uid), limit(50)),
    );
    return { patientsCount: pSnap.size, assessmentsCount: aSnap.size };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'patients');
  }
}
