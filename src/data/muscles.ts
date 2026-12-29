import { EXERCISES } from "@/data/exercises";
import type {
  ExerciseRankSummary,
  MuscleDefinition,
  MuscleId,
  MuscleStatus,
  RankMeta,
  RankTier,
  WorkoutSession,
} from "@/types/gym";

export const RANK_ORDER: RankTier[] = [
  "sin_rango",
  "hierro_1",
  "hierro_2",
  "hierro_3",
  "bronce_1",
  "bronce_2",
  "bronce_3",
  "plata_1",
  "plata_2",
  "plata_3",
  "oro_1",
  "oro_2",
  "oro_3",
  "rubi_1",
  "rubi_2",
  "rubi_3",
  "esmeralda_1",
  "esmeralda_2",
  "esmeralda_3",
  "diamante_1",
  "diamante_2",
  "diamante_3",
  "campeon_1",
];

export const RANK_META: Record<RankTier, RankMeta> = {
  sin_rango: {
    id: "sin_rango",
    family: "sin_rango",
    division: 0,
    label: "Sin rango",
    topPercent: 100,
    color: "#1c1c1e",
    colorTop: "#2c2c2e",
    colorBottom: "#141414",
    stroke: "#3a3a3c",
    textColor: "#8e8e93",
    badgeBg: "rgba(142, 142, 147, 0.12)",
    minScore: 0,
  },
  hierro_1: {
    id: "hierro_1",
    family: "hierro",
    division: 1,
    label: "Hierro I",
    topPercent: 92,
    color: "#64748b",
    colorTop: "#8594a8",
    colorBottom: "#3f4a59",
    stroke: "#8594a8",
    textColor: "#a1a1aa",
    badgeBg: "rgba(100, 116, 139, 0.16)",
    minScore: 10,
  },
  hierro_2: {
    id: "hierro_2",
    family: "hierro",
    division: 2,
    label: "Hierro II",
    topPercent: 86,
    color: "#6b7c93",
    colorTop: "#90a0b5",
    colorBottom: "#465161",
    stroke: "#90a0b5",
    textColor: "#b4c0ce",
    badgeBg: "rgba(107, 124, 147, 0.18)",
    minScore: 18,
  },
  hierro_3: {
    id: "hierro_3",
    family: "hierro",
    division: 3,
    label: "Hierro III",
    topPercent: 80,
    color: "#75879e",
    colorTop: "#9baac0",
    colorBottom: "#4d596b",
    stroke: "#9baac0",
    textColor: "#c2cbd7",
    badgeBg: "rgba(117, 135, 158, 0.2)",
    minScore: 26,
  },
  bronce_1: {
    id: "bronce_1",
    family: "bronce",
    division: 1,
    label: "Bronce I",
    topPercent: 74,
    color: "#b45309",
    colorTop: "#d97706",
    colorBottom: "#78350f",
    stroke: "#d97706",
    textColor: "#d9822b",
    badgeBg: "rgba(180, 83, 9, 0.18)",
    minScore: 34,
  },
  bronce_2: {
    id: "bronce_2",
    family: "bronce",
    division: 2,
    label: "Bronce II",
    topPercent: 68,
    color: "#c25e0e",
    colorTop: "#e3841f",
    colorBottom: "#823b0d",
    stroke: "#e3841f",
    textColor: "#e39140",
    badgeBg: "rgba(194, 94, 14, 0.2)",
    minScore: 42,
  },
  bronce_3: {
    id: "bronce_3",
    family: "bronce",
    division: 3,
    label: "Bronce III",
    topPercent: 64,
    color: "#cf6917",
    colorTop: "#ea9132",
    colorBottom: "#8c410d",
    stroke: "#ea9132",
    textColor: "#eaa155",
    badgeBg: "rgba(207, 105, 23, 0.22)",
    minScore: 50,
  },
  plata_1: {
    id: "plata_1",
    family: "plata",
    division: 1,
    label: "Plata I",
    topPercent: 61,
    color: "#94a3b8",
    colorTop: "#cbd5e1",
    colorBottom: "#475569",
    stroke: "#cbd5e1",
    textColor: "#cbd5e1",
    badgeBg: "rgba(148, 163, 184, 0.18)",
    minScore: 58,
  },
  plata_2: {
    id: "plata_2",
    family: "plata",
    division: 2,
    label: "Plata II",
    topPercent: 55,
    color: "#a3b1c4",
    colorTop: "#d7e0eb",
    colorBottom: "#526075",
    stroke: "#d7e0eb",
    textColor: "#d7e0eb",
    badgeBg: "rgba(163, 177, 196, 0.2)",
    minScore: 66,
  },
  plata_3: {
    id: "plata_3",
    family: "plata",
    division: 3,
    label: "Plata III",
    topPercent: 50,
    color: "#b4c1d1",
    colorTop: "#e2e8f0",
    colorBottom: "#5e6d82",
    stroke: "#e2e8f0",
    textColor: "#e2e8f0",
    badgeBg: "rgba(180, 193, 209, 0.22)",
    minScore: 74,
  },
  oro_1: {
    id: "oro_1",
    family: "oro",
    division: 1,
    label: "Oro I",
    topPercent: 45,
    color: "#f59e0b",
    colorTop: "#fbbf24",
    colorBottom: "#b45309",
    stroke: "#fbbf24",
    textColor: "#fbbf24",
    badgeBg: "rgba(245, 158, 11, 0.18)",
    minScore: 82,
  },
  oro_2: {
    id: "oro_2",
    family: "oro",
    division: 2,
    label: "Oro II",
    topPercent: 40,
    color: "#f7a81c",
    colorTop: "#fcd34d",
    colorBottom: "#bd5c0b",
    stroke: "#fcd34d",
    textColor: "#fcd34d",
    badgeBg: "rgba(245, 158, 11, 0.2)",
    minScore: 91,
  },
  oro_3: {
    id: "oro_3",
    family: "oro",
    division: 3,
    label: "Oro III",
    topPercent: 35,
    color: "#fab42e",
    colorTop: "#fde068",
    colorBottom: "#c4650c",
    stroke: "#fde068",
    textColor: "#fde068",
    badgeBg: "rgba(245, 158, 11, 0.22)",
    minScore: 100,
  },
  rubi_1: {
    id: "rubi_1",
    family: "rubi",
    division: 1,
    label: "Rubí I",
    topPercent: 31,
    color: "#e11d48",
    colorTop: "#fb7185",
    colorBottom: "#9f1239",
    stroke: "#f43f5e",
    textColor: "#fb7185",
    badgeBg: "rgba(225, 29, 72, 0.18)",
    minScore: 110,
  },
  rubi_2: {
    id: "rubi_2",
    family: "rubi",
    division: 2,
    label: "Rubí II",
    topPercent: 27,
    color: "#e82c56",
    colorTop: "#fd8093",
    colorBottom: "#a8143e",
    stroke: "#fb7185",
    textColor: "#fd8093",
    badgeBg: "rgba(225, 29, 72, 0.21)",
    minScore: 120,
  },
  rubi_3: {
    id: "rubi_3",
    family: "rubi",
    division: 3,
    label: "Rubí III",
    topPercent: 23,
    color: "#f43f5e",
    colorTop: "#fda4af",
    colorBottom: "#b31643",
    stroke: "#fda4af",
    textColor: "#fda4af",
    badgeBg: "rgba(225, 29, 72, 0.24)",
    minScore: 132,
  },
  esmeralda_1: {
    id: "esmeralda_1",
    family: "esmeralda",
    division: 1,
    label: "Esmeralda I",
    topPercent: 20,
    color: "#22a866",
    colorTop: "#45d48a",
    colorBottom: "#106e3f",
    stroke: "#48d68c",
    textColor: "#42d488",
    badgeBg: "rgba(34, 168, 102, 0.18)",
    minScore: 144,
  },
  esmeralda_2: {
    id: "esmeralda_2",
    family: "esmeralda",
    division: 2,
    label: "Esmeralda II",
    topPercent: 17,
    color: "#28b871",
    colorTop: "#52e298",
    colorBottom: "#137c47",
    stroke: "#52e298",
    textColor: "#53e097",
    badgeBg: "rgba(40, 184, 113, 0.2)",
    minScore: 158,
  },
  esmeralda_3: {
    id: "esmeralda_3",
    family: "esmeralda",
    division: 3,
    label: "Esmeralda III",
    topPercent: 14,
    color: "#32ca7f",
    colorTop: "#64efa8",
    colorBottom: "#168d51",
    stroke: "#66efa9",
    textColor: "#6beea9",
    badgeBg: "rgba(50, 202, 127, 0.22)",
    minScore: 172,
  },
  diamante_1: {
    id: "diamante_1",
    family: "diamante",
    division: 1,
    label: "Diamante I",
    topPercent: 11,
    color: "#57b7eb",
    colorTop: "#92dcff",
    colorBottom: "#2a7cb0",
    stroke: "#90dbff",
    textColor: "#89d5fc",
    badgeBg: "rgba(87, 183, 235, 0.18)",
    minScore: 188,
  },
  diamante_2: {
    id: "diamante_2",
    family: "diamante",
    division: 2,
    label: "Diamante II",
    topPercent: 9,
    color: "#67c3f4",
    colorTop: "#a6e5ff",
    colorBottom: "#318ac1",
    stroke: "#a6e5ff",
    textColor: "#9ee1ff",
    badgeBg: "rgba(103, 195, 244, 0.2)",
    minScore: 204,
  },
  diamante_3: {
    id: "diamante_3",
    family: "diamante",
    division: 3,
    label: "Diamante III",
    topPercent: 7,
    color: "#7bd0fb",
    colorTop: "#beedff",
    colorBottom: "#3998d1",
    stroke: "#beedff",
    textColor: "#b8ebff",
    badgeBg: "rgba(123, 208, 251, 0.22)",
    minScore: 222,
  },
  campeon_1: {
    id: "campeon_1",
    family: "campeon",
    division: 1,
    label: "Campeón I",
    topPercent: 5,
    color: "#984ee0",
    colorTop: "#c689ff",
    colorBottom: "#5d1f9b",
    stroke: "#c78bff",
    textColor: "#c990ff",
    badgeBg: "rgba(152, 78, 224, 0.22)",
    minScore: 245,
  },
};

export const MUSCLES: Record<MuscleId, MuscleDefinition> = {
  pecho: { id: "pecho", name: "Pecho", shortName: "Pecho", defaultView: "front", views: ["front"], scoreScale: 1.0 },
  hombros: { id: "hombros", name: "Hombros", shortName: "Hombros", defaultView: "front", views: ["front", "back"], scoreScale: 0.72 },
  biceps: { id: "biceps", name: "Bíceps", shortName: "Bíceps", defaultView: "front", views: ["front"], scoreScale: 0.55 },
  antebrazos: { id: "antebrazos", name: "Antebrazos", shortName: "Antebr.", defaultView: "front", views: ["front", "back"], scoreScale: 0.42 },
  abdomen: { id: "abdomen", name: "Abdominales", shortName: "Core", defaultView: "front", views: ["front"], scoreScale: 0.5 },
  cuadriceps: { id: "cuadriceps", name: "Cuádriceps", shortName: "Cuádriceps", defaultView: "front", views: ["front"], scoreScale: 1.25 },
  espalda: { id: "espalda", name: "Espalda", shortName: "Espalda", defaultView: "back", views: ["back"], scoreScale: 1.05 },
  triceps: { id: "triceps", name: "Tríceps", shortName: "Tríceps", defaultView: "back", views: ["back"], scoreScale: 0.62 },
  gluteos: { id: "gluteos", name: "Glúteos", shortName: "Glúteos", defaultView: "back", views: ["back"], scoreScale: 1.15 },
  isquiotibiales: { id: "isquiotibiales", name: "Isquiotibiales", shortName: "Isquios", defaultView: "back", views: ["back"], scoreScale: 0.95 },
  gemelos: { id: "gemelos", name: "Gemelos", shortName: "Gemelos", defaultView: "back", views: ["front", "back"], scoreScale: 0.72 },
};

export const MUSCLE_LIST: MuscleDefinition[] = Object.values(MUSCLES);

export function rankFromScore(score: number): {
  rank: RankTier;
  nextRank: RankTier | null;
  currentThreshold: number;
  nextThreshold: number | null;
  progress: number;
} {
  let rank: RankTier = "sin_rango";
  let nextRank: RankTier | null = "hierro_1";
  let currentThreshold = 0;
  let nextThreshold: number | null = RANK_META.hierro_1.minScore;

  for (let i = RANK_ORDER.length - 1; i >= 0; i--) {
    const tier = RANK_ORDER[i];
    if (score >= RANK_META[tier].minScore) {
      rank = tier;
      currentThreshold = RANK_META[tier].minScore;
      const nextTier = RANK_ORDER[i + 1] ?? null;
      nextRank = nextTier;
      nextThreshold = nextTier ? RANK_META[nextTier].minScore : null;
      break;
    }
  }

  const progress =
    nextThreshold === null
      ? 1
      : Math.max(0, Math.min(1, (score - currentThreshold) / (nextThreshold - currentThreshold)));

  return { rank, nextRank, currentThreshold, nextThreshold, progress };
}

export function computeGlobalRank(statuses: Record<MuscleId, MuscleStatus>): {
  rank: RankTier;
  nextRank: RankTier | null;
  progress: number;
  currentThreshold: number;
  nextThreshold: number | null;
  score: number;
  topPercent: number;
} {
  const scores = MUSCLE_LIST.map((m) => statuses[m.id].score);
  const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  const { rank, nextRank, progress, currentThreshold, nextThreshold } = rankFromScore(avg);
  return {
    rank,
    nextRank,
    progress,
    currentThreshold,
    nextThreshold,
    score: avg,
    topPercent: RANK_META[rank].topPercent,
  };
}

/** How much a secondary muscle counts compared with the exercise's target muscle. */
export const SECONDARY_SHARE = 0.35;

export function computeAllMuscleStatuses(
  workouts: WorkoutSession[],
  bodyWeightKg: number,
): Record<MuscleId, MuscleStatus> {
  const safeBw = Math.max(40, bodyWeightKg || 75);
  const acc: Record<
    MuscleId,
    {
      totalVolumeKg: number;
      weightedVolume: number;
      bestSetWeightKg: number;
      bestSetReps: number;
      bestE1rm: number;
      totalSets: number;
      trainedDays: Map<string, number>;
      lastTrainedAt: string | null;
      lastExerciseName: string | null;
      lastSessionWeightKg: number | null;
    }
  > = {} as never;

  for (const m of MUSCLE_LIST) {
    acc[m.id] = {
      totalVolumeKg: 0,
      weightedVolume: 0,
      bestSetWeightKg: 0,
      bestSetReps: 0,
      bestE1rm: 0,
      totalSets: 0,
      trainedDays: new Map<string, number>(),
      lastTrainedAt: null,
      lastExerciseName: null,
      lastSessionWeightKg: null,
    };
  }

  const sorted = [...workouts].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
  );

  for (const session of sorted) {
    const dayKey = session.completedAt.slice(0, 10);
    for (const ex of session.exercises) {
      const validSets = ex.sets.filter((s) => s.reps > 0);
      if (validSets.length === 0) continue;

      const sessionVol = validSets.reduce((sum, s) => sum + Math.max(s.weightKg, 0) * s.reps, 0);
      const effectiveVol =
        sessionVol > 0 ? sessionVol : validSets.reduce((sum, s) => sum + safeBw * 0.45 * s.reps, 0);
      const topWeight = Math.max(...validSets.map((s) => s.weightKg));

      const apply = (muscleId: MuscleId, weightFactor: number, dayShare = 1) => {
        const bucket = acc[muscleId];
        if (!bucket) return;
        bucket.totalVolumeKg += effectiveVol * weightFactor;
        bucket.weightedVolume += effectiveVol * weightFactor;
        bucket.totalSets += validSets.length * weightFactor;
        bucket.trainedDays.set(dayKey, Math.max(dayShare, bucket.trainedDays.get(dayKey) ?? 0));

        if (!bucket.lastTrainedAt) {
          bucket.lastTrainedAt = session.completedAt;
          bucket.lastExerciseName = ex.exerciseName;
          bucket.lastSessionWeightKg = topWeight > 0 ? topWeight : null;
        }

        for (const s of validSets) {
          const load = s.weightKg > 0 ? s.weightKg : safeBw * 0.45;
          const e1rm = load * (1 + s.reps / 30);
          if (e1rm * weightFactor > bucket.bestE1rm) {
            bucket.bestE1rm = e1rm * weightFactor;
          }
          if (dayShare === 1 && s.weightKg > bucket.bestSetWeightKg) {
            bucket.bestSetWeightKg = s.weightKg;
            bucket.bestSetReps = s.reps;
          }
        }
      };

      // The catalog wins over the copy saved with the session, so old workouts are recalculated too.
      const def = EXERCISES.find((e) => e.id === ex.exerciseId) ?? ex;
      apply(def.primaryMuscle, 1);
      for (const sec of def.secondaryMuscles) {
        // Scaled by both muscles' scoreScale so a secondary never climbs more than the target.
        if (sec !== def.primaryMuscle) {
          apply(sec, SECONDARY_SHARE * Math.min(1.5, MUSCLES[sec].scoreScale / MUSCLES[def.primaryMuscle].scoreScale), SECONDARY_SHARE);
        }
      }
    }
  }

  const result = {} as Record<MuscleId, MuscleStatus>;

  for (const def of MUSCLE_LIST) {
    const b = acc[def.id];
    const scaledBw = safeBw * def.scoreScale;
    const days = [...b.trainedDays.values()].reduce((a, v) => a + v, 0);
    // Strength (weight × reps via E1RM) + diminishing-returns progression for volume & days trained
    const strengthScore = b.bestE1rm > 0 ? (b.bestE1rm / scaledBw) * 38 : 0;
    const consistencyScore = days > 0 ? Math.log1p(days * 0.45) * 12 : 0;
    const volumeScore =
      b.weightedVolume > 0 ? Math.log1p(b.weightedVolume / (scaledBw * 18)) * 10 : 0;
    const score = Math.round(strengthScore + consistencyScore + volumeScore);
    const { rank, nextRank, currentThreshold, nextThreshold, progress } = rankFromScore(score);

    result[def.id] = {
      muscleId: def.id,
      rank,
      nextRank,
      score,
      currentThreshold,
      nextThreshold,
      progress,
      totalVolumeKg: Math.round(b.totalVolumeKg),
      bestSetWeightKg: b.bestSetWeightKg,
      bestSetReps: b.bestSetReps,
      totalSets: Math.round(b.totalSets),
      lastTrainedAt: b.lastTrainedAt,
      lastExerciseName: b.lastExerciseName,
      lastSessionWeightKg: b.lastSessionWeightKg,
    };
  }

  return result;
}

function collectBestByExercise(
  workouts: WorkoutSession[],
  bodyWeightKg: number,
): Map<
  string,
  {
    weight: number;
    reps: number;
    e1rm: number;
    totalSets: number;
    totalVolume: number;
    trainedDays: Set<string>;
  }
> {
  const safeBw = Math.max(40, bodyWeightKg || 75);
  const bestByEx = new Map<
    string,
    {
      weight: number;
      reps: number;
      e1rm: number;
      totalSets: number;
      totalVolume: number;
      trainedDays: Set<string>;
    }
  >();

  for (const session of workouts) {
    const dayKey = session.completedAt.slice(0, 10);
    for (const ex of session.exercises) {
      let entry = bestByEx.get(ex.exerciseId);
      for (const s of ex.sets) {
        if (s.reps <= 0) continue;
        const load = s.weightKg > 0 ? s.weightKg : safeBw * 0.45;
        const e1rm = load * (1 + s.reps / 30);
        const setVol = load * s.reps;
        if (!entry) {
          entry = {
            weight: s.weightKg,
            reps: s.reps,
            e1rm,
            totalSets: 1,
            totalVolume: setVol,
            trainedDays: new Set<string>([dayKey]),
          };
          bestByEx.set(ex.exerciseId, entry);
        } else {
          entry.totalSets += 1;
          entry.totalVolume += setVol;
          entry.trainedDays.add(dayKey);
          if (e1rm > entry.e1rm) {
            entry.weight = s.weightKg;
            entry.reps = s.reps;
            entry.e1rm = e1rm;
          }
        }
      }
    }
  }
  return bestByEx;
}

function buildExerciseRankSummary(
  ex: { id: string; name: string; primaryMuscle: MuscleId },
  best:
    | {
        weight: number;
        reps: number;
        e1rm: number;
        totalSets: number;
        totalVolume: number;
        trainedDays: Set<string>;
      }
    | undefined,
  bodyWeightKg: number,
): ExerciseRankSummary {
  const safeBw = Math.max(40, bodyWeightKg || 75);
  const scaledBw = safeBw * MUSCLES[ex.primaryMuscle].scoreScale;
  let score = 0;
  if (best) {
    const days = best.trainedDays.size;
    // Same method as muscle rank, tuned slightly easier to rank up per exercise
    const strengthScore = (best.e1rm / scaledBw) * 56;
    const consistencyScore = Math.log1p(days * 0.65) * 16;
    const volumeScore = Math.log1p(best.totalVolume / (scaledBw * 12)) * 11;
    score = Math.round(strengthScore + consistencyScore + volumeScore);
  }
  const { rank, nextRank, progress, currentThreshold, nextThreshold } = rankFromScore(score);
  return {
    exerciseId: ex.id,
    exerciseName: ex.name,
    rank,
    nextRank,
    progress,
    currentThreshold,
    nextThreshold,
    bestWeightKg: best?.weight ?? 0,
    bestReps: best?.reps ?? 0,
    totalSets: best?.totalSets ?? 0,
    score,
  };
}

/** Computes individual exercise rank cards shown inside muscle Bottom Sheet */
export function computeExerciseRanksForMuscle(
  muscleId: MuscleId,
  workouts: WorkoutSession[],
  bodyWeightKg: number,
): ExerciseRankSummary[] {
  const bestByEx = collectBestByExercise(workouts, bodyWeightKg);
  const catalogForMuscle = EXERCISES.filter((e) => e.primaryMuscle === muscleId);
  const summaries = catalogForMuscle.map((ex) =>
    buildExerciseRankSummary(ex, bestByEx.get(ex.id), bodyWeightKg),
  );
  summaries.sort((a, b) => b.score - a.score);
  return summaries;
}

/** Computes the user's rank summary for a single exercise */
export function computeSingleExerciseRank(
  exerciseId: string,
  workouts: WorkoutSession[],
  bodyWeightKg: number,
): ExerciseRankSummary {
  const ex = EXERCISES.find((e) => e.id === exerciseId);
  if (!ex) {
    return {
      exerciseId,
      exerciseName: exerciseId,
      rank: "sin_rango",
      nextRank: "hierro_1",
      progress: 0,
      currentThreshold: 0,
      nextThreshold: RANK_META.hierro_1.minScore,
      bestWeightKg: 0,
      bestReps: 0,
      totalSets: 0,
      score: 0,
    };
  }
  const bestByEx = collectBestByExercise(workouts, bodyWeightKg);
  return buildExerciseRankSummary(ex, bestByEx.get(ex.id), bodyWeightKg);
}

/** Computes rank summaries for all 157 exercises in a single O(N) pass */
export function computeAllExerciseRanksMap(
  workouts: WorkoutSession[],
  bodyWeightKg: number,
): Record<string, ExerciseRankSummary> {
  const bestByEx = collectBestByExercise(workouts, bodyWeightKg);
  const map: Record<string, ExerciseRankSummary> = {};
  for (const ex of EXERCISES) {
    map[ex.id] = buildExerciseRankSummary(ex, bestByEx.get(ex.id), bodyWeightKg);
  }
  return map;
}
