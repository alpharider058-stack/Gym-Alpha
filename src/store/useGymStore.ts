import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EXERCISE_MAP, findExerciseByNameOrId } from "@/data/exercises";
import { RANK_ORDER, computeAllMuscleStatuses } from "@/data/muscles";
import { createSeedState } from "@/data/seed";
import type {
  ActiveWorkout,
  ActiveWorkoutExercise,
  ChatMessage,
  CompletedWorkoutExercise,
  GymStoreState,
  MuscleId,
  ProgressEntry,
  ProposedRoutine,
  RankUpgrade,
  Routine,
  RoutineExercise,
  UserProfile,
  WorkoutFinishSummary,
  WorkoutSession,
} from "@/types/gym";
import {
  claimPairingCode,
  createPairingCode,
  loadSyncMeta,
  mergeGymStates,
  pullRemoteState,
  pushRemoteState,
  saveSyncMeta,
  type SyncMeta,
} from "@/services/syncService";
import { createId, triggerHaptic } from "@/utils/format";

const STORAGE_KEY = "forma.gym.state.v1";

export function pickRoutineCover(exercises: RoutineExercise[]): string {
  const counts: Record<MuscleId, number> = {
    pecho: 0,
    espalda: 0,
    hombros: 0,
    biceps: 0,
    triceps: 0,
    antebrazos: 0,
    abdomen: 0,
    cuadriceps: 0,
    isquiotibiales: 0,
    gluteos: 0,
    gemelos: 0,
  };
  for (const re of exercises) {
    const ex = EXERCISE_MAP[re.exerciseId];
    if (ex) counts[ex.primaryMuscle] += 1;
  }
  const legs = counts.cuadriceps + counts.isquiotibiales + counts.gluteos + counts.gemelos;
  const pull = counts.espalda + counts.biceps + counts.antebrazos;
  const push = counts.pecho;
  const upperArms = counts.hombros + counts.triceps + counts.biceps;
  const core = counts.abdomen;

  if (legs >= push && legs >= pull && legs > 0) return "/routines/legs.jpg";
  if (pull > push && pull >= upperArms && pull > 0) return "/routines/pull.jpg";
  if (push >= pull && push > 0) return "/routines/push.jpg";
  if (core >= upperArms && core > 0) return "/routines/core.jpg";
  if (upperArms > 0) return "/routines/upper.jpg";
  return "/routines/push.jpg";
}

function hydrateRoutineCovers(routines: Routine[]): Routine[] {
  return routines.map((r) => ({
    ...r,
    coverImage: r.coverImage || pickRoutineCover(r.exercises),
  }));
}

function loadInitialState(): GymStoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      return { ...seed, routines: hydrateRoutineCovers(seed.routines) };
    }
    const parsed = JSON.parse(raw) as Partial<GymStoreState>;
    if (!parsed || typeof parsed !== "object" || !parsed.profile) {
      const seed = createSeedState();
      return { ...seed, routines: hydrateRoutineCovers(seed.routines) };
    }
    const seed = createSeedState();
    const routines = Array.isArray(parsed.routines) ? parsed.routines : seed.routines;
    return {
      version: 1,
      profile: { ...seed.profile, ...parsed.profile },
      routines: hydrateRoutineCovers(routines),
      workouts: Array.isArray(parsed.workouts) ? parsed.workouts : seed.workouts,
      activeWorkout: parsed.activeWorkout ?? null,
      chatMessages:
        Array.isArray(parsed.chatMessages) && parsed.chatMessages.length > 0
          ? parsed.chatMessages
          : seed.chatMessages,
      progressEntries: Array.isArray(parsed.progressEntries) ? parsed.progressEntries : [],
      customApiKey: typeof parsed.customApiKey === "string" ? parsed.customApiKey : "",
    };
  } catch {
    const seed = createSeedState();
    return { ...seed, routines: hydrateRoutineCovers(seed.routines) };
  }
}

export function useGymStore() {
  const [state, setState] = useState<GymStoreState>(loadInitialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  const [syncMeta, setSyncMeta] = useState<SyncMeta | null>(() => loadSyncMeta());
  const syncMetaRef = useRef<SyncMeta | null>(syncMeta);
  syncMetaRef.current = syncMeta;

  const [syncStatus, setSyncStatus] = useState<"unpaired" | "idle" | "syncing" | "error">(
    () => (loadSyncMeta() ? "idle" : "unpaired"),
  );
  const pushTimerRef = useRef<number | null>(null);
  const syncInFlightRef = useRef(false);

  const persistMeta = useCallback((next: SyncMeta | null) => {
    syncMetaRef.current = next;
    saveSyncMeta(next);
    setSyncMeta(next);
    if (!next) setSyncStatus("unpaired");
  }, []);

  const schedulePush = useCallback(
    (delayMs = 350) => {
      const currentMeta = syncMetaRef.current;
      if (!currentMeta) return;
      const marked: SyncMeta = { ...currentMeta, pendingPush: true };
      persistMeta(marked);

      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
      }
      pushTimerRef.current = window.setTimeout(async () => {
        pushTimerRef.current = null;
        const metaNow = syncMetaRef.current;
        if (!metaNow || !metaNow.syncToken || syncInFlightRef.current) return;
        syncInFlightRef.current = true;
        setSyncStatus("syncing");
        try {
          const res = await pushRemoteState(stateRef.current, metaNow);
          if (res.ok) {
            persistMeta({
              ...syncMetaRef.current!,
              lastVersion: res.version,
              lastSyncedAt: res.updatedAt,
              pendingPush: false,
            });
            setSyncStatus("idle");
          } else {
            setSyncStatus("error");
          }
        } catch {
          setSyncStatus("error");
        } finally {
          syncInFlightRef.current = false;
        }
      }, delayMs);
    },
    [persistMeta],
  );

  const markLocalChange = useCallback(
    (patch: {
      profile?: boolean;
      activeWorkout?: boolean;
      deleteRoutineId?: string;
      deleteWorkoutId?: string;
      deleteProgressId?: string;
    }) => {
      const metaNow = syncMetaRef.current;
      if (!metaNow) return;
      const now = Date.now();
      persistMeta({
        ...metaNow,
        profileUpdatedAt: patch.profile ? now : metaNow.profileUpdatedAt,
        activeWorkoutUpdatedAt: patch.activeWorkout ? now : metaNow.activeWorkoutUpdatedAt,
        deletedRoutineIds: patch.deleteRoutineId
          ? [...metaNow.deletedRoutineIds, patch.deleteRoutineId].slice(-100)
          : metaNow.deletedRoutineIds,
        deletedWorkoutIds: patch.deleteWorkoutId
          ? [...metaNow.deletedWorkoutIds, patch.deleteWorkoutId].slice(-100)
          : metaNow.deletedWorkoutIds,
        deletedProgressIds: patch.deleteProgressId
          ? [...metaNow.deletedProgressIds, patch.deleteProgressId].slice(-100)
          : metaNow.deletedProgressIds,
      });
      schedulePush();
    },
    [persistMeta, schedulePush],
  );

  const syncNow = useCallback(async (): Promise<boolean> => {
    const metaNow = syncMetaRef.current;
    if (!metaNow || !metaNow.syncToken || syncInFlightRef.current) return false;
    syncInFlightRef.current = true;
    setSyncStatus("syncing");
    try {
      const pulled = await pullRemoteState(metaNow.syncToken);
      if (!pulled.ok) {
        setSyncStatus("error");
        return false;
      }

      const { merged, nextMeta } = mergeGymStates(
        stateRef.current,
        metaNow,
        pulled.state,
      );

      // Only push back if we have pending local changes or remote had nothing yet
      const needsPush =
        metaNow.pendingPush ||
        pulled.version === 0 ||
        !pulled.state ||
        Object.keys(pulled.state).length === 0;

      stateRef.current = merged;
      setState(merged);

      if (needsPush) {
        const pushed = await pushRemoteState(merged, nextMeta);
        if (pushed.ok) {
          persistMeta({
            ...nextMeta,
            lastVersion: pushed.version,
            lastSyncedAt: pushed.updatedAt,
            pendingPush: false,
          });
          setSyncStatus("idle");
          return true;
        }
      }

      persistMeta({
        ...nextMeta,
        lastVersion: pulled.version,
        lastSyncedAt: pulled.updatedAt || new Date().toISOString(),
        pendingPush: false,
      });
      setSyncStatus("idle");
      return true;
    } catch {
      setSyncStatus("error");
      return false;
    } finally {
      syncInFlightRef.current = false;
    }
  }, [persistMeta]);

  // Automatic background sync when paired (faster during active workout)
  const isPaired = Boolean(syncMeta?.syncToken);
  const hasActiveWorkout = Boolean(state.activeWorkout);
  useEffect(() => {
    if (!isPaired) return;
    void syncNow();
    const intervalMs = hasActiveWorkout ? 4000 : 25000;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void syncNow();
      }
    }, intervalMs);
    const onVisibleOrOnline = () => {
      if (document.visibilityState === "visible") {
        void syncNow();
      }
    };
    document.addEventListener("visibilitychange", onVisibleOrOnline);
    window.addEventListener("online", onVisibleOrOnline);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibleOrOnline);
      window.removeEventListener("online", onVisibleOrOnline);
    };
  }, [isPaired, hasActiveWorkout, syncNow]);

  const generatePairCode = useCallback(async () => {
    const res = await createPairingCode(stateRef.current, syncMetaRef.current);
    persistMeta(res.meta);
    setSyncStatus("idle");
    return { code: res.code, expiresAt: res.expiresAt };
  }, [persistMeta]);

  const connectWithCode = useCallback(
    async (code: string): Promise<{ ok: true } | { ok: false; error: string }> => {
      setSyncStatus("syncing");
      try {
        const res = await claimPairingCode(code);
        if (!res.ok) {
          setSyncStatus(syncMetaRef.current ? "error" : "unpaired");
          return { ok: false, error: res.error };
        }
        const { merged, nextMeta } = mergeGymStates(
          stateRef.current,
          res.meta,
          res.remoteState,
        );
        stateRef.current = merged;
        setState(merged);
        persistMeta({ ...nextMeta, pendingPush: false });
        setSyncStatus("idle");
        return { ok: true };
      } catch {
        setSyncStatus("error");
        return { ok: false, error: "Sin conexión con Supabase" };
      }
    },
    [persistMeta],
  );

  const disconnectSync = useCallback(() => {
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
    persistMeta(null);
  }, [persistMeta]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full or unavailable
    }
  }, [state]);

  const muscleStatuses = useMemo(
    () => computeAllMuscleStatuses(state.workouts, state.profile.bodyWeightKg),
    [state.workouts, state.profile.bodyWeightKg],
  );

  // Profile
  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
      }));
      markLocalChange({ profile: true });
    },
    [markLocalChange],
  );

  // Routines CRUD
  const saveRoutine = useCallback(
    (routine: Omit<Routine, "id" | "createdAt" | "updatedAt"> & { id?: string }) => {
      const now = new Date().toISOString();
      const coverImage = routine.coverImage || pickRoutineCover(routine.exercises);
      setState((prev) => {
        if (routine.id) {
          return {
            ...prev,
            routines: prev.routines.map((r) =>
              r.id === routine.id
                ? { ...r, ...routine, id: r.id, coverImage, updatedAt: now }
                : r,
            ),
          };
        }
        const created: Routine = {
          ...routine,
          id: createId("routine"),
          coverImage,
          createdAt: now,
          updatedAt: now,
        };
        return {
          ...prev,
          routines: [created, ...prev.routines],
        };
      });
      markLocalChange({});
    },
    [markLocalChange],
  );

  const deleteRoutine = useCallback(
    (routineId: string) => {
      setState((prev) => ({
        ...prev,
        routines: prev.routines.filter((r) => r.id !== routineId),
      }));
      markLocalChange({ deleteRoutineId: routineId });
    },
    [markLocalChange],
  );

  const saveProposedRoutine = useCallback((messageId: string, proposed: ProposedRoutine) => {
    const now = new Date().toISOString();
    const mappedExercises = proposed.exercises
      .map((pe) => {
        const matched = findExerciseByNameOrId(pe.exerciseId ?? pe.name);
        if (!matched) return null;
        return {
          exerciseId: matched.id,
          targetSets: pe.sets,
          targetReps: pe.reps,
          defaultWeightKg: pe.weightKg ?? 0,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const finalExercises =
      mappedExercises.length > 0
        ? mappedExercises
        : proposed.exercises.slice(0, 6).map((pe) => {
            const byMuscle = Object.values(EXERCISE_MAP).find(
              (ex) => ex.primaryMuscle === pe.primaryMuscle,
            );
            return {
              exerciseId: byMuscle?.id ?? "press-banca-barra",
              targetSets: pe.sets,
              targetReps: pe.reps,
              defaultWeightKg: pe.weightKg ?? 0,
            };
          });

    const newRoutine: Routine = {
      id: createId("routine-ai"),
      name: proposed.name,
      description: proposed.description ?? "Rutina sugerida por FORMA Coach.",
      exercises: finalExercises,
      coverImage: pickRoutineCover(finalExercises),
      createdAt: now,
      updatedAt: now,
      source: "ai",
    };

    triggerHaptic(18);
    setState((prev) => ({
      ...prev,
      routines: [newRoutine, ...prev.routines],
      chatMessages: prev.chatMessages.map((m) =>
        m.id === messageId ? { ...m, routineSaved: true } : m,
      ),
    }));
    markLocalChange({});
  }, [markLocalChange]);

  // Active workout
  const startRoutine = useCallback((routine: Routine) => {
    const exercises: ActiveWorkoutExercise[] = routine.exercises
      .map((re) => {
        const def = EXERCISE_MAP[re.exerciseId];
        if (!def) return null;
        return {
          exerciseId: def.id,
          exerciseName: def.name,
          primaryMuscle: def.primaryMuscle,
          secondaryMuscles: def.secondaryMuscles,
          sets: Array.from({ length: Math.max(1, re.targetSets) }, () => ({
            id: createId("set"),
            weightKg: re.defaultWeightKg,
            reps: parseInt(re.targetReps, 10) || 10,
            completed: false,
          })),
        };
      })
      .filter((x): x is ActiveWorkoutExercise => x !== null);

    if (exercises.length === 0) return;

    const active: ActiveWorkout = {
      routineId: routine.id,
      routineName: routine.name,
      startedAt: new Date().toISOString(),
      exercises,
      currentExerciseIndex: 0,
      restEndsAt: null,
      restTotalSeconds: 0,
    };

    triggerHaptic(14);
    setState((prev) => ({ ...prev, activeWorkout: active }));
    markLocalChange({ activeWorkout: true });
  }, [markLocalChange]);

  const startEphemeralWorkout = useCallback(() => {
    const active: ActiveWorkout = {
      routineId: "ephemeral",
      routineName: "Entreno libre",
      startedAt: new Date().toISOString(),
      exercises: [],
      currentExerciseIndex: 0,
      restEndsAt: null,
      restTotalSeconds: 0,
      isEphemeral: true,
    };
    triggerHaptic(14);
    setState((prev) => ({ ...prev, activeWorkout: active }));
  }, []);

  const addExerciseToActiveWorkout = useCallback(
    (exerciseId: string) => {
      const def = EXERCISE_MAP[exerciseId];
      if (!def) return;
      setState((prev) => {
        if (!prev.activeWorkout) return prev;
        const newEx: ActiveWorkoutExercise = {
          exerciseId: def.id,
          exerciseName: def.name,
          primaryMuscle: def.primaryMuscle,
          secondaryMuscles: def.secondaryMuscles,
          sets: Array.from({ length: 3 }, () => ({
            id: createId("set"),
            weightKg: 0,
            reps: 10,
            completed: false,
          })),
        };
        const exercises = [...prev.activeWorkout.exercises, newEx];
        return {
          ...prev,
          activeWorkout: {
            ...prev.activeWorkout,
            exercises,
            currentExerciseIndex: exercises.length - 1,
          },
        };
      });
      triggerHaptic(8);
    },
    [],
  );

  const setActiveExerciseIndex = useCallback(
    (index: number) => {
      setState((prev) => {
        if (!prev.activeWorkout) return prev;
        const clamped = Math.max(0, Math.min(prev.activeWorkout.exercises.length - 1, index));
        return {
          ...prev,
          activeWorkout: {
            ...prev.activeWorkout,
            currentExerciseIndex: clamped,
          },
        };
      });
      markLocalChange({ activeWorkout: true });
    },
    [markLocalChange],
  );

  const updateActiveSet = useCallback(
    (exerciseIndex: number, setId: string, patch: { weightKg?: number; reps?: number }) => {
      setState((prev) => {
        if (!prev.activeWorkout) return prev;
        const exercises = prev.activeWorkout.exercises.map((ex, idx) => {
          if (idx !== exerciseIndex) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
          };
        });
        return {
          ...prev,
          activeWorkout: { ...prev.activeWorkout, exercises },
        };
      });
      markLocalChange({ activeWorkout: true });
    },
    [markLocalChange],
  );

  // Toggling a set completed persists the rest countdown directly inside activeWorkout!
  const toggleActiveSetComplete = useCallback(
    (exerciseIndex: number, setId: string): { completed: boolean; restSeconds: number } => {
      const currentActive = stateRef.current.activeWorkout;
      const exCurrent = currentActive?.exercises[exerciseIndex];
      const setCurrent = exCurrent?.sets.find((s) => s.id === setId);
      const nextCompleted = !(setCurrent?.completed ?? false);
      const restSeconds = stateRef.current.profile.defaultRestSeconds ?? 90;
      const restEndsAt = nextCompleted ? Date.now() + restSeconds * 1000 : undefined;

      setState((prev) => {
        if (!prev.activeWorkout) return prev;
        const exercises = prev.activeWorkout.exercises.map((ex, idx) => {
          if (idx !== exerciseIndex) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s) => {
              if (s.id !== setId) return s;
              return {
                ...s,
                completed: nextCompleted,
                completedAt: nextCompleted ? new Date().toISOString() : undefined,
              };
            }),
          };
        });
        return {
          ...prev,
          activeWorkout: {
            ...prev.activeWorkout,
            exercises,
            ...(nextCompleted
              ? { restEndsAt, restTotalSeconds: restSeconds }
              : {}),
          },
        };
      });

      markLocalChange({ activeWorkout: true });
      return { completed: nextCompleted, restSeconds };
    },
    [markLocalChange],
  );

  const restoreActiveExerciseSets = useCallback(
    (exerciseIndex: number, sets: ActiveWorkoutExercise["sets"]) => {
      setState((prev) => {
        if (!prev.activeWorkout) return prev;
        const exercises = prev.activeWorkout.exercises.map((ex, idx) =>
          idx === exerciseIndex ? { ...ex, sets } : ex,
        );
        return { ...prev, activeWorkout: { ...prev.activeWorkout, exercises } };
      });
      markLocalChange({ activeWorkout: true });
    },
    [markLocalChange],
  );

  /**
   * Computes real double-progression overload from the user's last recorded session
   * for this exercise (or from current sets if no history exists yet).
   */
  const applyProgressiveOverload = useCallback(
    (
      exerciseIndex: number,
    ): { label: string; previousSets: ActiveWorkoutExercise["sets"] } | null => {
      const current = stateRef.current.activeWorkout?.exercises[exerciseIndex];
      if (!current) return null;

      const previousSets = current.sets.map((s) => ({ ...s }));
      const pendingSets = current.sets.filter((s) => !s.completed);
      if (pendingSets.length === 0) return null;

      // Find most recent history entry for this exact exercise
      let lastHistorySets: Array<{ weightKg: number; reps: number }> | null = null;
      for (const w of stateRef.current.workouts) {
        const found = w.exercises.find((e) => e.exerciseId === current.exerciseId);
        if (found && found.sets.length > 0) {
          lastHistorySets = found.sets;
          break;
        }
      }

      const refSets = lastHistorySets ?? current.sets;
      const maxWeight = Math.max(...refSets.map((s) => s.weightKg));
      const avgReps = Math.round(
        refSets.reduce((sum, s) => sum + s.reps, 0) / refSets.length,
      );
      const isBodyweight = maxWeight <= 0;

      const def = EXERCISE_MAP[current.exerciseId];
      const isLowerCompound =
        current.primaryMuscle === "cuadriceps" ||
        current.primaryMuscle === "isquiotibiales" ||
        current.primaryMuscle === "gluteos";
      const isSmall =
        current.primaryMuscle === "biceps" ||
        current.primaryMuscle === "triceps" ||
        current.primaryMuscle === "hombros" ||
        current.primaryMuscle === "antebrazos";

      const weightStep =
        isLowerCompound && def?.equipment === "Barra"
          ? 5
          : isSmall && def?.equipment === "Mancuernas"
            ? 1
            : 2.5;

      let label = "";
      let nextSets = current.sets;

      if (isBodyweight) {
        nextSets = current.sets.map((s, idx) => {
          if (s.completed) return s;
          const baseReps = refSets[idx]?.reps ?? s.reps;
          return { ...s, reps: baseReps + 1 };
        });
        label = `+1 rep por serie (${avgReps + 1} reps)`;
      } else if (avgReps >= 10 || current.sets.every((s) => s.weightKg === maxWeight)) {
        const nextWeight = Math.round((maxWeight + weightStep) * 10) / 10;
        const targetReps = avgReps >= 12 ? Math.max(8, avgReps - 2) : Math.max(6, avgReps);
        nextSets = current.sets.map((s) =>
          s.completed ? s : { ...s, weightKg: nextWeight, reps: targetReps },
        );
        label = `+${weightStep} kg → ${nextWeight} kg × ${targetReps}`;
      } else {
        const nextReps = avgReps + 1;
        nextSets = current.sets.map((s) =>
          s.completed ? s : { ...s, weightKg: maxWeight, reps: nextReps },
        );
        label = `+1 rep → ${maxWeight} kg × ${nextReps}`;
      }

      setState((prev) => {
        if (!prev.activeWorkout) return prev;
        const exercises = prev.activeWorkout.exercises.map((ex, idx) =>
          idx === exerciseIndex ? { ...ex, sets: nextSets } : ex,
        );
        return { ...prev, activeWorkout: { ...prev.activeWorkout, exercises } };
      });

      triggerHaptic(18);
      markLocalChange({ activeWorkout: true });
      return { label, previousSets };
    },
    [markLocalChange],
  );

  const extendRestTimer = useCallback(
    (deltaSeconds: number) => {
      setState((prev) => {
        if (!prev.activeWorkout || !prev.activeWorkout.restEndsAt) return prev;
        const now = Date.now();
        const base = Math.max(now, prev.activeWorkout.restEndsAt);
        const nextEnds = base + deltaSeconds * 1000;
        const nextTotal = Math.max(
          prev.activeWorkout.restTotalSeconds ?? 0,
          Math.ceil((nextEnds - now) / 1000),
        );
        return {
          ...prev,
          activeWorkout: {
            ...prev.activeWorkout,
            restEndsAt: nextEnds,
            restTotalSeconds: nextTotal,
          },
        };
      });
      markLocalChange({ activeWorkout: true });
    },
    [markLocalChange],
  );

  const clearRestTimer = useCallback(() => {
    setState((prev) => {
      if (!prev.activeWorkout) return prev;
      return {
        ...prev,
        activeWorkout: {
          ...prev.activeWorkout,
          restEndsAt: null,
          restTotalSeconds: 0,
        },
      };
    });
    markLocalChange({ activeWorkout: true });
  }, [markLocalChange]);

  const addSetToActiveExercise = useCallback(
    (exerciseIndex: number) => {
      setState((prev) => {
        if (!prev.activeWorkout) return prev;
        const exercises = prev.activeWorkout.exercises.map((ex, idx) => {
          if (idx !== exerciseIndex) return ex;
          const last = ex.sets[ex.sets.length - 1];
          return {
            ...ex,
            sets: [
              ...ex.sets,
              {
                id: createId("set"),
                weightKg: last?.weightKg ?? 0,
                reps: last?.reps ?? 10,
                completed: false,
              },
            ],
          };
        });
        return {
          ...prev,
          activeWorkout: { ...prev.activeWorkout, exercises },
        };
      });
      markLocalChange({ activeWorkout: true });
    },
    [markLocalChange],
  );

  const removeSetFromActiveExercise = useCallback(
    (exerciseIndex: number, setId: string) => {
      setState((prev) => {
        if (!prev.activeWorkout) return prev;
        const exercises = prev.activeWorkout.exercises.map((ex, idx) => {
          if (idx !== exerciseIndex || ex.sets.length <= 1) return ex;
          return {
            ...ex,
            sets: ex.sets.filter((s) => s.id !== setId),
          };
        });
        return {
          ...prev,
          activeWorkout: { ...prev.activeWorkout, exercises },
        };
      });
      markLocalChange({ activeWorkout: true });
    },
    [markLocalChange],
  );

  const finishActiveWorkout = useCallback((): WorkoutFinishSummary | null => {
    const prevState = stateRef.current;
    const active = prevState.activeWorkout;
    if (!active) return null;

    const completedAt = new Date().toISOString();
    const durationMinutes = Math.max(
      1,
      Math.round((new Date(completedAt).getTime() - new Date(active.startedAt).getTime()) / 60000),
    );

    const exercises: CompletedWorkoutExercise[] = active.exercises
      .map((ex) => {
        const doneSets = ex.sets
          .filter((s) => s.completed)
          .map((s) => ({
            weightKg: Math.max(0, Number(s.weightKg) || 0),
            reps: Math.max(0, Number(s.reps) || 0),
          }));
        if (doneSets.length === 0) return null;
        const volumeKg = doneSets.reduce((sum, s) => sum + s.weightKg * s.reps, 0);
        return {
          exerciseId: ex.exerciseId,
          exerciseName: ex.exerciseName,
          primaryMuscle: ex.primaryMuscle,
          secondaryMuscles: ex.secondaryMuscles,
          sets: doneSets,
          volumeKg,
        };
      })
      .filter((x): x is CompletedWorkoutExercise => x !== null);

    if (exercises.length === 0) {
      setState((prev) => ({ ...prev, activeWorkout: null }));
      return null;
    }

    const totalVolumeKg = exercises.reduce((sum, ex) => sum + ex.volumeKg, 0);
    const totalSets = exercises.reduce((sum, ex) => sum + ex.sets.length, 0);

    const session: WorkoutSession = {
      id: createId("session"),
      routineId: active.routineId,
      routineName: active.routineName,
      startedAt: active.startedAt,
      completedAt,
      durationMinutes,
      totalVolumeKg,
      totalSets,
      exercises,
    };

    const prevStatuses = computeAllMuscleStatuses(
      prevState.workouts,
      prevState.profile.bodyWeightKg,
    );
    const nextWorkouts = [session, ...prevState.workouts];
    const nextStatuses = computeAllMuscleStatuses(
      nextWorkouts,
      prevState.profile.bodyWeightKg,
    );

    const trainedSet = new Set<MuscleId>();
    for (const ex of exercises) {
      trainedSet.add(ex.primaryMuscle);
      for (const sec of ex.secondaryMuscles) trainedSet.add(sec);
    }

    const rankUpgrades: RankUpgrade[] = [];
    const trainedMuscles: WorkoutFinishSummary["trainedMuscles"] = [];

    for (const muscleId of trainedSet) {
      const before = prevStatuses[muscleId];
      const after = nextStatuses[muscleId];
      const upgraded = RANK_ORDER.indexOf(after.rank) > RANK_ORDER.indexOf(before.rank);
      if (upgraded) {
        rankUpgrades.push({
          muscleId,
          fromRank: before.rank,
          toRank: after.rank,
          newScore: after.score,
          newProgress: after.progress,
          nextRank: after.nextRank,
        });
      }
      trainedMuscles.push({
        muscleId,
        rank: after.rank,
        oldProgress: before.progress,
        newProgress: after.progress,
        upgraded,
      });
    }

    // Put upgraded muscles first
    trainedMuscles.sort((a, b) => Number(b.upgraded) - Number(a.upgraded));

    setState((prev) => {
      if (active.isEphemeral) {
        return {
          ...prev,
          activeWorkout: null,
        };
      }

      const updatedRoutines = prev.routines.map((r) => {
        if (r.id !== active.routineId) return r;
        return {
          ...r,
          lastPerformedAt: completedAt,
          updatedAt: completedAt,
          exercises: r.exercises.map((re) => {
            const doneEx = exercises.find((e) => e.exerciseId === re.exerciseId);
            if (!doneEx || doneEx.sets.length === 0) return re;
            const lastW = doneEx.sets[doneEx.sets.length - 1].weightKg;
            return { ...re, defaultWeightKg: lastW };
          }),
        };
      });

      return {
        ...prev,
        activeWorkout: null,
        routines: updatedRoutines,
        workouts: nextWorkouts,
      };
    });

    triggerHaptic(28);
    if (!active.isEphemeral) {
      markLocalChange({ activeWorkout: true });
    }
    return {
      session,
      rankUpgrades,
      trainedMuscles,
    };
  }, [markLocalChange]);

  const cancelActiveWorkout = useCallback(() => {
    setState((prev) => ({ ...prev, activeWorkout: null }));
    markLocalChange({ activeWorkout: true });
  }, [markLocalChange]);

  // History
  const deleteWorkout = useCallback(
    (sessionId: string) => {
      setState((prev) => ({
        ...prev,
        workouts: prev.workouts.filter((w) => w.id !== sessionId),
      }));
      markLocalChange({ deleteWorkoutId: sessionId });
    },
    [markLocalChange],
  );

  // Progress measurements & photos
  const addProgressEntry = useCallback(
    (entry: { weightKg: number; photoDataUrl?: string; note?: string }) => {
      const created: ProgressEntry = {
        id: createId("measure"),
        date: new Date().toISOString(),
        weightKg: Math.round(entry.weightKg * 10) / 10,
        photoDataUrl: entry.photoDataUrl,
        note: entry.note?.trim() || undefined,
      };
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          bodyWeightKg: created.weightKg,
        },
        progressEntries: [created, ...prev.progressEntries],
      }));
      triggerHaptic(14);
      markLocalChange({ profile: true });
    },
    [markLocalChange],
  );

  const deleteProgressEntry = useCallback(
    (entryId: string) => {
      setState((prev) => ({
        ...prev,
        progressEntries: prev.progressEntries.filter((p) => p.id !== entryId),
      }));
      markLocalChange({ deleteProgressId: entryId });
    },
    [markLocalChange],
  );

  // Chat
  const appendChatMessage = useCallback((msg: ChatMessage) => {
    setState((prev) => ({
      ...prev,
      chatMessages: [...prev.chatMessages, msg],
    }));
  }, []);

  const clearChat = useCallback(() => {
    setState((prev) => ({
      ...prev,
      chatMessages: [
        {
          id: createId("welcome"),
          role: "assistant",
          content: "Conversación reiniciada. ¿En qué nos centramos hoy?",
          timestamp: new Date().toISOString(),
        },
      ],
    }));
  }, []);

  return {
    state,
    muscleStatuses,
    sync: {
      status: syncStatus,
      isPaired,
      lastSyncedAt: syncMeta?.lastSyncedAt ?? null,
      generatePairCode,
      connectWithCode,
      disconnect: disconnectSync,
      syncNow,
    },
    updateProfile,
    saveRoutine,
    deleteRoutine,
    saveProposedRoutine,
    startRoutine,
    startEphemeralWorkout,
    addExerciseToActiveWorkout,
    setActiveExerciseIndex,
    updateActiveSet,
    toggleActiveSetComplete,
    applyProgressiveOverload,
    restoreActiveExerciseSets,
    extendRestTimer,
    clearRestTimer,
    addSetToActiveExercise,
    removeSetFromActiveExercise,
    finishActiveWorkout,
    cancelActiveWorkout,
    deleteWorkout,
    addProgressEntry,
    deleteProgressEntry,
    appendChatMessage,
    clearChat,
  };
}
