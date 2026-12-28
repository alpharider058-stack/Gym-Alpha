import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, Plus, Search, Timer, TrendingUp, Undo2, X } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { EXERCISES } from "@/data/exercises";
import { MUSCLES } from "@/data/muscles";
import { useWakeLock } from "@/hooks/useWakeLock";
import {
  cancelScheduledRestNotification,
  scheduleRestNotification,
  sendRestFinishedNotification,
} from "@/services/notificationService";
import type { ActiveWorkout, WorkoutSet } from "@/types/gym";
import { formatClock, triggerHaptic } from "@/utils/format";
import { ExerciseAnimation } from "./ExerciseAnimation";

interface ActiveWorkoutViewProps {
  workout: ActiveWorkout;
  onChangeExercise: (index: number) => void;
  onUpdateSet: (
    exerciseIndex: number,
    setId: string,
    patch: { weightKg?: number; reps?: number },
  ) => void;
  onToggleSet: (
    exerciseIndex: number,
    setId: string,
  ) => { completed: boolean; restSeconds: number };
  onApplyOverload: (
    exerciseIndex: number,
  ) => { label: string; previousSets: WorkoutSet[] } | null;
  onRestoreSets: (exerciseIndex: number, sets: WorkoutSet[]) => void;
  onExtendRest: (deltaSeconds: number) => void;
  onClearRest: () => void;
  onAddSet: (exerciseIndex: number) => void;
  onRemoveSet: (exerciseIndex: number, setId: string) => void;
  onAddExercise: (exerciseId: string) => void;
  onFinish: () => void;
  onCancel: () => void;
  onMinimize: () => void;
}

export function ActiveWorkoutView({
  workout,
  onChangeExercise,
  onUpdateSet,
  onToggleSet,
  onApplyOverload,
  onRestoreSets,
  onExtendRest,
  onClearRest,
  onAddSet,
  onRemoveSet,
  onAddExercise,
  onFinish,
  onCancel,
  onMinimize,
}: ActiveWorkoutViewProps) {
  useWakeLock(true);

  const [now, setNow] = useState(() => Date.now());
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [overloadBanner, setOverloadBanner] = useState<{
    exerciseIndex: number;
    label: string;
    previousSets: WorkoutSet[];
  } | null>(null);

  // Single 1s ticker drives both elapsed workout clock AND persisted rest timer!
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  const elapsedSec = Math.max(
    0,
    Math.floor((now - new Date(workout.startedAt).getTime()) / 1000),
  );

  const restEndsAt = workout.restEndsAt ?? null;
  const restTotal = workout.restTotalSeconds ?? 90;
  const restRemaining =
    restEndsAt !== null ? Math.max(0, Math.ceil((restEndsAt - now) / 1000)) : null;

  const notifiedRestEndsAtRef = useRef<number | null>(null);
  const exercise = workout.exercises[workout.currentExerciseIndex];

  // Schedule background notification & vibration for rest timer
  useEffect(() => {
    if (restEndsAt === null) {
      cancelScheduledRestNotification();
      return;
    }
    if (restEndsAt > Date.now()) {
      scheduleRestNotification(restEndsAt, exercise?.exerciseName);
    }
    return () => cancelScheduledRestNotification();
  }, [restEndsAt, exercise?.exerciseName]);

  // Auto-dismiss rest pill shortly after reaching 0 and notify if not already fired
  useEffect(() => {
    if (restEndsAt === null) return;
    if (restRemaining === 0) {
      if (notifiedRestEndsAtRef.current !== restEndsAt) {
        notifiedRestEndsAtRef.current = restEndsAt;
        cancelScheduledRestNotification();
        void sendRestFinishedNotification(exercise?.exerciseName);
      }
      const t = window.setTimeout(() => onClearRest(), 1100);
      return () => window.clearTimeout(t);
    }
  }, [restEndsAt, restRemaining, onClearRest, exercise?.exerciseName]);
  const completedTotalSets = useMemo(
    () =>
      workout.exercises.reduce(
        (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
        0,
      ),
    [workout.exercises],
  );
  const allSetsCount = useMemo(
    () => workout.exercises.reduce((sum, ex) => sum + ex.sets.length, 0),
    [workout.exercises],
  );

  const filteredExercises = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return EXERCISES;
    return EXERCISES.filter(
      (ex) =>
        ex.name.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q) ||
        MUSCLES[ex.primaryMuscle].name.toLowerCase().includes(q),
    );
  }, [pickerQuery]);

  const isFirst = workout.currentExerciseIndex === 0;
  const isLast = workout.exercises.length === 0 || workout.currentExerciseIndex === workout.exercises.length - 1;

  const handleSetToggle = (setId: string) => {
    const res = onToggleSet(workout.currentExerciseIndex, setId);
    if (res.completed) {
      triggerHaptic(16);
      setNow(Date.now());
    } else {
      triggerHaptic(6);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 18 }}
      transition={{ type: "spring", stiffness: 360, damping: 32 }}
      className="fixed inset-0 z-50 mx-auto flex w-full max-w-[440px] flex-col bg-black text-[#f5f5f7]"
    >
      {/* Top Bar */}
      <header className="flex shrink-0 items-center justify-between border-b border-white/[0.06] px-4 pt-[max(0.9rem,env(safe-area-inset-top))] pb-3">
        <button
          type="button"
          onClick={onMinimize}
          aria-label="Minimizar entreno"
          className="flex h-10 items-center gap-1 rounded-full px-2.5 text-[14px] font-medium text-[#a1a1aa] active:bg-white/[0.06]"
        >
          <ChevronLeft className="h-4.5 w-4.5" />
          Volver
        </button>

        <div className="text-center">
          <p className="text-[13.5px] font-bold tracking-[-0.015em] text-white">
            {workout.routineName}
          </p>
          <p className="tabular-nums text-[12px] font-semibold text-[#30d158]">
            {formatClock(elapsedSec)}
            {workout.isEphemeral && (
              <span className="ml-1.5 font-medium text-[#8e8e93]">· Solo 1 vez</span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onFinish}
          className="min-h-[38px] rounded-full bg-white px-4 text-[13.5px] font-bold text-black transition-transform active:scale-95"
        >
          Finalizar
        </button>
      </header>

      {/* Progress dots + Add exercise button */}
      <div className="flex shrink-0 items-center gap-2 px-5 pt-3.5">
        <div className="flex flex-1 items-center gap-1.5">
          {workout.exercises.map((ex, idx) => {
            const active = idx === workout.currentExerciseIndex;
            const allDone = ex.sets.length > 0 && ex.sets.every((s) => s.completed);
            return (
              <button
                key={`${ex.exerciseId}-${idx}`}
                type="button"
                onClick={() => onChangeExercise(idx)}
                aria-label={`Ir a ${ex.exerciseName}`}
                className="h-1.5 flex-1 rounded-full transition-colors"
                style={{
                  backgroundColor: active
                    ? "#f5f5f7"
                    : allDone
                      ? "#30d158"
                      : "rgba(255,255,255,0.12)",
                }}
              />
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            setPickerQuery("");
            setPickerOpen(true);
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#1c1c1e] px-2.5 py-1 text-[11.5px] font-semibold text-[#e5e5ea] active:scale-95"
        >
          <Plus className="h-3 w-3" />
          Ejercicio
        </button>
      </div>

      {/* Main focused exercise area */}
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 pt-4 pb-6">
        {!exercise ? (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-[22px] bg-[#141414] px-6 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#30d158]/15 text-[#30d158]">
              <Plus className="h-6 w-6" strokeWidth={2.2} />
            </div>
            <h2 className="mt-4 text-[20px] font-bold tracking-[-0.02em] text-white">
              Entreno libre
            </h2>
            <p className="mt-1.5 max-w-[260px] text-[13.5px] font-medium text-[#8e8e93]">
              Añade ejercicios, haz tus series y mira tus rangos al terminar. No se guardará en tu historial.
            </p>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setPickerQuery("");
                setPickerOpen(true);
              }}
              className="mt-5 inline-flex min-h-[46px] items-center gap-2 rounded-full bg-white px-6 text-[14.5px] font-bold text-black transition-transform active:scale-95"
            >
              <Plus className="h-4 w-4" strokeWidth={2.4} />
              Añadir ejercicio
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="mt-4 text-[13px] font-medium text-[#8e8e93] hover:text-white"
            >
              Cancelar
            </button>
          </div>
        ) : (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={exercise.exerciseId}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="space-y-4"
          >
            <div>
              <p className="text-[12.5px] font-medium text-[#8e8e93]">
                {MUSCLES[exercise.primaryMuscle].name} · {workout.currentExerciseIndex + 1}/
                {workout.exercises.length}
              </p>
              <h2 className="mt-0.5 text-[24px] font-semibold leading-tight tracking-[-0.025em] text-[#f5f5f7]">
                {exercise.exerciseName}
              </h2>
            </div>

            {/* Animated anatomical exercise guide */}
            <ExerciseAnimation
              exerciseId={exercise.exerciseId}
              exerciseName={exercise.exerciseName}
              size="lg"
            />

            {/* Progressive overload button & feedback */}
            {overloadBanner && overloadBanner.exerciseIndex === workout.currentExerciseIndex ? (
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#30d158]/30 bg-[#30d158]/[0.09] px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-[#30d158]">
                  <TrendingUp className="h-4 w-4 shrink-0" />
                  <span className="truncate">{overloadBanner.label}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onRestoreSets(overloadBanner.exerciseIndex, overloadBanner.previousSets);
                    setOverloadBanner(null);
                    triggerHaptic(6);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/[0.1] px-2.5 py-1 text-[12px] font-medium text-[#f5f5f7] active:scale-95"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  Deshacer
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const res = onApplyOverload(workout.currentExerciseIndex);
                  if (res) {
                    setOverloadBanner({
                      exerciseIndex: workout.currentExerciseIndex,
                      label: res.label,
                      previousSets: res.previousSets,
                    });
                  }
                }}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[16px] bg-[#141414] text-[13.5px] font-semibold text-white transition-colors active:scale-[0.98] hover:bg-[#1c1c1e]"
              >
                <TrendingUp className="h-4 w-4 text-[#30d158]" />
                Sobrecarga progresiva
              </button>
            )}

            {/* Minimal sets table — borderless luminance elevation */}
            <div className="overflow-hidden rounded-[18px] bg-[#141414]">
              <div className="grid grid-cols-[44px_1fr_1fr_56px] items-center border-b border-white/[0.06] px-3.5 py-2.5 text-[11.5px] font-medium text-[#8e8e93]">
                <span>Serie</span>
                <span className="text-center">Kg</span>
                <span className="text-center">Reps</span>
                <span className="text-center">Ok</span>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {exercise.sets.map((s, idx) => (
                  <div
                    key={s.id}
                    className={`grid grid-cols-[44px_1fr_1fr_56px] items-center gap-2 px-3.5 py-2.5 transition-colors ${
                      s.completed ? "bg-[#30d158]/[0.07]" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        exercise.sets.length > 1 &&
                        onRemoveSet(workout.currentExerciseIndex, s.id)
                      }
                      title={exercise.sets.length > 1 ? "Tocar para quitar serie" : undefined}
                      className="flex h-10 w-8 items-center justify-center rounded-lg tabular-nums text-[14px] font-medium text-[#a1a1aa]"
                    >
                      {idx + 1}
                    </button>

                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step={0.5}
                      aria-label={`Peso en kg serie ${idx + 1}`}
                      value={s.weightKg === 0 ? "" : s.weightKg}
                      placeholder="0"
                      onChange={(e) =>
                        onUpdateSet(workout.currentExerciseIndex, s.id, {
                          weightKg: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                        })
                      }
                      className="h-11 w-full rounded-[12px] bg-[#1c1c1e] text-center tabular-nums text-[16px] font-bold text-white outline-none focus:ring-1 focus:ring-white/30"
                    />

                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      aria-label={`Repeticiones serie ${idx + 1}`}
                      value={s.reps === 0 ? "" : s.reps}
                      placeholder="0"
                      onChange={(e) =>
                        onUpdateSet(workout.currentExerciseIndex, s.id, {
                          reps: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                        })
                      }
                      className="h-11 w-full rounded-[12px] bg-[#1c1c1e] text-center tabular-nums text-[16px] font-bold text-white outline-none focus:ring-1 focus:ring-white/30"
                    />

                    <div className="flex justify-center">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => handleSetToggle(s.id)}
                        aria-label={
                          s.completed
                            ? `Desmarcar serie ${idx + 1}`
                            : `Completar serie ${idx + 1}`
                        }
                        aria-pressed={s.completed}
                        className={`flex h-11 w-11 items-center justify-center rounded-[12px] transition-colors ${
                          s.completed
                            ? "bg-[#30d158] text-black"
                            : "bg-[#1c1c1e] text-[#8e8e93]"
                        }`}
                      >
                        <Check className="h-5 w-5" strokeWidth={2.5} />
                      </motion.button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                onAddSet(workout.currentExerciseIndex);
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[16px] bg-[#141414] text-[14px] font-semibold text-[#e5e5ea] transition-colors active:bg-[#1c1c1e]"
            >
              <Plus className="h-4 w-4" />
              Añadir serie
            </button>

            <div className="pt-1 text-center">
              {confirmCancel ? (
                <div className="inline-flex items-center gap-3 rounded-full border border-white/[0.08] bg-[#111113] px-4 py-2 text-[13px]">
                  <span className="text-[#a1a1aa]">¿Descartar sesión?</span>
                  <button
                    type="button"
                    onClick={onCancel}
                    className="font-semibold text-[#ff453a]"
                  >
                    Descartar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(false)}
                    className="text-[#f5f5f7]"
                  >
                    Seguir
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmCancel(true)}
                  className="text-[13px] text-[#8e8e93] hover:text-[#ff453a]"
                >
                  Descartar entreno ({completedTotalSets}/{allSetsCount} series)
                </button>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
        )}
      </main>

      {/* Persisted Compact Rest Timer Pill */}
      <AnimatePresence>
        {restRemaining !== null && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 400, damping: 32 }}
            className="mx-5 mb-3 overflow-hidden rounded-2xl border border-[#30d158]/30 bg-[#111113]"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Timer className="h-4.5 w-4.5 text-[#30d158]" />
                <span className="text-[13px] text-[#a1a1aa]">
                  {restRemaining === 0 ? "Listo para la siguiente" : "Descanso"}
                </span>
                <span className="tabular-nums text-[17px] font-semibold text-[#f5f5f7]">
                  {formatClock(restRemaining)}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onExtendRest(15)}
                  className="min-h-[32px] rounded-full bg-white/[0.08] px-2.5 text-[12px] font-medium tabular-nums text-[#f5f5f7] active:scale-95"
                >
                  +15s
                </button>
                <button
                  type="button"
                  onClick={onClearRest}
                  aria-label="Cerrar temporizador"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.08] text-[#a1a1aa] active:scale-95"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="h-0.5 w-full bg-white/[0.06]">
              <motion.div
                className="h-full bg-[#30d158]"
                animate={{
                  width: `${restTotal > 0 ? Math.min(100, (restRemaining / restTotal) * 100) : 0}%`,
                }}
                transition={{ duration: 0.35, ease: "linear" }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Prev / Next Exercise Bar */}
      <footer className="flex shrink-0 items-center gap-3 border-t border-white/[0.06] bg-black px-5 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          disabled={isFirst}
          onClick={() => onChangeExercise(workout.currentExerciseIndex - 1)}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-1 rounded-full bg-[#141414] text-[14.5px] font-semibold text-white disabled:opacity-30 active:scale-[0.98]"
        >
          <ChevronLeft className="h-4 w-4" />
          Anterior
        </button>
        <button
          type="button"
          onClick={() =>
            isLast ? onFinish() : onChangeExercise(workout.currentExerciseIndex + 1)
          }
          className="flex min-h-[48px] flex-1 items-center justify-center gap-1 rounded-full bg-white text-[14.5px] font-bold text-black active:scale-[0.98]"
        >
          {isLast ? "Terminar sesión" : "Siguiente"}
          {!isLast && <ChevronRight className="h-4 w-4" />}
        </button>
      </footer>

      {/* Exercise Picker Sheet for adding exercises on the fly */}
      <BottomSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Añadir ejercicio"
        maxHeightClass="max-h-[82dvh]"
      >
        <div className="space-y-3 pb-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8e8e93]" />
            <input
              type="search"
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
              placeholder="Buscar ejercicio o músculo"
              autoFocus
              className="w-full rounded-[14px] bg-[#1c1c1e] py-2.5 pr-4 pl-10 text-[15px] text-white outline-none focus:ring-1 focus:ring-white/25"
            />
          </div>

          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-[16px] bg-[#1c1c1e]">
            {filteredExercises.slice(0, 40).map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  onAddExercise(ex.id);
                  setPickerOpen(false);
                }}
                className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors active:bg-white/[0.06]"
              >
                <ExerciseAnimation
                  exerciseId={ex.id}
                  exerciseName={ex.name}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-white">
                    {ex.name}
                  </p>
                  <p className="text-[11.5px] font-medium text-[#8e8e93]">
                    {MUSCLES[ex.primaryMuscle].name} · {ex.equipment}
                  </p>
                </div>
                <Plus className="h-4 w-4 shrink-0 text-[#30d158]" />
              </button>
            ))}
          </div>
        </div>
      </BottomSheet>
    </motion.div>
  );
}
