import type { GymStoreState } from "@/types/gym";

const daysAgo = (days: number, hour = 18): string => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
};

export function createSeedState(): GymStoreState {
  return {
    version: 1,
    profile: {
      name: "Álvaro",
      bodyWeightKg: 76,
      weeklyGoalDays: 4,
      defaultRestSeconds: 90,
      createdAt: daysAgo(28, 9),
    },
    routines: [
      {
        id: "routine-push",
        name: "Empuje A",
        description: "Pecho, deltoides anterior y tríceps.",
        createdAt: daysAgo(24),
        updatedAt: daysAgo(2),
        lastPerformedAt: daysAgo(1),
        source: "manual",
        coverImage: "/routines/push.jpg",
        exercises: [
          {
            exerciseId: "press-banca-barra",
            targetSets: 4,
            targetReps: "6-8",
            defaultWeightKg: 82.5,
          },
          {
            exerciseId: "press-inclinado-mancuernas",
            targetSets: 3,
            targetReps: "8-10",
            defaultWeightKg: 30,
          },
          {
            exerciseId: "elevaciones-laterales",
            targetSets: 4,
            targetReps: "12-15",
            defaultWeightKg: 12,
          },
          {
            exerciseId: "extension-polea-cuerda",
            targetSets: 3,
            targetReps: "10-12",
            defaultWeightKg: 27.5,
          },
        ],
      },
      {
        id: "routine-pull",
        name: "Tirón A",
        description: "Espalda densa, deltoides posterior y bíceps.",
        createdAt: daysAgo(24),
        updatedAt: daysAgo(4),
        lastPerformedAt: daysAgo(4),
        source: "manual",
        coverImage: "/routines/pull.jpg",
        exercises: [
          {
            exerciseId: "dominadas",
            targetSets: 3,
            targetReps: "8-10",
            defaultWeightKg: 0,
          },
          {
            exerciseId: "remo-barra",
            targetSets: 4,
            targetReps: "6-8",
            defaultWeightKg: 75,
          },
          {
            exerciseId: "face-pull",
            targetSets: 3,
            targetReps: "12-15",
            defaultWeightKg: 22.5,
          },
          {
            exerciseId: "curl-barra-z",
            targetSets: 3,
            targetReps: "10-12",
            defaultWeightKg: 32.5,
          },
        ],
      },
      {
        id: "routine-legs",
        name: "Pierna A",
        description: "Fuerza en cuádriceps, cadena posterior y gemelos.",
        createdAt: daysAgo(24),
        updatedAt: daysAgo(6),
        lastPerformedAt: daysAgo(6),
        source: "manual",
        coverImage: "/routines/legs.jpg",
        exercises: [
          {
            exerciseId: "sentadilla-barra",
            targetSets: 4,
            targetReps: "6-8",
            defaultWeightKg: 105,
          },
          {
            exerciseId: "peso-muerto-rumano",
            targetSets: 3,
            targetReps: "8-10",
            defaultWeightKg: 90,
          },
          {
            exerciseId: "extension-cuadriceps",
            targetSets: 3,
            targetReps: "12-15",
            defaultWeightKg: 55,
          },
          {
            exerciseId: "gemelo-de-pie",
            targetSets: 4,
            targetReps: "12-15",
            defaultWeightKg: 70,
          },
        ],
      },
    ],
    workouts: [
      {
        id: "session-1",
        routineId: "routine-push",
        routineName: "Empuje A",
        startedAt: daysAgo(1, 18),
        completedAt: daysAgo(1, 19),
        durationMinutes: 54,
        totalVolumeKg: 5620,
        totalSets: 14,
        exercises: [
          {
            exerciseId: "press-banca-barra",
            exerciseName: "Press de banca con barra",
            primaryMuscle: "pecho",
            secondaryMuscles: ["triceps", "hombros"],
            sets: [
              { weightKg: 80, reps: 8 },
              { weightKg: 82.5, reps: 7 },
              { weightKg: 82.5, reps: 7 },
              { weightKg: 80, reps: 8 },
            ],
            volumeKg: 2435,
          },
          {
            exerciseId: "press-inclinado-mancuernas",
            exerciseName: "Press inclinado con mancuernas",
            primaryMuscle: "pecho",
            secondaryMuscles: ["hombros", "triceps"],
            sets: [
              { weightKg: 30, reps: 10 },
              { weightKg: 30, reps: 9 },
              { weightKg: 28, reps: 10 },
            ],
            volumeKg: 850,
          },
          {
            exerciseId: "elevaciones-laterales",
            exerciseName: "Elevaciones laterales",
            primaryMuscle: "hombros",
            secondaryMuscles: ["antebrazos"],
            sets: [
              { weightKg: 12, reps: 15 },
              { weightKg: 12, reps: 14 },
              { weightKg: 12, reps: 14 },
              { weightKg: 12, reps: 12 },
            ],
            volumeKg: 660,
          },
          {
            exerciseId: "extension-polea-cuerda",
            exerciseName: "Extensión de tríceps en polea",
            primaryMuscle: "triceps",
            secondaryMuscles: [],
            sets: [
              { weightKg: 27.5, reps: 12 },
              { weightKg: 27.5, reps: 12 },
              { weightKg: 25, reps: 14 },
            ],
            volumeKg: 1010,
          },
        ],
      },
      {
        id: "session-2",
        routineId: "routine-pull",
        routineName: "Tirón A",
        startedAt: daysAgo(4, 19),
        completedAt: daysAgo(4, 20),
        durationMinutes: 51,
        totalVolumeKg: 4980,
        totalSets: 13,
        exercises: [
          {
            exerciseId: "dominadas",
            exerciseName: "Dominadas pronas",
            primaryMuscle: "espalda",
            secondaryMuscles: ["biceps", "antebrazos"],
            sets: [
              { weightKg: 0, reps: 10 },
              { weightKg: 0, reps: 9 },
              { weightKg: 0, reps: 8 },
            ],
            volumeKg: 0,
          },
          {
            exerciseId: "remo-barra",
            exerciseName: "Remo con barra",
            primaryMuscle: "espalda",
            secondaryMuscles: ["biceps", "antebrazos", "hombros"],
            sets: [
              { weightKg: 75, reps: 8 },
              { weightKg: 75, reps: 8 },
              { weightKg: 75, reps: 7 },
              { weightKg: 70, reps: 9 },
            ],
            volumeKg: 2355,
          },
          {
            exerciseId: "face-pull",
            exerciseName: "Face pull en polea",
            primaryMuscle: "hombros",
            secondaryMuscles: ["espalda"],
            sets: [
              { weightKg: 22.5, reps: 15 },
              { weightKg: 22.5, reps: 15 },
              { weightKg: 22.5, reps: 14 },
            ],
            volumeKg: 990,
          },
          {
            exerciseId: "curl-barra-z",
            exerciseName: "Curl con barra Z",
            primaryMuscle: "biceps",
            secondaryMuscles: ["antebrazos"],
            sets: [
              { weightKg: 32.5, reps: 12 },
              { weightKg: 32.5, reps: 11 },
              { weightKg: 30, reps: 12 },
            ],
            volumeKg: 1107.5,
          },
        ],
      },
      {
        id: "session-3",
        routineId: "routine-legs",
        routineName: "Pierna A",
        startedAt: daysAgo(6, 17),
        completedAt: daysAgo(6, 18),
        durationMinutes: 61,
        totalVolumeKg: 9840,
        totalSets: 14,
        exercises: [
          {
            exerciseId: "sentadilla-barra",
            exerciseName: "Sentadilla con barra",
            primaryMuscle: "cuadriceps",
            secondaryMuscles: ["gluteos", "isquiotibiales", "abdomen"],
            sets: [
              { weightKg: 100, reps: 8 },
              { weightKg: 105, reps: 7 },
              { weightKg: 105, reps: 6 },
              { weightKg: 100, reps: 7 },
            ],
            volumeKg: 2865,
          },
          {
            exerciseId: "peso-muerto-rumano",
            exerciseName: "Peso muerto rumano",
            primaryMuscle: "isquiotibiales",
            secondaryMuscles: ["gluteos", "espalda", "antebrazos"],
            sets: [
              { weightKg: 90, reps: 10 },
              { weightKg: 90, reps: 9 },
              { weightKg: 85, reps: 10 },
            ],
            volumeKg: 2560,
          },
          {
            exerciseId: "extension-cuadriceps",
            exerciseName: "Extensión de cuádriceps",
            primaryMuscle: "cuadriceps",
            secondaryMuscles: [],
            sets: [
              { weightKg: 55, reps: 14 },
              { weightKg: 55, reps: 13 },
              { weightKg: 55, reps: 12 },
            ],
            volumeKg: 2145,
          },
          {
            exerciseId: "gemelo-de-pie",
            exerciseName: "Elevación de gemelos de pie",
            primaryMuscle: "gemelos",
            secondaryMuscles: [],
            sets: [
              { weightKg: 70, reps: 15 },
              { weightKg: 70, reps: 14 },
              { weightKg: 70, reps: 14 },
              { weightKg: 70, reps: 12 },
            ],
            volumeKg: 3850,
          },
        ],
      },
    ],
    activeWorkout: null,
    chatMessages: [
      {
        id: "welcome-1",
        role: "assistant",
        content:
          "Hola, Álvaro. Tengo en cuenta tus rutinas y tus últimas sesiones. ¿Preparamos el entreno de hoy o revisamos qué músculos conviene priorizar?",
        timestamp: new Date().toISOString(),
      },
    ],
    progressEntries: [],
    customApiKey: "",
  };
}
