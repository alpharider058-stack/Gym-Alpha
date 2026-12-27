import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Delete,
  Eye,
  EyeOff,
  Minus,
  Plus,
  Trash2,
  TrendingUp,
  Trophy,
  Undo2,
} from "lucide-react";
import { RankBadge } from "@/components/ranks/RankBadge";
import { ExerciseAnimation } from "@/components/workout/ExerciseAnimation";
import { MUSCLES, RANK_META } from "@/data/muscles";
import type {
  ActiveWorkout,
  ActiveWorkoutExercise,
  MuscleId,
  MuscleStatus,
  ProgressEntry,
  Routine,
  UserProfile,
  WorkoutFinishSummary,
  WorkoutSession,
} from "@/types/gym";
import { formatClock, formatVolume, triggerHaptic } from "@/utils/format";
import { WearProfile } from "./WearProfile";
import { WearRanges } from "./WearRanges";
import { WearWorkout } from "./WearWorkout";

interface WearAppProps {
  profile: UserProfile;
  routines: Routine[];
  workouts: WorkoutSession[];
  progressEntries: ProgressEntry[];
  activeWorkout: ActiveWorkout | null;
  muscleStatuses: Record<MuscleId, MuscleStatus>;
  sync: {
    status: "unpaired" | "idle" | "syncing" | "error";
    isPaired: boolean;
    lastSyncedAt: string | null;
    connectWithCode: (code: string) => Promise<{ ok: true } | { ok: false; error: string }>;
    disconnect: () => void;
    syncNow: () => Promise<boolean>;
  };
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onSaveRoutine: (
    routine: Omit<Routine, "id" | "createdAt" | "updatedAt"> & { id?: string },
  ) => void;
  onDeleteRoutine: (id: string) => void;
  onStartRoutine: (routine: Routine) => void;
  onChangeExercise: (index: number) => void;
  onUpdateSet: (
    exerciseIndex: number,
    setId: string,
    patch: { weightKg?: number; reps?: number },
  ) => void;
  onToggleSet: (exerciseIndex: number, setId: string) => {
    completed: boolean;
    restSeconds: number;
  };
  onApplyOverload: (exerciseIndex: number) => {
    label: string;
    previousSets: ActiveWorkoutExercise["sets"];
  } | null;
  onRestoreSets: (
    exerciseIndex: number,
    sets: ActiveWorkoutExercise["sets"],
  ) => void;
  onAddSet: (exerciseIndex: number) => void;
  onRemoveSet: (exerciseIndex: number, setId: string) => void;
  onExtendRest: (deltaSeconds: number) => void;
  onClearRest: () => void;
  onFinishWorkout: () => WorkoutFinishSummary | null;
  onCancelWorkout: () => void;
  onDeleteWorkout: (id: string) => void;
  onAddProgressEntry: (entry: { weightKg: number; note?: string }) => void;
  onDeleteProgressEntry: (id: string) => void;
}

type WearOverlay = "none" | "pair" | "workout" | "summary";

const PAGES = [
  { id: "ranges", label: "Rangos" },
  { id: "workout", label: "Entrenar" },
  { id: "profile", label: "Perfil" },
] as const;

function formatWatchTime(date: Date): string {
  return date.toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function WearApp({
  profile,
  routines,
  workouts,
  progressEntries,
  activeWorkout,
  muscleStatuses,
  sync,
  onUpdateProfile,
  onSaveRoutine,
  onDeleteRoutine,
  onStartRoutine,
  onChangeExercise,
  onUpdateSet,
  onToggleSet,
  onApplyOverload,
  onRestoreSets,
  onAddSet,
  onRemoveSet,
  onExtendRest,
  onClearRest,
  onFinishWorkout,
  onCancelWorkout,
  onDeleteWorkout,
  onAddProgressEntry,
  onDeleteProgressEntry,
}: WearAppProps) {
  // Start centered on Entrenar (1): swipe right -> Rangos (0), swipe left -> Perfil (2)
  const [pageIdx, setPageIdx] = useState<number>(1);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const bezelRef = useRef<HTMLDivElement>(null);
  const [bezelWidth, setBezelWidth] = useState<number>(420);

  useEffect(() => {
    const el = bezelRef.current;
    if (!el) return;
    const update = () => setBezelWidth(el.clientWidth || 420);
    update();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const [overlay, setOverlay] = useState<WearOverlay>(() => {
    if (activeWorkout) return "workout";
    return sync.isPaired ? "none" : "pair";
  });

  const [clockText, setClockText] = useState(() => formatWatchTime(new Date()));
  const [code, setCode] = useState("");
  const [pairError, setPairError] = useState<string | null>(null);
  const [pairing, setPairing] = useState(false);
  const [selectedSetIdx, setSelectedSetIdx] = useState(0);
  const [showGif, setShowGif] = useState(false);
  const [undoOverload, setUndoOverload] = useState<{
    exerciseIndex: number;
    sets: ActiveWorkoutExercise["sets"];
  } | null>(null);
  const [summary, setSummary] = useState<WorkoutFinishSummary | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const prevRestRef = useRef(0);

  // Gesture state for clean directional-lock horizontal swipe (touch & pointer)
  const swipeRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startTime: number;
    locked: "none" | "x" | "y";
    pointerId: number | null;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    locked: "none",
    pointerId: null,
  });

  const notify = (msg: string) => setToast(msg);

  // Live watch clock
  useEffect(() => {
    const id = window.setInterval(() => setClockText(formatWatchTime(new Date())), 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 1900);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Rest countdown timer
  const restRemainingSec = activeWorkout?.restEndsAt
    ? Math.max(0, Math.ceil((activeWorkout.restEndsAt - nowMs) / 1000))
    : 0;
  const restTotalSec = Math.max(1, activeWorkout?.restTotalSeconds ?? 90);
  const restFraction = Math.max(0, Math.min(1, restRemainingSec / restTotalSec));

  useEffect(() => {
    if (!activeWorkout?.restEndsAt) {
      prevRestRef.current = 0;
      return;
    }
    const id = window.setInterval(() => setNowMs(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [activeWorkout?.restEndsAt]);

  useEffect(() => {
    if (prevRestRef.current > 0 && restRemainingSec === 0) {
      triggerHaptic(220);
      notify("¡Siguiente serie!");
    }
    prevRestRef.current = restRemainingSec;
  }, [restRemainingSec]);

  const exIdx = activeWorkout?.currentExerciseIndex ?? 0;
  const currentEx = activeWorkout?.exercises[exIdx] ?? null;

  useEffect(() => {
    if (!currentEx) return;
    const firstPending = currentEx.sets.findIndex((s) => !s.completed);
    setSelectedSetIdx(firstPending >= 0 ? firstPending : currentEx.sets.length - 1);
    setUndoOverload(null);
  }, [exIdx, currentEx?.exerciseId]);

  const goToPage = (next: number) => {
    const clamped = Math.max(0, Math.min(PAGES.length - 1, next));
    if (clamped !== pageIdx) {
      triggerHaptic(8);
      setPageIdx(clamped);
    }
  };

  // Directional-lock pointer handlers so vertical scrolling never fights horizontal swipe
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (overlay !== "none") return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest("input, textarea, [data-no-swipe='true']")) return;
    swipeRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startTime: Date.now(),
      locked: "none",
      pointerId: e.pointerId,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = swipeRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (g.locked === "none") {
      if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        g.locked = "x";
        setIsSwiping(true);
      } else if (Math.abs(dy) > 14) {
        g.locked = "y";
        return;
      } else {
        return;
      }
    }

    if (g.locked === "x") {
      // Soft rubber-band resistance at the first and last page
      const pushingPastStart = pageIdx === 0 && dx > 0;
      const pushingPastEnd = pageIdx === PAGES.length - 1 && dx < 0;
      setDragOffsetPx(pushingPastStart || pushingPastEnd ? dx * 0.28 : dx);
    }
  };

  const finishSwipe = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = swipeRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;
    const dx = e.clientX - g.startX;
    const dt = Math.max(1, Date.now() - g.startTime);
    const velocity = Math.abs(dx) / dt; // px per ms

    if (g.locked === "x") {
      if ((dx < -48 || (dx < -24 && velocity > 0.35)) && pageIdx < PAGES.length - 1) {
        goToPage(pageIdx + 1);
      } else if ((dx > 48 || (dx > 24 && velocity > 0.35)) && pageIdx > 0) {
        goToPage(pageIdx - 1);
      }
    }

    g.active = false;
    g.locked = "none";
    g.pointerId = null;
    setIsSwiping(false);
    setDragOffsetPx(0);
  };

  const handleDigit = (d: string) => {
    if (code.length >= 6) return;
    triggerHaptic(8);
    setPairError(null);
    setCode((prev) => prev + d);
  };

  const handleClaim = async () => {
    if (code.length !== 6 || pairing) return;
    triggerHaptic(14);
    setPairing(true);
    setPairError(null);
    const res = await sync.connectWithCode(code);
    setPairing(false);
    if (res.ok) {
      setCode("");
      setOverlay(activeWorkout ? "workout" : "none");
      notify("Sincronizado");
    } else {
      setPairError(res.error);
    }
  };

  const handleFinish = () => {
    const res = onFinishWorkout();
    if (res) {
      setSummary(res);
      setOverlay("summary");
    } else {
      setOverlay("none");
      notify("Sin series marcadas");
    }
  };

  const renderOverlay = () => {
    // 1. Pairing Keypad
    if (overlay === "pair") {
      return (
        <motion.div
          key="pair"
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.94 }}
          transition={{ type: "spring", stiffness: 360, damping: 28 }}
          className="flex h-full flex-col items-center justify-center px-6 py-4 text-center"
        >
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8e8e93]">
            Vincular FORMA
          </p>
          <p className="mt-1 font-mono text-[25px] font-extrabold tracking-[0.22em] text-white">
            {code.padEnd(6, "·")}
          </p>
          {pairError && (
            <p className="mt-0.5 text-[10.5px] font-semibold text-[#e11d48]">{pairError}</p>
          )}

          <div className="mt-2.5 grid w-full max-w-[230px] grid-cols-3 gap-1.5">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <motion.button
                whileTap={{ scale: 0.86 }}
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="flex h-9.5 items-center justify-center rounded-full bg-[#1c1c1e] text-[15px] font-bold text-white"
              >
                {d}
              </motion.button>
            ))}
            <motion.button
              whileTap={{ scale: 0.86 }}
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setCode((c) => c.slice(0, -1));
              }}
              aria-label="Borrar"
              className="flex h-9.5 items-center justify-center rounded-full bg-[#141414] text-[#a1a1aa]"
            >
              <Delete className="h-4 w-4" />
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.86 }}
              type="button"
              onClick={() => handleDigit("0")}
              className="flex h-9.5 items-center justify-center rounded-full bg-[#1c1c1e] text-[15px] font-bold text-white"
            >
              0
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.86 }}
              type="button"
              disabled={code.length !== 6 || pairing}
              onClick={() => void handleClaim()}
              aria-label="Conectar"
              className="flex h-9.5 items-center justify-center rounded-full bg-white text-black disabled:opacity-30"
            >
              <Check className="h-4.5 w-4.5" strokeWidth={2.8} />
            </motion.button>
          </div>

          <button
            type="button"
            onClick={() => setOverlay("none")}
            className="mt-2.5 text-[11px] font-semibold text-[#8e8e93] active:text-[#f5f5f7]"
          >
            Entrar sin vincular
          </button>
        </motion.div>
      );
    }

    // 2. Celebratory Summary + Rank Upgrades with Apple Fitness halo burst
    if (overlay === "summary" && summary) {
      return (
        <motion.div
          key="summary"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={{ type: "spring", stiffness: 360, damping: 26 }}
          className="no-scrollbar relative flex h-full flex-col items-center overflow-y-auto px-[12%] py-[14%] text-center"
        >
          {/* Expanding celebratory burst rings */}
          <div className="pointer-events-none relative flex h-12 w-12 shrink-0 items-center justify-center">
            <motion.span
              initial={{ scale: 0.6, opacity: 0.7 }}
              animate={{ scale: 2.6, opacity: 0 }}
              transition={{ duration: 1.1, ease: "easeOut" }}
              className="absolute inset-0 rounded-full border-2 border-[#30d158]"
            />
            <motion.span
              initial={{ scale: 0.5, opacity: 0.6 }}
              animate={{ scale: 2.1, opacity: 0 }}
              transition={{ duration: 0.95, delay: 0.12, ease: "easeOut" }}
              className="absolute inset-0 rounded-full border border-[#ffd60a]"
            />
            <motion.div
              initial={{ scale: 0.4, rotate: -22 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 440, damping: 18 }}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#30d158]/20 text-[#30d158]"
            >
              <Trophy className="h-5.5 w-5.5" />
            </motion.div>
          </div>
          <p className="mt-1.5 text-[15px] font-extrabold tracking-[-0.02em] text-white">
            ¡Entreno guardado!
          </p>

          <div className="mt-3 grid w-full max-w-[244px] grid-cols-3 gap-1.5">
            <div className="rounded-[16px] bg-[#141414] py-2">
              <p className="tabular-nums text-[13.5px] font-bold text-white">
                {summary.session.durationMinutes}m
              </p>
              <p className="text-[9.5px] font-medium text-[#8e8e93]">Tiempo</p>
            </div>
            <div className="rounded-[16px] bg-[#141414] py-2">
              <p className="tabular-nums text-[13.5px] font-bold text-white">
                {summary.session.totalSets}
              </p>
              <p className="text-[9.5px] font-medium text-[#8e8e93]">Series</p>
            </div>
            <div className="rounded-[16px] bg-[#141414] py-2">
              <p className="tabular-nums text-[12px] font-bold text-white">
                {formatVolume(summary.session.totalVolumeKg)}
              </p>
              <p className="text-[9.5px] font-medium text-[#8e8e93]">Vol.</p>
            </div>
          </div>

          {summary.rankUpgrades.length > 0 && (
            <div className="mt-3 w-full max-w-[244px] space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#f59e0b]">
                Nuevos rangos
              </p>
              {summary.rankUpgrades.map((up, i) => (
                <motion.div
                  key={up.muscleId}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + i * 0.08 }}
                  className="flex items-center justify-between rounded-[16px] bg-[#141414] px-3 py-1.5"
                >
                  <span className="text-[11.5px] font-bold text-white">
                    {MUSCLES[up.muscleId].shortName}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="text-[10.5px] font-bold"
                      style={{ color: RANK_META[up.toRank].textColor }}
                    >
                      {RANK_META[up.toRank].label}
                    </span>
                    <RankBadge rank={up.toRank} size={20} />
                  </div>
                </motion.div>
              ))}
            </div>
          )}

          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={() => {
              const upgraded = summary.rankUpgrades.length > 0;
              setSummary(null);
              setOverlay("none");
              setPageIdx(upgraded ? 0 : 2);
            }}
            className="mt-3.5 w-full max-w-[180px] shrink-0 rounded-full bg-white py-2.5 text-[13px] font-bold text-black"
          >
            Listo
          </motion.button>
        </motion.div>
      );
    }

    // 3. Full Active Workout with Outer-Bezel Radial Rest Ring
    if (overlay === "workout" && activeWorkout && currentEx) {
      const safeSetIdx = Math.min(selectedSetIdx, currentEx.sets.length - 1);
      const currentSet = currentEx.sets[safeSetIdx];
      const doneCount = currentEx.sets.filter((s) => s.completed).length;
      const ringCircumference = 2 * Math.PI * 48.5;

      return (
        <motion.div
          key="workout"
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.94 }}
          transition={{ type: "spring", stiffness: 360, damping: 28 }}
          className="relative flex h-full w-full flex-col"
        >
          {/* Clean Outer-Bezel Rest Countdown Ring (zero neon drop-shadow) */}
          {restRemainingSec > 0 && (
            <svg
              className="pointer-events-none absolute inset-0 z-20 h-full w-full -rotate-90"
              viewBox="0 0 100 100"
              aria-hidden="true"
            >
              <circle
                cx="50"
                cy="50"
                r="48.5"
                fill="none"
                stroke="rgba(48,209,88,0.16)"
                strokeWidth="2.4"
              />
              <motion.circle
                cx="50"
                cy="50"
                r="48.5"
                fill="none"
                stroke="#30d158"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                animate={{
                  strokeDashoffset: ringCircumference * (1 - restFraction),
                }}
                transition={{ duration: 0.2, ease: "linear" }}
              />
            </svg>
          )}

          <div className="no-scrollbar flex h-full flex-col justify-between overflow-y-auto px-[11%] pt-[9%] pb-[9%]">
            {/* Live mini watch clock on workout screen */}
            <p className="text-center tabular-nums text-[10px] font-bold tracking-[0.04em] text-[#8e8e93]">
              {clockText}
            </p>

            {/* Top exercise navigator — strictly constrained inside top circular chord */}
            <div className="mx-auto mt-0.5 flex w-full max-w-[248px] items-center justify-between gap-1.5">
              <motion.button
                whileTap={{ scale: 0.88 }}
                type="button"
                disabled={exIdx <= 0}
                onClick={() => {
                  triggerHaptic(7);
                  onChangeExercise(exIdx - 1);
                }}
                aria-label="Anterior"
                className="flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-full bg-[#1c1c1e] text-white disabled:opacity-25"
              >
                <ChevronLeft className="h-4 w-4" />
              </motion.button>

              <div className="min-w-0 flex-1 text-center">
                <p className="truncate text-[12.5px] font-bold leading-tight text-white">
                  {currentEx.exerciseName}
                </p>
                <p className="tabular-nums text-[10px] font-medium text-[#8e8e93]">
                  {exIdx + 1}/{activeWorkout.exercises.length} · {doneCount}/
                  {currentEx.sets.length} hechas
                </p>
              </div>

              <motion.button
                whileTap={{ scale: 0.88 }}
                type="button"
                disabled={exIdx >= activeWorkout.exercises.length - 1}
                onClick={() => {
                  triggerHaptic(7);
                  onChangeExercise(exIdx + 1);
                }}
                aria-label="Siguiente"
                className="flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-full bg-[#1c1c1e] text-white disabled:opacity-25"
              >
                <ChevronRight className="h-4 w-4" />
              </motion.button>
            </div>

            {/* Sets selector pills + GIF toggle */}
            <div className="mx-auto mt-1 flex max-w-[258px] items-center justify-center gap-1">
              <div className="no-scrollbar flex max-w-[210px] gap-1 overflow-x-auto">
                {currentEx.sets.map((s, idx) => (
                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSetIdx(idx)}
                    className={`shrink-0 rounded-full px-2.5 py-0.5 tabular-nums text-[10px] font-bold ${
                      idx === safeSetIdx
                        ? "bg-white text-black"
                        : s.completed
                          ? "bg-[#30d158]/20 text-[#30d158]"
                          : "bg-[#141414] text-[#a1a1aa]"
                    }`}
                  >
                    S{idx + 1}
                    {s.completed ? "✓" : ""}
                  </motion.button>
                ))}
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={() => {
                    onAddSet(exIdx);
                    setSelectedSetIdx(currentEx.sets.length);
                  }}
                  aria-label="Añadir serie"
                  className="shrink-0 rounded-full bg-[#141414] px-2 py-0.5 text-[10px] font-bold text-white"
                >
                  +
                </motion.button>
              </div>

              <motion.button
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={() => setShowGif((v) => !v)}
                aria-label="Mostrar guía"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#141414] text-[#a1a1aa]"
              >
                {showGif ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
              </motion.button>
            </div>

            <AnimatePresence>
              {showGif && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="mx-auto my-1 overflow-hidden"
                >
                  <ExerciseAnimation
                    exerciseId={currentEx.exerciseId}
                    exerciseName={currentEx.exerciseName}
                    size="sm"
                    className="!h-[72px] !w-[106px] !rounded-2xl"
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Rest Countdown OR Weight/Reps Steppers */}
            <AnimatePresence mode="wait" initial={false}>
              {restRemainingSec > 0 ? (
                <motion.div
                  key="rest"
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  className="flex flex-col items-center justify-center gap-2 py-2"
                >
                  <motion.span
                    animate={{ scale: [1, 1.04, 1], opacity: [0.85, 1, 0.85] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                    className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#30d158]"
                  >
                    Descanso
                  </motion.span>
                  <motion.p
                    key={restRemainingSec}
                    initial={{ scale: 0.96, opacity: 0.78 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.16 }}
                    className="tabular-nums text-[48px] font-black leading-none tracking-tight text-[#f5f5f7]"
                  >
                    {formatClock(restRemainingSec)}
                  </motion.p>
                  <div className="flex items-center gap-2 pt-1">
                    <motion.button
                      whileTap={{ scale: 0.9 }}
                      type="button"
                      onClick={() => {
                        triggerHaptic(7);
                        onExtendRest(15);
                      }}
                      className="rounded-full bg-[#1c1c1e] px-3.5 py-1.5 text-[11.5px] font-bold text-white"
                    >
                      +15s
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.9 }}
                      type="button"
                      onClick={() => {
                        triggerHaptic(7);
                        onClearRest();
                      }}
                      className="rounded-full bg-white px-4 py-1.5 text-[11.5px] font-bold text-black"
                    >
                      Saltar
                    </motion.button>
                  </div>
                </motion.div>
              ) : (
                currentSet && (
                  <motion.div
                    key="steppers"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="mx-auto my-1 w-full max-w-[274px] space-y-1.5"
                  >
                    <div className="flex items-center justify-between rounded-full bg-[#141414] p-1">
                      <motion.button
                        whileTap={{ scale: 0.85 }}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          onUpdateSet(exIdx, currentSet.id, {
                            weightKg: Math.max(0, currentSet.weightKg - 2.5),
                          });
                        }}
                        className="flex h-8.5 w-8.5 items-center justify-center rounded-full bg-[#1c1c1e] text-white"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </motion.button>
                      <div className="text-center">
                        <motion.span
                          key={currentSet.weightKg}
                          initial={{ scale: 0.86, opacity: 0.5 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="inline-block tabular-nums text-[19px] font-extrabold text-white"
                        >
                          {currentSet.weightKg}
                        </motion.span>
                        <span className="ml-1 text-[10.5px] font-medium text-[#8e8e93]">
                          kg
                        </span>
                      </div>
                      <motion.button
                        whileTap={{ scale: 0.85 }}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          onUpdateSet(exIdx, currentSet.id, {
                            weightKg: currentSet.weightKg + 2.5,
                          });
                        }}
                        className="flex h-8.5 w-8.5 items-center justify-center rounded-full bg-[#1c1c1e] text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </motion.button>
                    </div>

                    <div className="flex items-center justify-between rounded-full bg-[#141414] p-1">
                      <motion.button
                        whileTap={{ scale: 0.85 }}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          onUpdateSet(exIdx, currentSet.id, {
                            reps: Math.max(1, currentSet.reps - 1),
                          });
                        }}
                        className="flex h-8.5 w-8.5 items-center justify-center rounded-full bg-[#1c1c1e] text-white"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </motion.button>
                      <div className="text-center">
                        <motion.span
                          key={currentSet.reps}
                          initial={{ scale: 0.86, opacity: 0.5 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="inline-block tabular-nums text-[19px] font-extrabold text-white"
                        >
                          {currentSet.reps}
                        </motion.span>
                        <span className="ml-1 text-[10.5px] font-medium text-[#8e8e93]">
                          reps
                        </span>
                      </div>
                      <motion.button
                        whileTap={{ scale: 0.85 }}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          onUpdateSet(exIdx, currentSet.id, {
                            reps: currentSet.reps + 1,
                          });
                        }}
                        className="flex h-8.5 w-8.5 items-center justify-center rounded-full bg-[#1c1c1e] text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </motion.button>
                    </div>

                    <div className="flex gap-1.5">
                      <motion.button
                        whileTap={{ scale: 0.93 }}
                        type="button"
                        onClick={() => {
                          triggerHaptic(20);
                          const res = onToggleSet(exIdx, currentSet.id);
                          if (res.completed && safeSetIdx < currentEx.sets.length - 1) {
                            setSelectedSetIdx(safeSetIdx + 1);
                          }
                        }}
                        className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-[12.5px] font-bold ${
                          currentSet.completed
                            ? "bg-[#30d158]/20 text-[#30d158]"
                            : "bg-white text-black"
                        }`}
                      >
                        <Check className="h-4 w-4" strokeWidth={2.8} />
                        {currentSet.completed ? "Completada" : "Completar"}
                      </motion.button>
                      {currentEx.sets.length > 1 && (
                        <motion.button
                          whileTap={{ scale: 0.88 }}
                          type="button"
                          onClick={() => {
                            onRemoveSet(exIdx, currentSet.id);
                            setSelectedSetIdx(Math.max(0, safeSetIdx - 1));
                          }}
                          aria-label="Quitar serie"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1c1c1e] text-[#e11d48]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </motion.button>
                      )}
                    </div>
                  </motion.div>
                )
              )}
            </AnimatePresence>

            {/* Compact curved bottom controls inside lower circular chord */}
            <div className="mx-auto flex max-w-[238px] items-center justify-center gap-1.5">
              {undoOverload ? (
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={() => {
                    onRestoreSets(undoOverload.exerciseIndex, undoOverload.sets);
                    setUndoOverload(null);
                    notify("Deshecho");
                  }}
                  className="flex h-8 items-center gap-1 rounded-full bg-[#1c1c1e] px-2.5 text-[10px] font-semibold text-[#f59e0b]"
                >
                  <Undo2 className="h-3 w-3" />
                  Deshacer
                </motion.button>
              ) : (
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={() => {
                    const res = onApplyOverload(exIdx);
                    if (res) {
                      setUndoOverload({ exerciseIndex: exIdx, sets: res.previousSets });
                      notify(res.label);
                    }
                  }}
                  className="flex h-8 items-center gap-1 rounded-full bg-[#141414] px-2.5 text-[10px] font-bold text-white"
                >
                  <TrendingUp className="h-3 w-3 text-[#30d158]" />
                  +Carga
                </motion.button>
              )}
              <motion.button
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={handleFinish}
                className="flex h-8 items-center rounded-full bg-white px-3 text-[10.5px] font-bold text-black"
              >
                Terminar
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={() => setOverlay("none")}
                className="flex h-8 items-center rounded-full bg-[#141414] px-2.5 text-[10px] font-semibold text-[#a1a1aa]"
              >
                Salir
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.88 }}
                type="button"
                onClick={() => {
                  onCancelWorkout();
                  setOverlay("none");
                }}
                aria-label="Descartar"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#141414] text-[10.5px] text-[#e11d48]"
              >
                ✕
              </motion.button>
            </div>
          </div>
        </motion.div>
      );
    }

    return null;
  };

  return (
    <div className="flex min-h-[100dvh] select-none items-center justify-center bg-black text-[#f5f5f7]">
      {/* Native full-bleed on round Wear OS screens; crisp circular AMOLED bezel on desktop */}
      <div
        ref={bezelRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
        className="relative h-[min(100vw,100dvh,430px)] w-[min(100vw,100dvh,430px)] overflow-hidden rounded-full border border-white/[0.06] bg-black shadow-[0_0_60px_rgba(0,0,0,0.95)] max-[460px]:h-[100dvh] max-[460px]:w-[100vw] max-[460px]:border-0"
      >
        <AnimatePresence mode="wait">
          {overlay !== "none" ? (
            renderOverlay()
          ) : (
            <motion.div
              key="pager"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative h-full w-full overflow-hidden"
            >
              {/* Top native Wear OS live clock + swipeable page dots (NO bottom bar!) */}
              <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col items-center bg-gradient-to-b from-black via-black/85 to-transparent pt-2 pb-4">
                <span className="tabular-nums text-[11px] font-bold tracking-[0.04em] text-[#e8e8ec]">
                  {clockText}
                </span>
                <div className="pointer-events-auto mt-1 flex items-center gap-1.5">
                  {PAGES.map((p, i) => {
                    const active = i === pageIdx;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-label={p.label}
                        onClick={() => goToPage(i)}
                        className="flex h-3 items-center justify-center px-0.5"
                      >
                        <motion.span
                          animate={{
                            width: active ? 14 : 5,
                            backgroundColor: active
                              ? "#f5f5f7"
                              : "rgba(255,255,255,0.28)",
                          }}
                          transition={{ type: "spring", stiffness: 450, damping: 32 }}
                          className="block h-[4.5px] rounded-full"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3-Screen Horizontal Swipe Carousel with watchOS depth/parallax scaling */}
              <motion.div
                className="flex h-full w-[300%]"
                animate={{
                  x: -pageIdx * bezelWidth + dragOffsetPx,
                }}
                transition={
                  isSwiping
                    ? { type: "tween", duration: 0 }
                    : { type: "spring", stiffness: 360, damping: 34, mass: 0.85 }
                }
              >
                <motion.div
                  animate={{
                    scale: pageIdx === 0 ? 1 : 0.93,
                    opacity: pageIdx === 0 || isSwiping ? 1 : 0.65,
                  }}
                  transition={{ type: "spring", stiffness: 340, damping: 30 }}
                  className="h-full w-1/3 shrink-0 origin-center"
                >
                  <WearRanges
                    muscleStatuses={muscleStatuses}
                    workouts={workouts}
                    bodyWeightKg={profile.bodyWeightKg}
                  />
                </motion.div>

                <motion.div
                  animate={{
                    scale: pageIdx === 1 ? 1 : 0.93,
                    opacity: pageIdx === 1 || isSwiping ? 1 : 0.65,
                  }}
                  transition={{ type: "spring", stiffness: 340, damping: 30 }}
                  className="h-full w-1/3 shrink-0 origin-center"
                >
                  <WearWorkout
                    routines={routines}
                    workouts={workouts}
                    bodyWeightKg={profile.bodyWeightKg}
                    activeWorkout={activeWorkout}
                    muscleStatuses={muscleStatuses}
                    onStartRoutine={(r) => {
                      onStartRoutine(r);
                      setOverlay("workout");
                    }}
                    onResumeActive={() => setOverlay("workout")}
                    onSaveRoutine={(r) => {
                      onSaveRoutine(r);
                      notify(r.id ? "Rutina actualizada" : "Rutina creada");
                    }}
                    onDeleteRoutine={(id) => {
                      onDeleteRoutine(id);
                      notify("Rutina eliminada");
                    }}
                  />
                </motion.div>

                <motion.div
                  animate={{
                    scale: pageIdx === 2 ? 1 : 0.93,
                    opacity: pageIdx === 2 || isSwiping ? 1 : 0.65,
                  }}
                  transition={{ type: "spring", stiffness: 340, damping: 30 }}
                  className="h-full w-1/3 shrink-0 origin-center"
                >
                  <WearProfile
                    profile={profile}
                    workouts={workouts}
                    progressEntries={progressEntries}
                    sync={sync}
                    onUpdateProfile={onUpdateProfile}
                    onDeleteWorkout={onDeleteWorkout}
                    onAddProgressEntry={onAddProgressEntry}
                    onDeleteProgressEntry={onDeleteProgressEntry}
                    onOpenPairing={() => setOverlay("pair")}
                    onNotify={notify}
                  />
                </motion.div>
              </motion.div>

              {/* Soft circular bottom vignette for native AMOLED edge melt */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-9 bg-gradient-to-t from-black via-black/70 to-transparent" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quiet spring toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 440, damping: 28 }}
              className="pointer-events-none absolute inset-x-0 top-9 z-50 flex justify-center"
            >
              <span className="rounded-full bg-white px-3 py-1 text-[10.5px] font-bold text-black shadow-xl">
                {toast}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
