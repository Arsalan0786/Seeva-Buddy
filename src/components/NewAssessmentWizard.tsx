import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Crop,
  FileAudio,
  FileImage,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCw,
  ShieldCheck,
  Square,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_SCENARIOS, createDemoWavDataUrl } from '../data/demoScenarios';
import { normalizeClinicalInputs, type ManualOverridesInput } from '../clinical/rulesEngine';
import { t } from '../i18n/translations';
import type { ANCCardExtractionResult, VoiceExtractionResult } from '../types/clinical';
import { ProvenanceText } from './TriageBadge';

const PIPELINE_STAGES = [
  '1. Processing multilingual voice transcript & negations',
  '2. Extracting & validating handwritten ANC card fields',
  '3. Normalizing clinical measurements & provenance',
  '4. Evaluating deterministic WHO / MoHFW clinical rules',
  '5. Running independent Pass 2 verbatim evidence audit',
  '6. Preparing clinical summary & hospital referral record',
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export function NewAssessmentWizard() {
  const {
    user,
    language,
    rules,
    materniqEnabled,
    useSimulatedMode,
    geminiServerConfigured,
    presetScenarioId,
    clearPresetScenario,
    saveCompletedAssessment,
    navigate,
    pushToast,
  } = useApp();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Step 1: Patient Info
  const [patientCode, setPatientCode] = useState(`ANC-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`);
  const [displayName, setDisplayName] = useState('');
  const [age, setAge] = useState<string>('26');
  const [gestationalAgeWeeks, setGestationalAgeWeeks] = useState<string>('32');
  const [gravidity, setGravidity] = useState<string>('2');
  const [parity, setParity] = useState<string>('1');
  const [village, setVillage] = useState('Raikot Block');
  const [facilityName, setFacilityName] = useState(user?.facilityName || 'PHC Raikot Rural');
  const [assignedWorkerName, setAssignedWorkerName] = useState(user?.displayName || 'Sunita Kaur (ANM)');
  const [assessmentDate, setAssessmentDate] = useState(new Date().toISOString().slice(0, 10));
  const [step1Error, setStep1Error] = useState('');

  // Step 2: Voice Note
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [audioMime, setAudioMime] = useState<string | undefined>(undefined);
  const [audioBase64, setAudioBase64] = useState<string | undefined>(undefined);
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [voiceUploadProgress, setVoiceUploadProgress] = useState(0);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceData, setVoiceData] = useState<VoiceExtractionResult | null>(null);
  const [editableOriginalTranscript, setEditableOriginalTranscript] = useState('');
  const [editableEnglishTranscript, setEditableEnglishTranscript] = useState('');
  const [voiceLanguageHint, setVoiceLanguageHint] = useState('Hindi / Punjabi / English (Mixed)');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordTimerRef = useRef<number | null>(null);

  // Step 3: ANC Card Upload
  const [ancImages, setAncImages] = useState<Array<{ url: string; name: string; mime: string; base64?: string }>>([]);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [imgRotation, setImgRotation] = useState(0);
  const [imgCropZoom, setImgCropZoom] = useState(false);
  const [ancUploadProgress, setAncUploadProgress] = useState(0);
  const [ancLoading, setAncLoading] = useState(false);
  const [ancData, setAncData] = useState<ANCCardExtractionResult | null>(null);

  // Manual clinician corrections / confirmations (strictly tracked separately from AI extraction)
  const [manualBpSys, setManualBpSys] = useState<string>('');
  const [manualBpDia, setManualBpDia] = useState<string>('');
  const [manualHb, setManualHb] = useState<string>('');
  const [manualWeight, setManualWeight] = useState<string>('');
  const [manualBloodSugar, setManualBloodSugar] = useState<string>('');
  const [manualTemp, setManualTemp] = useState<string>('');
  const [confirmedVitals, setConfirmedVitals] = useState<Record<string, boolean>>({});

  // Step 5: Pipeline execution state
  const [runningPipeline, setRunningPipeline] = useState(false);
  const [pipelineStageIdx, setPipelineStageIdx] = useState(-1);
  const [pipelineError, setPipelineError] = useState('');

  const loadDemoScenario = useCallback(
    (scenarioId: 'scenario-a' | 'scenario-b' | 'scenario-c') => {
      const sc = DEMO_SCENARIOS.find((s) => s.id === scenarioId);
      if (!sc) return;
      setPatientCode(sc.patient.patientCode);
      setDisplayName(sc.patient.displayName);
      setAge(sc.patient.age != null ? String(sc.patient.age) : '');
      setGestationalAgeWeeks(
        sc.patient.gestationalAgeWeeks != null ? String(sc.patient.gestationalAgeWeeks) : '',
      );
      setGravidity(sc.patient.gravidity != null ? String(sc.patient.gravidity) : '');
      setParity(sc.patient.parity != null ? String(sc.patient.parity) : '');
      setVillage(sc.patient.village);
      setFacilityName(sc.patient.facilityName);
      setAssignedWorkerName(sc.patient.assignedWorkerName);

      // Load Voice
      setVoiceData(sc.voice);
      setEditableOriginalTranscript(sc.voice.originalTranscript);
      setEditableEnglishTranscript(sc.voice.normalizedEnglishTranscript);
      setAudioUrl(createDemoWavDataUrl(3.5, scenarioId === 'scenario-a' ? 290 : 240));
      setAudioFileName(`${sc.patient.patientCode}_voice_note.wav`);
      setAudioDuration(sc.voice.durationSeconds ?? 15);
      setVoiceUploadProgress(100);

      // Load ANC Card image & extraction
      setAncData(sc.anc);
      setAncImages(
        sc.anc.imageUrls.map((url, idx) => ({
          url,
          name: `${sc.patient.patientCode}_anc_page_${idx + 1}.jpg`,
          mime: 'image/jpeg',
        })),
      );
      setActiveImgIdx(0);
      setImgRotation(0);
      setImgCropZoom(false);
      setAncUploadProgress(100);

      // Clear manual overrides so provenance accurately reflects Voice & ANC Card
      setManualBpSys('');
      setManualBpDia('');
      setManualHb('');
      setManualWeight('');
      setManualBloodSugar('');
      setManualTemp('');
      setConfirmedVitals({});
      setPipelineError('');

      pushToast(`Loaded ${sc.title}`, 'success', 'All 5 steps are populated and ready to inspect or run.');
    },
    [pushToast],
  );

  useEffect(() => {
    if (presetScenarioId) {
      loadDemoScenario(presetScenarioId);
      clearPresetScenario();
    }
  }, [presetScenarioId, loadDemoScenario, clearPresetScenario]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
    };
  }, []);

  const manualInput: ManualOverridesInput = useMemo(
    () => ({
      systolicBp: manualBpSys.trim() ? Number(manualBpSys) : null,
      diastolicBp: manualBpDia.trim() ? Number(manualBpDia) : null,
      hemoglobin: manualHb.trim() ? Number(manualHb) : null,
      weightKg: manualWeight.trim() ? Number(manualWeight) : null,
      bloodSugarMgDl: manualBloodSugar.trim() ? Number(manualBloodSugar) : null,
      temperatureC: manualTemp.trim() ? Number(manualTemp) : null,
      confirmedVitals,
    }),
    [manualBpSys, manualBpDia, manualHb, manualWeight, manualBloodSugar, manualTemp, confirmedVitals],
  );

  const effectiveVoiceData: VoiceExtractionResult | null = useMemo(() => {
    if (!voiceData && !editableOriginalTranscript.trim()) return null;
    if (!voiceData) {
      return {
        originalTranscript: editableOriginalTranscript,
        normalizedEnglishTranscript: editableEnglishTranscript || editableOriginalTranscript,
        languageDetected: voiceLanguageHint,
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
        aiMode: useSimulatedMode || !geminiServerConfigured ? 'simulated_demo' : 'gemini',
      };
    }
    return {
      ...voiceData,
      originalTranscript: editableOriginalTranscript,
      normalizedEnglishTranscript: editableEnglishTranscript,
    };
  }, [voiceData, editableOriginalTranscript, editableEnglishTranscript, voiceLanguageHint, useSimulatedMode, geminiServerConfigured]);

  const previewNormalized = useMemo(
    () =>
      normalizeClinicalInputs({
        patientGestationalAgeWeeks: gestationalAgeWeeks ? Number(gestationalAgeWeeks) : null,
        voiceData: effectiveVoiceData,
        ancData,
        manual: manualInput,
      }),
    [gestationalAgeWeeks, effectiveVoiceData, ancData, manualInput],
  );

  // Audio recording via MediaRecorder
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        setAudioFileName(`mic_recording_${Date.now()}.webm`);
        setAudioMime(blob.type || 'audio/webm');
        const file = new File([blob], 'recording.webm', { type: blob.type || 'audio/webm' });
        const b64 = await fileToBase64(file);
        setAudioBase64(b64);
        setVoiceUploadProgress(100);
        stream.getTracks().forEach((tr) => tr.stop());
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      pushToast(
        'Microphone permission unavailable',
        'warning',
        'Upload an audio file, type a multilingual transcript, or load a demo scenario.',
      );
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
    setAudioDuration(recordingSeconds);
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
  };

  const handleAudioFileUpload = async (file: File) => {
    if (!file.type.startsWith('audio/')) {
      pushToast('Invalid audio file', 'error', 'Upload MP3, WAV, WebM, OGG, or M4A audio.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      pushToast('File too large', 'error', 'Audio recording must be under 12 MB.');
      return;
    }
    setVoiceUploadProgress(40);
    const url = URL.createObjectURL(file);
    const b64 = await fileToBase64(file);
    setAudioUrl(url);
    setAudioFileName(file.name);
    setAudioMime(file.type);
    setAudioBase64(b64);
    setVoiceUploadProgress(100);
    pushToast('Audio recording attached', 'success', file.name);
  };

  const handleAnalyzeVoice = async () => {
    if (!audioBase64 && !editableOriginalTranscript.trim()) {
      pushToast('Add an audio note or transcript first', 'warning');
      return;
    }
    setVoiceLoading(true);
    try {
      const res = await fetch('/api/v1/audio/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: audioMime,
          transcriptText: editableOriginalTranscript,
          preferredLanguage: voiceLanguageHint,
          forceSimulated: useSimulatedMode || !geminiServerConfigured,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Transcription failed');
      setVoiceData(data);
      setEditableOriginalTranscript(data.originalTranscript);
      setEditableEnglishTranscript(data.normalizedEnglishTranscript);
      pushToast(
        data.aiMode === 'gemini'
          ? 'Voice processed via Gemini AI'
          : 'Voice processed (Simulated Demo Mode)',
        'success',
      );
    } catch (err) {
      pushToast(
        'Audio processing failed',
        'error',
        err instanceof Error ? err.message : 'Please retry.',
      );
    } finally {
      setVoiceLoading(false);
    }
  };

  const handleAncFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const valid: Array<{ url: string; name: string; mime: string; base64?: string }> = [];
    setAncUploadProgress(35);
    for (const file of Array.from(files)) {
      if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
        pushToast(`Unsupported file skipped: ${file.name}`, 'warning', 'Use JPEG, PNG, or PDF.');
        continue;
      }
      if (file.size > 12 * 1024 * 1024) {
        pushToast(`File too large: ${file.name}`, 'error', 'Max 12 MB per ANC document.');
        continue;
      }
      const b64 = await fileToBase64(file);
      valid.push({
        url: URL.createObjectURL(file),
        name: file.name,
        mime: file.type,
        base64: b64,
      });
    }
    if (valid.length > 0) {
      setAncImages((prev) => [...prev, ...valid]);
      setActiveImgIdx(0);
      setAncUploadProgress(100);
      pushToast(`${valid.length} ANC document page(s) added`, 'success');
    } else {
      setAncUploadProgress(0);
    }
  };

  const handleExtractAnc = async () => {
    const activeDoc = ancImages[activeImgIdx];
    if (!activeDoc) {
      pushToast('Upload an ANC card image or PDF first', 'warning');
      return;
    }
    setAncLoading(true);
    try {
      let base64 = activeDoc.base64;
      // If using a static demo asset URL, convert via fetch -> blob -> base64 for real Gemini extraction
      if (!base64 && activeDoc.url.startsWith('/')) {
        const blobRes = await fetch(activeDoc.url);
        const blob = await blobRes.blob();
        base64 = await fileToBase64(new File([blob], activeDoc.name, { type: activeDoc.mime }));
      }
      const res = await fetch('/api/v1/documents/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: activeDoc.mime,
          forceSimulated: useSimulatedMode || !geminiServerConfigured,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Document extraction failed');
      setAncData({
        ...data,
        imageUrls: ancImages.map((img) => img.url),
      });
      pushToast(
        data.aiMode === 'gemini'
          ? 'ANC card extracted via Gemini Vision'
          : 'ANC extraction preview ready (Simulated Mode)',
        'success',
      );
    } catch (err) {
      pushToast(
        'ANC extraction failed',
        'error',
        err instanceof Error ? err.message : 'Retry or enter values manually.',
      );
    } finally {
      setAncLoading(false);
    }
  };

  const handleStep1Next = () => {
    if (patientCode.trim().length < 2) {
      setStep1Error('Please provide a pseudonymous Patient ID (at least 2 characters).');
      return;
    }
    if (!facilityName.trim()) {
      setStep1Error('Healthcare facility name is required.');
      return;
    }
    setStep1Error('');
    setStep(2);
  };

  const runFullTriagePipeline = async () => {
    setPipelineError('');
    setRunningPipeline(true);
    setPipelineStageIdx(0);

    try {
      // Progressively execute verifiable steps with real backend call
      let voiceToUse = effectiveVoiceData;
      if (editableOriginalTranscript.trim() && !voiceData) {
        const vRes = await fetch('/api/v1/audio/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transcriptText: editableOriginalTranscript,
            preferredLanguage: voiceLanguageHint,
            forceSimulated: useSimulatedMode || !geminiServerConfigured,
          }),
        });
        if (vRes.ok) {
          voiceToUse = await vRes.json();
        }
      }

      setPipelineStageIdx(1);
      await new Promise((r) => setTimeout(r, 220));
      setPipelineStageIdx(2);
      await new Promise((r) => setTimeout(r, 220));
      setPipelineStageIdx(3);

      const response = await fetch('/api/v1/triage/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient: {
            patientCode: patientCode.trim(),
            displayName: displayName.trim() || patientCode.trim(),
            age: age ? Number(age) : null,
            gestationalAgeWeeks: gestationalAgeWeeks ? Number(gestationalAgeWeeks) : null,
            gravidity: gravidity ? Number(gravidity) : null,
            parity: parity ? Number(parity) : null,
            village: village.trim(),
            facilityName: facilityName.trim(),
            assignedWorkerName: assignedWorkerName.trim(),
            assessmentDate,
          },
          voiceData: voiceToUse,
          ancData: ancData
            ? { ...ancData, imageUrls: ancImages.map((img) => img.url) }
            : null,
          manual: manualInput,
          rules,
          materniqEnabled,
          forceSimulated: useSimulatedMode || !geminiServerConfigured,
        }),
      });

      setPipelineStageIdx(4);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Triage evaluation failed.');
      }

      setPipelineStageIdx(5);
      await new Promise((r) => setTimeout(r, 260));

      saveCompletedAssessment(data, {
        patientCode: patientCode.trim(),
        displayName: displayName.trim() || patientCode.trim(),
        age: age ? Number(age) : null,
        gestationalAgeWeeks: data.gestationalAgeWeeks,
        gravidity: gravidity ? Number(gravidity) : null,
        parity: parity ? Number(parity) : null,
        village: village.trim(),
        facilityName: facilityName.trim(),
        assignedWorkerName: assignedWorkerName.trim(),
      });

      pushToast(
        `Triage complete: ${data.triageCategory.replace(/_/g, ' ')}`,
        data.triageCategory === 'EMERGENCY' ? 'warning' : 'success',
      );
      navigate('results', { assessmentId: data.id });
    } catch (err) {
      setPipelineError(err instanceof Error ? err.message : 'Unable to complete triage pipeline.');
      pushToast('Triage pipeline error', 'error');
    } finally {
      setRunningPipeline(false);
    }
  };

  const stepsMeta = [
    { id: 1 as const, label: t(language, 'step1Title') },
    { id: 2 as const, label: t(language, 'step2Title') },
    { id: 3 as const, label: t(language, 'step3Title') },
    { id: 4 as const, label: t(language, 'step4Title') },
    { id: 5 as const, label: t(language, 'step5Title') },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-tight">
            {t(language, 'navNewAssessment')}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Guided 5-step multimodal capture, clinician verification, and deterministic WHO/MoHFW
            triage.
          </p>
        </div>

        {/* Instant Hackathon Demo Scenario Preloaders */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadDemoScenario('scenario-a')}
            className="px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            {t(language, 'loadScenarioA')}
          </button>
          <button
            type="button"
            onClick={() => loadDemoScenario('scenario-b')}
            className="px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            {t(language, 'loadScenarioB')}
          </button>
          <button
            type="button"
            onClick={() => loadDemoScenario('scenario-c')}
            className="px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            {t(language, 'loadScenarioC')}
          </button>
        </div>
      </div>

      {/* Horizontal Step Progress Bar */}
      <nav aria-label="Assessment steps" className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {stepsMeta.map((s) => {
          const isCurrent = step === s.id;
          const isDone = step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              aria-current={isCurrent ? 'step' : undefined}
              onClick={() => setStep(s.id)}
              className="text-left rounded-lg border px-3 py-2.5 transition-colors cursor-pointer"
              style={{
                backgroundColor: isCurrent ? 'var(--accent-soft)' : 'var(--bg-surface)',
                borderColor: isCurrent ? 'var(--accent-primary)' : 'var(--border-subtle)',
              }}
            >
              <p
                className="font-mono-tabular text-[11px] font-semibold"
                style={{
                  color: isCurrent
                    ? 'var(--accent-soft-fg)'
                    : isDone
                      ? 'var(--status-verified-fg)'
                      : 'var(--text-muted)',
                }}
              >
                Step 0{s.id} {isDone ? '✓' : ''}
              </p>
              <p className="text-xs font-medium mt-0.5 truncate">{s.label}</p>
            </button>
          );
        })}
      </nav>

      {/* STEP 1 — Patient Information */}
      {step === 1 && (
        <section
          className="rounded-xl border p-6 space-y-6"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="font-display text-lg font-semibold">
              Step 1 — {t(language, 'step1Title')}
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              Use a pseudonymous Patient ID to minimize personally identifiable information. Name
              and optional demographics are never forced.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="p-code" className="block text-xs font-medium mb-1.5">
                {t(language, 'fieldPatientCode')} *
              </label>
              <input
                id="p-code"
                type="text"
                required
                aria-invalid={Boolean(step1Error && patientCode.trim().length < 2)}
                aria-describedby={step1Error ? 'step1-error-msg' : undefined}
                value={patientCode}
                onChange={(e) => setPatientCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono-tabular"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="p-name" className="block text-xs font-medium mb-1.5">
                {t(language, 'fieldPatientName')}
              </label>
              <input
                id="p-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Optional pseudonym or initials"
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="p-date" className="block text-xs font-medium mb-1.5">
                {t(language, 'fieldAssessmentDate')}
              </label>
              <input
                id="p-date"
                type="date"
                value={assessmentDate}
                onChange={(e) => setAssessmentDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono-tabular"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="p-age" className="block text-xs font-medium mb-1.5">
                {t(language, 'fieldAge')}
              </label>
              <input
                id="p-age"
                type="number"
                min={12}
                max={55}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono-tabular"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="p-ga" className="block text-xs font-medium mb-1.5">
                {t(language, 'fieldGestationalAge')}
              </label>
              <input
                id="p-ga"
                type="number"
                min={1}
                max={44}
                value={gestationalAgeWeeks}
                onChange={(e) => setGestationalAgeWeeks(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono-tabular"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="p-grav" className="block text-xs font-medium mb-1.5">
                  {t(language, 'fieldGravidity')}
                </label>
                <input
                  id="p-grav"
                  type="number"
                  min={1}
                  max={15}
                  value={gravidity}
                  onChange={(e) => setGravidity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono-tabular"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
                />
              </div>
              <div>
                <label htmlFor="p-par" className="block text-xs font-medium mb-1.5">
                  {t(language, 'fieldParity')}
                </label>
                <input
                  id="p-par"
                  type="number"
                  min={0}
                  max={15}
                  value={parity}
                  onChange={(e) => setParity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono-tabular"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="p-village" className="block text-xs font-medium mb-1.5">
                {t(language, 'fieldVillage')}
              </label>
              <input
                id="p-village"
                type="text"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="p-facility" className="block text-xs font-medium mb-1.5">
                {t(language, 'fieldFacility')} *
              </label>
              <input
                id="p-facility"
                type="text"
                value={facilityName}
                onChange={(e) => setFacilityName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="p-worker" className="block text-xs font-medium mb-1.5">
                {t(language, 'fieldWorker')}
              </label>
              <input
                id="p-worker"
                type="text"
                value={assignedWorkerName}
                onChange={(e) => setAssignedWorkerName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              />
            </div>
          </div>

          {step1Error && (
            <p
              id="step1-error-msg"
              role="alert"
              className="text-xs font-medium"
              style={{ color: 'var(--triage-emergency-fg)' }}
            >
              {step1Error}
            </p>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleStep1Next}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
            >
              {t(language, 'btnNext')}: {t(language, 'step2Title')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 2 — Voice Note Upload & Multilingual Transcript Review */}
      {step === 2 && (
        <section
          className="rounded-xl border p-6 space-y-6"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold">
                Step 2 — {t(language, 'step2Title')}
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                Record directly or upload Hindi, Punjabi, English, or mixed-language audio. Original
                transcript is preserved verbatim for evidence verification.
              </p>
            </div>
            <select
              aria-label="Voice language hint"
              value={voiceLanguageHint}
              onChange={(e) => setVoiceLanguageHint(e.target.value)}
              className="h-9 px-3 rounded-lg border text-xs font-medium"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
            >
              <option>Hindi / Punjabi / English (Mixed)</option>
              <option>Hindi (हिन्दी)</option>
              <option>Punjabi (ਪੰਜਾਬੀ)</option>
              <option>English</option>
            </select>
          </div>

          {/* Audio Capture & Drag/Drop Zone */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              className="rounded-xl border border-dashed p-5 flex flex-col justify-between gap-4"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleAudioFileUpload(file);
              }}
            >
              <div className="flex items-start gap-3">
                <FileAudio className="w-5 h-5 mt-0.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                <div>
                  <p className="text-sm font-semibold">Upload existing voice recording</p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Drag &amp; drop MP3, WAV, WebM, or M4A (max 12 MB)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <label
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                >
                  <Upload className="w-4 h-4" />
                  Choose Audio File
                  <input
                    type="file"
                    accept="audio/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleAudioFileUpload(f);
                    }}
                  />
                </label>
                {voiceUploadProgress > 0 && (
                  <span className="font-mono-tabular text-xs" style={{ color: 'var(--status-verified-fg)' }}>
                    {voiceUploadProgress}% ready
                  </span>
                )}
              </div>
            </div>

            <div
              className="rounded-xl border p-5 flex flex-col justify-between gap-4"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">Device Microphone Recording</p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {isRecording
                      ? `Recording active — 00:${String(recordingSeconds).padStart(2, '0')}`
                      : 'Speak naturally in Hindi, Punjabi, or English'}
                  </p>
                </div>
                {isRecording && (
                  <div className="flex items-end gap-1 h-5" aria-hidden="true">
                    {[12, 18, 10, 20, 14].map((h, i) => (
                      <span
                        key={i}
                        className="w-1 rounded-sm animate-pulse"
                        style={{ height: `${h}px`, backgroundColor: 'var(--triage-emergency-solid)' }}
                      />
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3">
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={startRecording}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-primary-fg)',
                    }}
                  >
                    <Mic className="w-4 h-4" />
                    Record Voice Note
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--triage-emergency-solid)', color: '#ffffff' }}
                  >
                    <Square className="w-3.5 h-3.5" />
                    Stop Recording
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Audio Player Bar */}
          {audioUrl && (
            <div
              className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (!audioRef.current) return;
                    if (isPlaying) {
                      audioRef.current.pause();
                      setIsPlaying(false);
                    } else {
                      audioRef.current.play().catch(() => undefined);
                      setIsPlaying(true);
                    }
                  }}
                  aria-label={isPlaying ? 'Pause audio recording' : 'Play audio recording'}
                  className="w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{audioFileName}</p>
                  <p className="font-mono-tabular text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Duration: {audioDuration || 4}s · Ready for transcription
                  </p>
                </div>
                <audio
                  ref={audioRef}
                  src={audioUrl}
                  onEnded={() => setIsPlaying(false)}
                  className="hidden"
                />
              </div>

              <button
                type="button"
                onClick={handleAnalyzeVoice}
                disabled={voiceLoading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
              >
                {voiceLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Transcribe &amp; Extract Clinical Terms
              </button>
            </div>
          )}

          {/* Side-by-side Original vs Normalized Transcript Review */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="orig-transcript" className="text-xs font-semibold">
                  Original Verbatim Transcript (Preserved for Audit)
                </label>
                {voiceData?.languageDetected && (
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Detected: {voiceData.languageDetected}
                  </span>
                )}
              </div>
              <textarea
                id="orig-transcript"
                rows={5}
                value={editableOriginalTranscript}
                onChange={(e) => setEditableOriginalTranscript(e.target.value)}
                placeholder='e.g., "Patient keh rahi hai ke bachay ki movement kal se kam ho gayi hai aur sar mein bohot dard hai."'
                className="w-full p-3.5 rounded-lg border text-sm leading-relaxed"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="norm-transcript" className="text-xs font-semibold">
                  Normalized English Clinical Transcript (Editable)
                </label>
                {voiceData && (
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Mode: {voiceData.aiMode === 'gemini' ? 'Gemini API' : 'Simulated Demo'}
                  </span>
                )}
              </div>
              <textarea
                id="norm-transcript"
                rows={5}
                value={editableEnglishTranscript}
                onChange={(e) => setEditableEnglishTranscript(e.target.value)}
                placeholder="Normalized clinical summary will appear after processing, or edit directly to correct errors."
                className="w-full p-3.5 rounded-lg border text-sm leading-relaxed"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              />
            </div>
          </div>

          {!audioUrl && editableOriginalTranscript.trim() && (
            <div className="flex justify-start">
              <button
                type="button"
                onClick={handleAnalyzeVoice}
                disabled={voiceLoading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-strong)' }}
              >
                {voiceLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Analyze Typed Transcript
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <ArrowLeft className="w-4 h-4" />
              {t(language, 'btnBack')}
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
            >
              {t(language, 'btnNext')}: {t(language, 'step3Title')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 3 — Handwritten ANC Card Upload & Extraction */}
      {step === 3 && (
        <section
          className="rounded-xl border p-6 space-y-6"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold">
                Step 3 — {t(language, 'step3Title')}
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                Upload JPEG, PNG, or PDF pages of the handwritten ANC card. Unreadable fields remain
                null and are never silently guessed.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              >
                <Camera className="w-4 h-4" />
                Camera Capture
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => handleAncFiles(e.target.files)}
                />
              </label>
              <label
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
              >
                <Upload className="w-4 h-4" />
                Add Pages
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  multiple
                  className="sr-only"
                  onChange={(e) => handleAncFiles(e.target.files)}
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Image Viewer + Rotate/Crop */}
            <div className="lg:col-span-5 space-y-3">
              {ancImages.length === 0 ? (
                <div
                  className="h-72 rounded-xl border border-dashed flex flex-col items-center justify-center p-6 text-center"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleAncFiles(e.dataTransfer.files);
                  }}
                >
                  <FileImage className="w-8 h-8 mb-2" style={{ color: 'var(--text-muted)' }} />
                  <p className="text-sm font-medium">Drag &amp; drop ANC card photo or PDF</p>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                    Or click a Demo Scenario button above to inspect a sample handwritten card.
                  </p>
                </div>
              ) : (
                <>
                  <div
                    className="rounded-xl border overflow-hidden relative h-80 flex items-center justify-center"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                  >
                    <img
                      src={ancImages[activeImgIdx]?.url}
                      alt={`Uploaded antenatal care card page ${activeImgIdx + 1}`}
                      referrerPolicy="no-referrer"
                      style={{
                        transform: `rotate(${imgRotation}deg) scale(${imgCropZoom ? 1.35 : 1})`,
                      }}
                      className="max-h-full max-w-full object-contain transition-transform duration-200"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setImgRotation((r) => (r + 90) % 360)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                        style={{ borderColor: 'var(--border-strong)' }}
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        Rotate
                      </button>
                      <button
                        type="button"
                        onClick={() => setImgCropZoom((z) => !z)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                        style={{
                          borderColor: imgCropZoom ? 'var(--accent-primary)' : 'var(--border-strong)',
                          backgroundColor: imgCropZoom ? 'var(--accent-soft)' : 'transparent',
                        }}
                      >
                        <Crop className="w-3.5 h-3.5" />
                        {imgCropZoom ? 'Reset Crop Zoom' : 'Focus / Crop'}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleExtractAnc}
                      disabled={ancLoading}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
                      style={{
                        backgroundColor: 'var(--accent-primary)',
                        color: 'var(--accent-primary-fg)',
                      }}
                    >
                      {ancLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Extract Card Fields
                    </button>
                  </div>
                  {ancImages.length > 1 && (
                    <div className="flex items-center gap-2 overflow-x-auto pt-1">
                      {ancImages.map((img, idx) => (
                        <button
                          key={img.name + idx}
                          type="button"
                          onClick={() => setActiveImgIdx(idx)}
                          className="px-2.5 py-1 rounded border text-xs font-mono-tabular cursor-pointer"
                          style={{
                            borderColor:
                              idx === activeImgIdx ? 'var(--accent-primary)' : 'var(--border-subtle)',
                            backgroundColor:
                              idx === activeImgIdx ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                          }}
                        >
                          Page {idx + 1}
                        </button>
                      ))}
                    </div>
                  )}
                  {ancUploadProgress > 0 && (
                    <p className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                      {ancImages.length} page(s) uploaded · {ancUploadProgress}% complete
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Extracted Values + Confidence + Clinician Override Table */}
            <div className="lg:col-span-7 space-y-4">
              {ancData?.extraction_warnings && ancData.extraction_warnings.length > 0 && (
                <div
                  className="rounded-lg border p-3.5 text-xs space-y-1"
                  style={{
                    backgroundColor: 'var(--status-review-bg)',
                    borderColor: 'var(--triage-urgent-border)',
                    color: 'var(--status-review-fg)',
                  }}
                >
                  <p className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    Extraction Uncertainty &amp; Missing Field Warnings
                  </p>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {ancData.extraction_warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Blood Pressure */}
                <div
                  className="rounded-lg border p-3.5 space-y-2"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">Blood Pressure (mmHg)</span>
                    <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                      OCR: {ancData?.blood_pressure.systolic != null
                        ? `${ancData.blood_pressure.systolic}/${ancData.blood_pressure.diastolic} (${Math.round(ancData.blood_pressure.confidence * 100)}%)`
                        : 'null'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      aria-label="Manual Systolic BP override"
                      type="number"
                      placeholder={ancData?.blood_pressure.systolic != null ? String(ancData.blood_pressure.systolic) : 'Systolic'}
                      value={manualBpSys}
                      onChange={(e) => setManualBpSys(e.target.value)}
                      className="px-2.5 py-1.5 rounded border text-xs font-mono-tabular"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                    />
                    <input
                      aria-label="Manual Diastolic BP override"
                      type="number"
                      placeholder={ancData?.blood_pressure.diastolic != null ? String(ancData.blood_pressure.diastolic) : 'Diastolic'}
                      value={manualBpDia}
                      onChange={(e) => setManualBpDia(e.target.value)}
                      className="px-2.5 py-1.5 rounded border text-xs font-mono-tabular"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(confirmedVitals.blood_pressure)}
                      onChange={(e) =>
                        setConfirmedVitals((prev) => ({ ...prev, blood_pressure: e.target.checked }))
                      }
                    />
                    Clinician confirmed BP reading
                  </label>
                </div>

                {/* Hemoglobin */}
                <div
                  className="rounded-lg border p-3.5 space-y-2"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">Hemoglobin (g/dL)</span>
                    <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                      OCR: {ancData?.hemoglobin.value != null
                        ? `${ancData.hemoglobin.value} (${Math.round(ancData.hemoglobin.confidence * 100)}%)`
                        : 'null'}
                    </span>
                  </div>
                  <input
                    aria-label="Manual Hemoglobin override"
                    type="number"
                    step="0.1"
                    placeholder={ancData?.hemoglobin.value != null ? String(ancData.hemoglobin.value) : 'Enter Hb g/dL'}
                    value={manualHb}
                    onChange={(e) => setManualHb(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border text-xs font-mono-tabular"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                  />
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(confirmedVitals.hemoglobin)}
                      onChange={(e) =>
                        setConfirmedVitals((prev) => ({ ...prev, hemoglobin: e.target.checked }))
                      }
                    />
                    Clinician confirmed Hb reading
                  </label>
                </div>

                {/* Weight */}
                <div
                  className="rounded-lg border p-3.5 space-y-2"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">Weight (kg)</span>
                    <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                      OCR: {ancData?.weight_kg.value != null ? `${ancData.weight_kg.value} kg` : 'null'}
                    </span>
                  </div>
                  <input
                    aria-label="Manual Weight override"
                    type="number"
                    step="0.5"
                    placeholder={ancData?.weight_kg.value != null ? String(ancData.weight_kg.value) : 'Weight kg'}
                    value={manualWeight}
                    onChange={(e) => setManualWeight(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border text-xs font-mono-tabular"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                  />
                </div>

                {/* Blood Sugar & Temperature */}
                <div
                  className="rounded-lg border p-3.5 space-y-2"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">Blood Sugar / Temp (°C)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      aria-label="Blood sugar mg/dL"
                      type="number"
                      placeholder={ancData?.blood_sugar_mg_dl.value != null ? `${ancData.blood_sugar_mg_dl.value} mg/dL` : 'RBS mg/dL'}
                      value={manualBloodSugar}
                      onChange={(e) => setManualBloodSugar(e.target.value)}
                      className="px-2.5 py-1.5 rounded border text-xs font-mono-tabular"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                    />
                    <input
                      aria-label="Temperature Celsius"
                      type="number"
                      step="0.1"
                      placeholder={ancData?.temperature_c.value != null ? `${ancData.temperature_c.value}°C` : 'Temp °C'}
                      value={manualTemp}
                      onChange={(e) => setManualTemp(e.target.value)}
                      className="px-2.5 py-1.5 rounded border text-xs font-mono-tabular"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                    />
                  </div>
                </div>
              </div>

              {ancData && (ancData.medical_history.length > 0 || ancData.recorded_symptoms.length > 0) && (
                <div
                  className="rounded-lg border p-3.5 text-xs space-y-1.5"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                >
                  <p className="font-semibold">Extracted Card Notes &amp; History</p>
                  {ancData.recorded_symptoms.length > 0 && (
                    <p style={{ color: 'var(--text-secondary)' }}>
                      Recorded symptoms: {ancData.recorded_symptoms.join('; ')}
                    </p>
                  )}
                  {ancData.medical_history.length > 0 && (
                    <p style={{ color: 'var(--text-secondary)' }}>
                      History / Remarks: {ancData.medical_history.join('; ')}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <ArrowLeft className="w-4 h-4" />
              {t(language, 'btnBack')}
            </button>
            <button
              type="button"
              onClick={() => setStep(4)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
            >
              {t(language, 'btnNext')}: {t(language, 'step4Title')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 4 — Combined Clinical Review with Source Provenance */}
      {step === 4 && (
        <section
          className="rounded-xl border p-6 space-y-6"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="font-display text-lg font-semibold">
              Step 4 — {t(language, 'step4Title')}
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              Verify provenance of every vital sign and symptom before running the deterministic
              WHO/MoHFW rules engine. AI-inferred items never become confirmed measurements on their
              own.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <div
                className="rounded-xl border overflow-hidden"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div
                  className="px-4 py-2.5 border-b text-xs font-semibold"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                >
                  Normalized Vital Signs &amp; Data Provenance
                </div>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                      <th className="px-4 py-2.5">Measurement</th>
                      <th className="px-4 py-2.5">Value</th>
                      <th className="px-4 py-2.5">Source</th>
                      <th className="px-4 py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {[
                      {
                        label: 'Blood Pressure',
                        val:
                          previewNormalized.systolicBp.value != null &&
                          previewNormalized.diastolicBp.value != null
                            ? `${previewNormalized.systolicBp.value}/${previewNormalized.diastolicBp.value} mmHg`
                            : 'Missing / null',
                        source: previewNormalized.systolicBp.value != null ? previewNormalized.systolicBp.source : 'not_available' as const,
                        confirmed: previewNormalized.systolicBp.clinicianConfirmed,
                      },
                      {
                        label: 'Hemoglobin',
                        val:
                          previewNormalized.hemoglobin.value != null
                            ? `${previewNormalized.hemoglobin.value} g/dL`
                            : 'Missing / null',
                        source: previewNormalized.hemoglobin.value != null ? previewNormalized.hemoglobin.source : 'not_available' as const,
                        confirmed: previewNormalized.hemoglobin.clinicianConfirmed,
                      },
                      {
                        label: 'Gestational Age',
                        val:
                          previewNormalized.gestationalAgeWeeks.value != null
                            ? `${previewNormalized.gestationalAgeWeeks.value} weeks`
                            : 'Missing / null',
                        source: previewNormalized.gestationalAgeWeeks.value != null ? previewNormalized.gestationalAgeWeeks.source : 'not_available' as const,
                        confirmed: previewNormalized.gestationalAgeWeeks.clinicianConfirmed,
                      },
                      {
                        label: 'Weight',
                        val:
                          previewNormalized.weightKg.value != null
                            ? `${previewNormalized.weightKg.value} kg`
                            : 'Not recorded',
                        source: previewNormalized.weightKg.value != null ? previewNormalized.weightKg.source : 'not_available' as const,
                        confirmed: previewNormalized.weightKg.clinicianConfirmed,
                      },
                    ].map((row) => (
                      <tr key={row.label}>
                        <td className="px-4 py-2.5 font-medium">{row.label}</td>
                        <td className="px-4 py-2.5 font-mono-tabular">{row.val}</td>
                        <td className="px-4 py-2.5">
                          <ProvenanceText source={row.source} />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {row.confirmed ? (
                            <span style={{ color: 'var(--status-verified-fg)' }}>Confirmed</span>
                          ) : row.val.startsWith('Missing') ? (
                            <span style={{ color: 'var(--status-review-fg)' }}>Missing</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>Extracted</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div
                className="rounded-xl border p-4 space-y-2"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
              >
                <p className="text-xs font-semibold">Voice Note Transcript</p>
                <p className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>
                  {editableOriginalTranscript
                    ? `"${editableOriginalTranscript}"`
                    : 'No voice recording transcript entered.'}
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div
                className="rounded-xl border p-4 space-y-2"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
              >
                <p className="text-xs font-semibold">Patient Summary</p>
                <p className="text-sm font-semibold font-mono-tabular">
                  {patientCode} {displayName ? `· ${displayName}` : ''}
                </p>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Age {age || '—'} · G{gravidity || '—'}P{parity || '—'} · {facilityName}
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Worker: {assignedWorkerName} · Date: {assessmentDate}
                </p>
              </div>

              <div
                className="rounded-xl border p-4 space-y-2"
                style={{
                  backgroundColor:
                    previewNormalized.missingCoreFields.length > 0
                      ? 'var(--status-review-bg)'
                      : 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <p className="text-xs font-semibold">Missing Information &amp; Conflicts</p>
                {previewNormalized.missingCoreFields.length === 0 &&
                previewNormalized.conflicts.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--status-verified-fg)' }}>
                    All core antenatal fields are present with no cross-source conflicts.
                  </p>
                ) : (
                  <ul className="list-disc pl-4 text-xs space-y-1" style={{ color: 'var(--status-review-fg)' }}>
                    {previewNormalized.missingCoreFields.map((m, i) => (
                      <li key={`m-${i}`}>{m}</li>
                    ))}
                    {previewNormalized.conflicts.map((c, i) => (
                      <li key={`c-${i}`}>{c}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <ArrowLeft className="w-4 h-4" />
              {t(language, 'btnBack')}
            </button>
            <button
              type="button"
              onClick={() => setStep(5)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
            >
              {t(language, 'btnNext')}: {t(language, 'step5Title')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 5 — Run Triage Assessment */}
      {step === 5 && (
        <section
          className="rounded-xl border p-6 space-y-6"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold">
                Step 5 — {t(language, 'step5Title')}
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                Executes deterministic WHO/MoHFW clinical rules followed by an independent Pass 2
                evidence audit against original source text.
              </p>
            </div>
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Pipeline Engine:{' '}
              {useSimulatedMode || !geminiServerConfigured
                ? 'Simulated AI Mode + Live Deterministic Rules'
                : 'Gemini Multimodal API + Live Deterministic Rules'}
            </span>
          </div>

          {/* 6-Stage Processing Sequence */}
          <div className="space-y-2.5">
            {PIPELINE_STAGES.map((stageLabel, idx) => {
              const done = pipelineStageIdx > idx;
              const active = runningPipeline && pipelineStageIdx === idx;
              return (
                <div
                  key={stageLabel}
                  className="rounded-lg border px-4 py-3 flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                    borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-3">
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--status-verified-fg)' }} />
                    ) : active ? (
                      <Loader2 className="w-4 h-4 shrink-0 animate-spin" style={{ color: 'var(--accent-primary)' }} />
                    ) : (
                      <Check className="w-4 h-4 shrink-0 opacity-30" />
                    )}
                    <span className="text-sm font-medium">{stageLabel}</span>
                  </div>
                  <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                    {done ? 'Done' : active ? 'Running' : 'Queued'}
                  </span>
                </div>
              );
            })}
          </div>

          {pipelineError && (
            <div
              role="alert"
              className="rounded-lg border p-3.5 text-xs"
              style={{
                backgroundColor: 'var(--triage-emergency-bg)',
                borderColor: 'var(--triage-emergency-border)',
                color: 'var(--triage-emergency-fg)',
              }}
            >
              {pipelineError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={() => setStep(4)}
              disabled={runningPipeline}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium cursor-pointer disabled:opacity-50"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <ArrowLeft className="w-4 h-4" />
              {t(language, 'btnBack')}
            </button>

            <button
              type="button"
              onClick={runFullTriagePipeline}
              disabled={runningPipeline}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
            >
              {runningPipeline ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              {runningPipeline ? 'Evaluating Clinical Rules & Evidence...' : t(language, 'btnRunTriage')}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
