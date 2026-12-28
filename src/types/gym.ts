export type TabId = "ranges" | "workout" | "coach" | "profile";

export type BodyView = "front" | "back";

export type MuscleId =
  | "pecho"
  | "espalda"
  | "hombros"
  | "biceps"
  | "triceps"
  | "antebrazos"
  | "abdomen"
  | "cuadriceps"
  | "isquiotibiales"
  | "gluteos"
  | "gemelos";

export type RankFamily =
  | "sin_rango"
  | "hierro"
  | "bronce"
  | "plata"
  | "oro"
  | "rubi"
  | "esmeralda"
  | "diamante"
  | "campeon";

export type RankTier =
  | "sin_rango"
  | "hierro_1"
  | "hierro_2"
  | "hierro_3"
  | "bronce_1"
  | "bronce_2"
  | "bronce_3"
  | "plata_1"
  | "plata_2"
  | "plata_3"
  | "oro_1"
  | "oro_2"
  | "oro_3"
  | "rubi_1"
  | "rubi_2"
  | "rubi_3"
  | "esmeralda_1"
  | "esmeralda_2"
  | "esmeralda_3"
  | "diamante_1"
  | "diamante_2"
  | "diamante_3"
  | "campeon_1";

export interface RankMeta {
  id: RankTier;
  family: RankFamily;
  division: 0 | 1 | 2 | 3;
  label: string;
  topPercent: number;
  color: string;
  colorTop: string;
  colorBottom: string;
  stroke: string;
  textColor: string;
  badgeBg: string;
  minScore: number;
}

export interface MuscleDefinition {
  id: MuscleId;
  name: string;
  shortName: string;
  defaultView: BodyView;
  views: BodyView[];
  scoreScale: number;
}

export interface MuscleStatus {
  muscleId: MuscleId;
  rank: RankTier;
  nextRank: RankTier | null;
  score: number;
  currentThreshold: number;
  nextThreshold: number | null;
  progress: number;
  totalVolumeKg: number;
  bestSetWeightKg: number;
  bestSetReps: number;
  totalSets: number;
  lastTrainedAt: string | null;
  lastExerciseName: string | null;
  lastSessionWeightKg: number | null;
}

export interface ExerciseRankSummary {
  exerciseId: string;
  exerciseName: string;
  rank: RankTier;
  nextRank: RankTier | null;
  progress: number;
  currentThreshold: number;
  nextThreshold: number | null;
  bestWeightKg: number;
  bestReps: number;
  totalSets: number;
  score: number;
}

export interface Exercise {
  id: string;
  name: string;
  primaryMuscle: MuscleId;
  secondaryMuscles: MuscleId[];
  equipment: "Barra" | "Mancuernas" | "Máquina" | "Polea" | "Peso corporal";
  notes?: string;
}

export interface RoutineExercise {
  exerciseId: string;
  targetSets: number;
  targetReps: string;
  defaultWeightKg: number;
}

export interface Routine {
  id: string;
  name: string;
  description?: string;
  exercises: RoutineExercise[];
  createdAt: string;
  updatedAt: string;
  lastPerformedAt?: string;
  source?: "manual" | "ai";
  coverImage?: string;
}

export interface WorkoutSet {
  id: string;
  weightKg: number;
  reps: number;
  completed: boolean;
  completedAt?: string;
}

export interface ActiveWorkoutExercise {
  exerciseId: string;
  exerciseName: string;
  primaryMuscle: MuscleId;
  secondaryMuscles: MuscleId[];
  sets: WorkoutSet[];
}

export interface ActiveWorkout {
  routineId: string;
  routineName: string;
  startedAt: string;
  exercises: ActiveWorkoutExercise[];
  currentExerciseIndex: number;
  restEndsAt?: number | null;
  restTotalSeconds?: number;
  isEphemeral?: boolean;
}

export interface RankUpgrade {
  muscleId: MuscleId;
  fromRank: RankTier;
  toRank: RankTier;
  newScore: number;
  newProgress: number;
  nextRank: RankTier | null;
}

export interface WorkoutFinishSummary {
  session: WorkoutSession;
  rankUpgrades: RankUpgrade[];
  trainedMuscles: Array<{
    muscleId: MuscleId;
    rank: RankTier;
    oldProgress: number;
    newProgress: number;
    upgraded: boolean;
  }>;
}

export interface CompletedWorkoutExercise {
  exerciseId: string;
  exerciseName: string;
  primaryMuscle: MuscleId;
  secondaryMuscles: MuscleId[];
  sets: Array<{ weightKg: number; reps: number }>;
  volumeKg: number;
}

export interface WorkoutSession {
  id: string;
  routineId?: string;
  routineName: string;
  startedAt: string;
  completedAt: string;
  durationMinutes: number;
  totalVolumeKg: number;
  totalSets: number;
  exercises: CompletedWorkoutExercise[];
}

export interface UserProfile {
  name: string;
  bodyWeightKg: number;
  weeklyGoalDays: number;
  defaultRestSeconds?: number;
  createdAt: string;
}

export interface ProposedRoutineExercise {
  name: string;
  exerciseId?: string;
  primaryMuscle: MuscleId;
  sets: number;
  reps: string;
  weightKg?: number;
}

export interface ProposedRoutine {
  name: string;
  description?: string;
  exercises: ProposedRoutineExercise[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  modelUsed?: "gemini-helium" | "gemini-3.5-flash-lite";
  usedFallback?: boolean;
  proposedRoutine?: ProposedRoutine;
  routineSaved?: boolean;
  error?: boolean;
}

export interface ProgressEntry {
  id: string;
  date: string;
  weightKg: number;
  photoDataUrl?: string;
  note?: string;
}

export interface GymStoreState {
  version: number;
  profile: UserProfile;
  routines: Routine[];
  workouts: WorkoutSession[];
  activeWorkout: ActiveWorkout | null;
  chatMessages: ChatMessage[];
  progressEntries: ProgressEntry[];
  customApiKey: string;
}
