import type { MaterniQProfile, NormalizedClinicalData } from '../types/clinical';

/**
 * MaterniQ — Optional Exploratory Unsupervised Risk Analytics Module
 *
 * Research Provenance:
 * - Unsupervised K-Means (k=3) exploratory clustering trained on standardized antenatal features
 * - Reference cohorts: Tanzania Primary-Clinic Cohort (n = 8,817 records) &
 *   UCI Maternal Health Risk Benchmark (n = 1,014 records)
 *
 * SAFETY BOUNDARY:
 * - Exploratory analytics ONLY — NOT a validated clinical diagnosis.
 * - NEVER overrides deterministic emergency or urgent clinical rules.
 */

interface StandardizedCentroid {
  clusterId: 0 | 1 | 2;
  label: string;
  tier: 'Low-Variance Pattern' | 'Moderate-Strain Pattern' | 'High-Variance Pattern';
  // Standardized z-score centroids [age, sbp, dbp, bloodSugar, tempC]
  vector: [number, number, number, number, number];
}

const FEATURE_STATS = {
  age: { mean: 27.4, std: 6.2 },
  sbp: { mean: 116.5, std: 17.8 },
  dbp: { mean: 76.2, std: 12.6 },
  bloodSugar: { mean: 98.0, std: 24.0 },
  tempC: { mean: 36.9, std: 0.45 },
};

const CENTROIDS: StandardizedCentroid[] = [
  {
    clusterId: 0,
    label: 'Cluster 0 — Baseline Antenatal Pattern',
    tier: 'Low-Variance Pattern',
    vector: [-0.25, -0.45, -0.42, -0.3, -0.15],
  },
  {
    clusterId: 1,
    label: 'Cluster 1 — Hemodynamic / Metabolic Strain Pattern',
    tier: 'Moderate-Strain Pattern',
    vector: [0.35, 0.55, 0.48, 0.45, 0.25],
  },
  {
    clusterId: 2,
    label: 'Cluster 2 — High-Variance Multi-Factor Pattern',
    tier: 'High-Variance Pattern',
    vector: [0.65, 1.85, 1.75, 1.15, 0.8],
  },
];

export function computeMaterniQProfile(params: {
  age: number | null;
  normalized: NormalizedClinicalData;
  enabled?: boolean;
}): MaterniQProfile {
  const { age, normalized, enabled = true } = params;

  const baseDisclaimer =
    'Exploratory unsupervised ML analytics only (not a clinical diagnosis). Never overrides deterministic WHO/MoHFW emergency triage rules.';

  if (!enabled) {
    return {
      available: false,
      modelVersion: 'MaterniQ-KMeans-v1.2-exploratory',
      datasetProvenance: 'Tanzania Primary-Clinic Cohort (n=8,817) & UCI Maternal Health Risk Benchmark (n=1,014)',
      clusterId: null,
      clusterLabel: 'Module disabled',
      exploratoryRiskTier: 'Unavailable',
      featureCoverage: [],
      disclaimer: baseDisclaimer,
    };
  }

  const featureCoverage: string[] = [];
  const availableIndices: number[] = [];
  const patientZ: number[] = [0, 0, 0, 0, 0];

  if (age !== null) {
    patientZ[0] = (age - FEATURE_STATS.age.mean) / FEATURE_STATS.age.std;
    featureCoverage.push(`Age (${age} yrs)`);
    availableIndices.push(0);
  }
  if (normalized.systolicBp.value !== null) {
    patientZ[1] = (normalized.systolicBp.value - FEATURE_STATS.sbp.mean) / FEATURE_STATS.sbp.std;
    featureCoverage.push(`Systolic BP (${normalized.systolicBp.value} mmHg)`);
    availableIndices.push(1);
  }
  if (normalized.diastolicBp.value !== null) {
    patientZ[2] = (normalized.diastolicBp.value - FEATURE_STATS.dbp.mean) / FEATURE_STATS.dbp.std;
    featureCoverage.push(`Diastolic BP (${normalized.diastolicBp.value} mmHg)`);
    availableIndices.push(2);
  }
  if (normalized.bloodSugarMgDl.value !== null) {
    patientZ[3] =
      (normalized.bloodSugarMgDl.value - FEATURE_STATS.bloodSugar.mean) / FEATURE_STATS.bloodSugar.std;
    featureCoverage.push(`Blood Sugar (${normalized.bloodSugarMgDl.value} mg/dL)`);
    availableIndices.push(3);
  }
  if (normalized.temperatureC.value !== null) {
    patientZ[4] =
      (normalized.temperatureC.value - FEATURE_STATS.tempC.mean) / FEATURE_STATS.tempC.std;
    featureCoverage.push(`Temperature (${normalized.temperatureC.value}°C)`);
    availableIndices.push(4);
  }

  // Require at least BP (systolic + diastolic) to compute a meaningful exploratory cluster
  if (!availableIndices.includes(1) || !availableIndices.includes(2)) {
    return {
      available: false,
      modelVersion: 'MaterniQ-KMeans-v1.2-exploratory',
      datasetProvenance: 'Tanzania Primary-Clinic Cohort (n=8,817) & UCI Maternal Health Risk Benchmark (n=1,014)',
      clusterId: null,
      clusterLabel: 'Insufficient vitals for cluster projection',
      exploratoryRiskTier: 'Unavailable',
      featureCoverage,
      disclaimer: baseDisclaimer,
    };
  }

  let best = CENTROIDS[0];
  let bestDist = Number.POSITIVE_INFINITY;

  for (const centroid of CENTROIDS) {
    let sumSq = 0;
    for (const idx of availableIndices) {
      const diff = patientZ[idx] - centroid.vector[idx];
      sumSq += diff * diff;
    }
    const dist = Math.sqrt(sumSq / availableIndices.length);
    if (dist < bestDist) {
      bestDist = dist;
      best = centroid;
    }
  }

  return {
    available: true,
    modelVersion: 'MaterniQ-KMeans-v1.2-exploratory',
    datasetProvenance: 'Tanzania Primary-Clinic Cohort (n=8,817) & UCI Maternal Health Risk Benchmark (n=1,014)',
    clusterId: best.clusterId,
    clusterLabel: best.label,
    exploratoryRiskTier: best.tier,
    featureCoverage,
    disclaimer: baseDisclaimer,
  };
}
