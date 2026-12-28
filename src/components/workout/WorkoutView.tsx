import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  ChevronRight,
  Clock,
  Dumbbell,
  Layers,
  Pencil,
  Play,
  Plus,
  Scale,
  Search,
  Sparkles,
  Timer,
} from "lucide-react";
import { RankBadge } from "@/components/ranks/RankBadge";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { EXERCISES, EXERCISE_MAP } from "@/data/exercises";
import {
  MUSCLES,
  MUSCLE_LIST,
  RANK_META,
  computeAllExerciseRanksMap,
} from "@/data/muscles";
import { useHorizontalScroll } from "@/hooks/useHorizontalScroll";
import { pickRoutineCover } from "@/store/useGymStore";
import type {
  ActiveWorkout,
  Exercise,
  MuscleId,
  ProgressEntry,
  Routine,
  WorkoutSession,
} from "@/types/gym";
import { formatClock, formatRelativeDate, triggerHaptic } from "@/utils/format";
import { ExerciseAnimation } from "./ExerciseAnimation";
import { ExerciseDetailSheet } from "./ExerciseDetailSheet";
import { RoutineEditorSheet } from "./RoutineEditorSheet";

interface WorkoutViewProps {
  routines: Routine[];
  workouts: WorkoutSession[];
  activeWorkout: ActiveWorkout | null;
  bodyWeightKg: number;
  defaultRestSeconds: number;
  progressEntries: ProgressEntry[];
  onStartRoutine: (routine: Routine) => void;
  onStartFreeWorkout: () => void;
  onResumeActive: () => void;
  onOpenCoach?: () => void;
  onOpenProfile?: () => void;
  onSaveRoutine: (
    routine: Omit<Routine, "id" | "createdAt" | "updatedAt"> & { id?: string },
  ) => void;
  onDeleteRoutine: (routineId: string) => void;
}

export function WorkoutView({
  routines,
  workouts,
  activeWorkout,
  bodyWeightKg,
  defaultRestSeconds,
  progressEntries,
  onStartRoutine,
  onStartFreeWorkout,
  onResumeActive,
  onOpenCoach,
  onOpenProfile,
  onSaveRoutine,
  onDeleteRoutine,
}: WorkoutViewProps) {
  const [segment, setSegment] = useState<"routines" | "exercises">("routines");
  const [search, setSearch] = useState("");
  const [muscleFilter, setMuscleFilter] = useState<MuscleId | "all">("all");
  const [equipmentFilter, setEquipmentFilter] = useState<Exercise["equipment"] | "all">("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<Routine | null>(null);
  const [inspectingRoutine, setInspectingRoutine] = useState<Routine | null>(null);
  const [previewExercise, setPreviewExercise] = useState<Exercise | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const filterScrollRef = useHorizontalScroll<HTMLDivElement>();
  const equipScrollRef = useHorizontalScroll<HTMLDivElement>();

  // Tick while minimized workout has an active rest countdown
  useEffect(() => {
    if (!activeWorkout?.restEndsAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [activeWorkout?.restEndsAt]);

  const minimizedRestRemaining =
    activeWorkout?.restEndsAt && activeWorkout.restEndsAt > now
      ? Math.ceil((activeWorkout.restEndsAt - now) / 1000)
      : null;

  const filteredExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      if (muscleFilter !== "all" && ex.primaryMuscle !== muscleFilter) return false;
      if (equipmentFilter !== "all" && ex.equipment !== equipmentFilter) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q) ||
        MUSCLES[ex.primaryMuscle].name.toLowerCase().includes(q)
      );
    });
  }, [search, muscleFilter, equipmentFilter]);

  const getRoutineMuscles = (routine: Routine): string[] => {
    const set = new Set<string>();
    for (const re of routine.exercises) {
      const ex = EXERCISE_MAP[re.exerciseId];
      if (ex) set.add(MUSCLES[ex.primaryMuscle].name);
    }
    return Array.from(set).slice(0, 4);
  };

  const exerciseRanksMap = useMemo(
    () => computeAllExerciseRanksMap(workouts, bodyWeightKg),
    [workouts, bodyWeightKg],
  );

  const getRoutineStats = (routine: Routine) => {
    const totalSets = routine.exercises.reduce((sum, item) => sum + item.targetSets, 0);
    const estSeconds = routine.exercises.reduce(
      (sum, item) => sum + item.targetSets * (45 + defaultRestSeconds),
      0,
    );
    const estMinutes = Math.max(15, Math.round(estSeconds / 60 / 5) * 5);
    return { totalSets, estMinutes };
  };

  const weightDelta = useMemo(() => {
    if (progressEntries.length < 2) return null;
    const latest = progressEntries[0].weightKg;
    const previous = progressEntries[1].weightKg;
    const diff = Math.round((latest - previous) * 10) / 10;
    return diff;
  }, [progressEntries]);

  const { heroRoutine, secondaryRoutines } = useMemo(() => {
    if (routines.length === 0) {
      return { heroRoutine: null, secondaryRoutines: [] as Routine[] };
    }
    const getLastTime = (r: Routine) => {
      if (!r.lastPerformedAt) return 0;
      const t = new Date(r.lastPerformedAt).getTime();
      return Number.isNaN(t) ? 0 : t;
    };
    let oldestIdx = 0;
    let oldestTime = getLastTime(routines[0]);
    for (let i = 1; i < routines.length; i++) {
      const t = getLastTime(routines[i]);
      if (t < oldestTime) {
        oldestTime = t;
        oldestIdx = i;
      }
    }
    return {
      heroRoutine: routines[oldestIdx],
      secondaryRoutines: routines.filter((_, idx) => idx !== oldestIdx),
    };
  }, [routines]);

  return (
    <div className="flex min-h-[100dvh] flex-col px-4 pt-safe pb-tabbar">
      <header className="space-y-4 pt-1 pb-4">
        <div className="flex items-center justify-between px-0.5">
          <h1 className="text-[30px] font-extrabold leading-tight tracking-[-0.03em] text-white">
            Entrenar
          </h1>

          {segment === "routines" && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setEditingRoutine(null);
                setEditorOpen(true);
              }}
              aria-label="Crear nueva rutina"
              className="flex h-10 items-center gap-1.5 rounded-full bg-[#141414] px-3.5 text-[13.5px] font-semibold text-white transition-colors active:scale-95 hover:bg-[#1c1c1e]"
            >
              <Plus className="h-4 w-4" />
              Nueva
            </button>
          )}
        </div>

        {/* Segmented control iOS style — borderless luminance elevation */}
        <div
          role="tablist"
          aria-label="Secciones de entrenamiento"
          className="native-ui-control relative grid grid-cols-2 rounded-full bg-[#141414] p-1"
        >
          {(
            [
              { id: "routines", label: "Mis Rutinas" },
              { id: "exercises", label: "Ejercicios" },
            ] as const
          ).map((item) => {
            const active = segment === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (!active) {
                    triggerHaptic(7);
                    setSegment(item.id);
                  }
                }}
                className={`relative z-10 min-h-[38px] rounded-full text-[13.5px] font-semibold transition-colors ${
                  active ? "text-black" : "text-[#8e8e93]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="workoutSegmentPill"
                    className="absolute inset-0 -z-10 rounded-full bg-white"
                    transition={{ type: "spring", stiffness: 460, damping: 34 }}
                  />
                )}
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Resume active workout banner with live rest countdown */}
        {activeWorkout && (
          <button
            type="button"
            onClick={onResumeActive}
            className="flex w-full items-center justify-between rounded-[18px] bg-[#30d158]/[0.12] px-4 py-3 text-left transition-transform active:scale-[0.99]"
            style={{ boxShadow: "inset 0 0 0 1px rgba(48,209,88,0.28)" }}
          >
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#30d158]" />
              <div>
                <p className="text-[13.5px] font-bold text-white">
                  Entreno en curso: {activeWorkout.routineName}
                </p>
                {minimizedRestRemaining !== null ? (
                  <p className="mt-0.5 flex items-center gap-1 tabular-nums text-[12px] font-medium text-[#30d158]">
                    <Timer className="h-3.5 w-3.5" />
                    Descanso {formatClock(minimizedRestRemaining)}
                  </p>
                ) : (
                  <p className="text-[12px] font-medium text-[#a1a1aa]">Toca para continuar</p>
                )}
              </div>
            </div>
            <span className="text-[13px] font-bold text-[#30d158]">Abrir</span>
          </button>
        )}
      </header>

      <AnimatePresence mode="wait" initial={false}>
        {segment === "routines" ? (
          <motion.div
            key="routines"
            initial={{ opacity: 0.25, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0.25, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-4 will-change-[transform,opacity]"
          >
            {heroRoutine ? (
              <>
                {/* Hero Routine Card — Full-bleed photography + tap anywhere to inspect full routine */}
                <article
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    triggerHaptic(7);
                    setInspectingRoutine(heroRoutine);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setInspectingRoutine(heroRoutine);
                    }
                  }}
                  className="group relative h-[248px] w-full cursor-pointer overflow-hidden rounded-[20px] bg-[#141414] transition-transform active:scale-[0.99]"
                >
                  <img
                    src={heroRoutine.coverImage || pickRoutineCover(heroRoutine.exercises)}
                    alt={`Rutina principal: ${heroRoutine.name}`}
                    className="h-full w-full object-cover object-[50%_22%] transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.52) 48%, rgba(0,0,0,0.08) 100%)",
                    }}
                  />

                  {/* Top metadata badges */}
                  <div className="absolute inset-x-4 top-3.5 flex items-center justify-between gap-2">
                    <span className="rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold tracking-[0.04em] text-white uppercase backdrop-blur-md">
                      {heroRoutine.source === "ai" ? "Coach IA" : "Siguiente sesión"}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingRoutine(heroRoutine);
                        setEditorOpen(true);
                      }}
                      aria-label={`Editar ${heroRoutine.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-colors active:scale-95 hover:bg-black/75"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Bottom Hero Copy & Solid White CTA */}
                  <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium text-[#d4d4d8]">
                        {getRoutineMuscles(heroRoutine).join(" · ")}
                      </p>
                      <h2 className="mt-1 truncate text-[26px] font-extrabold leading-[1.08] tracking-[-0.025em] text-white">
                        {heroRoutine.name}
                      </h2>
                      <p className="mt-1 tabular-nums text-[12px] font-medium text-[#a1a1aa]">
                        {heroRoutine.exercises.length} ejercicios
                        {heroRoutine.lastPerformedAt
                          ? ` · Última: ${formatRelativeDate(heroRoutine.lastPerformedAt)}`
                          : " · Toca para ver ejercicios"}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onStartRoutine(heroRoutine);
                      }}
                      className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full bg-white px-5 text-[14px] font-bold text-black transition-transform active:scale-95"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Empezar
                    </button>
                  </div>
                </article>

                {/* Compact Quick Actions Row (eliminates dead black space!) */}
                <section aria-label="Accesos rápidos" className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(7);
                      setSegment("exercises");
                    }}
                    className="flex flex-col items-start gap-2 rounded-[16px] bg-[#141414] p-3.5 text-left transition-colors active:scale-[0.97] hover:bg-[#1c1c1e]"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1c1c1e] text-[#f59e0b]">
                      <BookOpen className="h-4 w-4" strokeWidth={1.9} />
                    </span>
                    <div>
                      <p className="text-[13.5px] font-bold tracking-[-0.015em] text-white">
                        Biblioteca
                      </p>
                      <p className="tabular-nums text-[11px] font-medium text-[#8e8e93]">
                        {EXERCISES.length} ejerc.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(7);
                      onOpenCoach?.();
                    }}
                    className="flex flex-col items-start gap-2 rounded-[16px] bg-[#141414] p-3.5 text-left transition-colors active:scale-[0.97] hover:bg-[#1c1c1e]"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1c1c1e] text-[#e11d48]">
                      <Sparkles className="h-4 w-4" strokeWidth={1.9} />
                    </span>
                    <div>
                      <p className="text-[13.5px] font-bold tracking-[-0.015em] text-white">
                        IA
                      </p>
                      <p className="text-[11px] font-medium text-[#8e8e93]">
                        Coach
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(7);
                      onStartFreeWorkout();
                    }}
                    className="flex flex-col items-start gap-2 rounded-[16px] bg-[#141414] p-3.5 text-left transition-colors active:scale-[0.97] hover:bg-[#1c1c1e]"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1c1c1e] text-[#30d158]">
                      <Play className="h-4 w-4 fill-current" />
                    </span>
                    <div>
                      <p className="text-[13.5px] font-bold tracking-[-0.015em] text-white">
                        Libre
                      </p>
                      <p className="text-[11px] font-medium text-[#8e8e93]">
                        1 sola vez
                      </p>
                    </div>
                  </button>
                </section>

                {/* Compact Weight Goal / Tracking Widget */}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(7);
                    onOpenProfile?.();
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-[18px] bg-[#141414] px-4 py-3.5 text-left transition-colors active:scale-[0.985] hover:bg-[#1c1c1e]"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1c1c1e] text-[#f5f5f7]">
                      <Scale className="h-4.5 w-4.5" strokeWidth={1.8} />
                    </span>
                    <div>
                      <p className="text-[12px] font-medium text-[#8e8e93]">
                        Objetivo de peso
                      </p>
                      <div className="mt-0.5 flex items-baseline gap-2">
                        <span className="tabular-nums text-[20px] font-extrabold leading-none tracking-[-0.02em] text-white">
                          {bodyWeightKg} kg
                        </span>
                        {weightDelta !== null ? (
                          <span
                            className="tabular-nums text-[12px] font-semibold"
                            style={{
                              color:
                                weightDelta === 0
                                  ? "#8e8e93"
                                  : weightDelta > 0
                                    ? "#f59e0b"
                                    : "#30d158",
                            }}
                          >
                            {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg
                          </span>
                        ) : (
                          <span className="text-[12px] font-medium text-[#8e8e93]">
                            Ver medidas
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#8e8e93]" />
                </button>

                {/* Secondary Routines List */}
                {secondaryRoutines.length > 0 && (
                  <section className="space-y-2.5 pt-1">
                    <div className="flex items-center justify-between px-0.5">
                      <h2 className="text-[18px] font-bold tracking-[-0.02em] text-white">
                        Más rutinas
                      </h2>
                      <span className="tabular-nums text-[12px] font-medium text-[#8e8e93]">
                        {secondaryRoutines.length}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {secondaryRoutines.map((routine) => {
                        const muscles = getRoutineMuscles(routine);
                        const coverSrc = routine.coverImage || pickRoutineCover(routine.exercises);
                        return (
                          <article
                            key={routine.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              triggerHaptic(7);
                              setInspectingRoutine(routine);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setInspectingRoutine(routine);
                              }
                            }}
                            className="flex cursor-pointer items-center gap-3.5 rounded-[18px] bg-[#141414] p-3 transition-colors active:scale-[0.99] hover:bg-[#1c1c1e]"
                          >
                            <div className="relative h-[68px] w-[68px] shrink-0 overflow-hidden rounded-[14px] bg-[#1c1c1e]">
                              <img
                                src={coverSrc}
                                alt={`Rutina ${routine.name}`}
                                loading="lazy"
                                className="h-full w-full object-cover object-[50%_20%]"
                              />
                              <div
                                aria-hidden="true"
                                className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent"
                              />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <h3 className="truncate text-[16px] font-bold tracking-[-0.015em] text-white">
                                  {routine.name}
                                </h3>
                                {routine.source === "ai" && (
                                  <span className="shrink-0 rounded-full bg-white/[0.1] px-2 py-0.5 text-[10px] font-semibold text-[#e5e5ea]">
                                    IA
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 truncate text-[12px] font-medium text-[#a1a1aa]">
                                {muscles.slice(0, 3).join(", ")} · {routine.exercises.length} ejerc.
                              </p>
                              <p className="mt-0.5 text-[11px] font-medium text-[#8e8e93]">
                                {routine.lastPerformedAt
                                  ? `Última: ${formatRelativeDate(routine.lastPerformedAt)}`
                                  : "Toca para ver detalles"}
                              </p>
                            </div>

                            <div className="flex shrink-0 flex-col items-end gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onStartRoutine(routine);
                                }}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-white px-3.5 text-[12.5px] font-bold text-black transition-transform active:scale-95"
                              >
                                <Play className="h-3 w-3 fill-current" />
                                Iniciar
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingRoutine(routine);
                                  setEditorOpen(true);
                                }}
                                aria-label={`Editar ${routine.name}`}
                                className="px-1 text-[11.5px] font-medium text-[#8e8e93] hover:text-white"
                              >
                                Editar
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                )}
              </>
            ) : (
              <div className="rounded-[20px] bg-[#141414] p-8 text-center">
                <p className="text-[16px] font-bold text-white">Aún no tienes rutinas</p>
                <p className="mt-1 text-[13.5px] font-medium text-[#8e8e93]">
                  Crea una manualmente o pídesela al Coach IA.
                </p>
                <div className="mt-5 flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRoutine(null);
                      setEditorOpen(true);
                    }}
                    className="rounded-full bg-white px-5 py-2.5 text-[14px] font-bold text-black"
                  >
                    Crear rutina
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCoach?.()}
                    className="rounded-full bg-[#1c1c1e] px-5 py-2.5 text-[14px] font-semibold text-white"
                  >
                    Pedir al Coach IA
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="exercises"
            initial={{ opacity: 0.25, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0.25, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-3.5 will-change-[transform,opacity]"
          >
            {/* Instant search (16px font prevents iOS Safari/PWA focus viewport shift) */}
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8e8e93]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar ejercicio o equipo"
                aria-label="Buscar ejercicios"
                className="w-full rounded-[16px] bg-[#141414] py-3 pr-4 pl-10 text-[16px] text-white outline-none focus:bg-[#1c1c1e]"
              />
            </div>

            {/* Horizontal muscle filter (mouse wheel + click-drag enabled) */}
            <div
              ref={filterScrollRef}
              className="no-scrollbar -mx-4 flex cursor-grab gap-2 overflow-x-auto px-4 pb-1 active:cursor-grabbing"
            >
              <button
                type="button"
                onClick={() => setMuscleFilter("all")}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                  muscleFilter === "all"
                    ? "bg-white text-black"
                    : "bg-[#141414] text-[#a1a1aa]"
                }`}
              >
                Todos
              </button>
              {MUSCLE_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMuscleFilter(m.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                    muscleFilter === m.id
                      ? "bg-white text-black"
                      : "bg-[#141414] text-[#a1a1aa]"
                  }`}
                >
                  {m.name}
                </button>
              ))}
            </div>

            {/* Horizontal equipment filter */}
            <div
              ref={equipScrollRef}
              className="no-scrollbar -mx-4 flex cursor-grab gap-1.5 overflow-x-auto px-4 pb-0.5 active:cursor-grabbing"
            >
              {(["all", "Máquina", "Barra", "Mancuernas", "Polea", "Peso corporal"] as const).map(
                (eq) => (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => setEquipmentFilter(eq)}
                    className={`shrink-0 rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                      equipmentFilter === eq
                        ? "bg-[#1c1c1e] text-white"
                        : "bg-transparent text-[#8e8e93] hover:text-[#d4d4d8]"
                    }`}
                  >
                    {eq === "all" ? "Todo equipo" : eq}
                  </button>
                ),
              )}
            </div>

            <p className="text-[12px] font-medium tabular-nums text-[#8e8e93]">
              {filteredExercises.length}{" "}
              {filteredExercises.length === 1 ? "ejercicio" : "ejercicios"}
            </p>

            {/* Animated anatomical exercise catalog */}
            {filteredExercises.length === 0 ? (
              <p className="py-10 text-center text-[14px] font-medium text-[#8e8e93]">
                No hay ejercicios que coincidan con «{search}».
              </p>
            ) : (
              <div className="space-y-3">
                <div className="divide-y divide-white/[0.06] overflow-hidden rounded-[18px] bg-[#141414]">
                  {filteredExercises.map((ex) => {
                    const exRank = exerciseRanksMap[ex.id];
                    const exMeta = RANK_META[exRank?.rank ?? "sin_rango"];
                    const isRanked = exRank && exRank.rank !== "sin_rango";
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          setPreviewExercise(ex);
                        }}
                        className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors active:bg-[#1c1c1e]"
                      >
                        <ExerciseAnimation
                          exerciseId={ex.id}
                          exerciseName={ex.name}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14.5px] font-semibold text-white">
                            {ex.name}
                          </p>
                          <p className="mt-0.5 text-[12px] font-medium text-[#8e8e93]">
                            {MUSCLES[ex.primaryMuscle].name} · {ex.equipment}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className="text-[10.5px] font-bold uppercase tracking-[0.03em]"
                            style={{ color: isRanked ? exMeta.textColor : "#636366" }}
                          >
                            {isRanked ? exMeta.label : "Sin rango"}
                          </span>
                          <RankBadge rank={exRank?.rank ?? "sin_rango"} size={24} />
                        </div>
                      </button>
                    );
                  })}
                </div>

                <p className="text-center text-[11px] text-[#8e8e93]">
                  Animaciones ©{" "}
                  <a
                    href="https://gymvisual.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-white/20 underline-offset-2 hover:text-white"
                  >
                    Gym visual
                  </a>
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Routine Detail Preview Sheet — opens when tapping any routine card */}
      <BottomSheet
        open={inspectingRoutine !== null}
        onClose={() => setInspectingRoutine(null)}
        title={inspectingRoutine?.name ?? ""}
        maxHeightClass="max-h-[88dvh]"
        footer={
          inspectingRoutine ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const target = inspectingRoutine;
                  setInspectingRoutine(null);
                  setEditingRoutine(target);
                  setEditorOpen(true);
                }}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-[#1c1c1e] px-5 text-[14px] font-semibold text-white transition-transform active:scale-[0.98]"
              >
                <Pencil className="h-4 w-4" />
                Editar
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = inspectingRoutine;
                  setInspectingRoutine(null);
                  onStartRoutine(target);
                }}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-white px-5 text-[15px] font-bold text-black transition-transform active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                Empezar rutina
              </button>
            </div>
          ) : undefined
        }
      >
        {inspectingRoutine && (() => {
          const stats = getRoutineStats(inspectingRoutine);
          const muscles = getRoutineMuscles(inspectingRoutine);
          const coverSrc =
            inspectingRoutine.coverImage || pickRoutineCover(inspectingRoutine.exercises);

          return (
            <div className="space-y-4 pb-2">
              {/* Compact Visual Cover + Description */}
              <div className="relative h-[132px] w-full overflow-hidden rounded-[20px] bg-[#18181c] ring-1 ring-inset ring-white/[0.07]">
                <img
                  src={coverSrc}
                  alt={inspectingRoutine.name}
                  className="h-full w-full object-cover object-[50%_24%]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(to top, rgba(12,12,14,0.92) 0%, rgba(12,12,14,0.45) 55%, rgba(12,12,14,0.12) 100%)",
                  }}
                />
                <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    {inspectingRoutine.description && (
                      <p className="line-clamp-2 text-[13px] font-medium text-[#e4e4e7]">
                        {inspectingRoutine.description}
                      </p>
                    )}
                    <p className="mt-1 text-[11.5px] font-medium text-[#a1a1aa]">
                      {inspectingRoutine.lastPerformedAt
                        ? `Última sesión: ${formatRelativeDate(inspectingRoutine.lastPerformedAt)}`
                        : "Todavía sin sesiones registradas"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-black/60 px-2.5 py-1 text-[10.5px] font-semibold tracking-[0.04em] text-white uppercase backdrop-blur-md">
                    {inspectingRoutine.source === "ai" ? "Coach IA" : "Personal"}
                  </span>
                </div>
              </div>

              {/* 3-Stat Overview */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-[16px] bg-[#18181c] px-3 py-2.5 ring-1 ring-inset ring-white/[0.06]">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-[#8e8e93]">
                    <Dumbbell className="h-3.5 w-3.5 text-[#a1a1aa]" />
                    <span>Ejercicios</span>
                  </div>
                  <p className="mt-0.5 tabular-nums text-[16px] font-bold text-white">
                    {inspectingRoutine.exercises.length}
                  </p>
                </div>

                <div className="rounded-[16px] bg-[#18181c] px-3 py-2.5 ring-1 ring-inset ring-white/[0.06]">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-[#8e8e93]">
                    <Layers className="h-3.5 w-3.5 text-[#a1a1aa]" />
                    <span>Series</span>
                  </div>
                  <p className="mt-0.5 tabular-nums text-[16px] font-bold text-white">
                    {stats.totalSets}
                  </p>
                </div>

                <div className="rounded-[16px] bg-[#18181c] px-3 py-2.5 ring-1 ring-inset ring-white/[0.06]">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-[#8e8e93]">
                    <Clock className="h-3.5 w-3.5 text-[#a1a1aa]" />
                    <span>Duración</span>
                  </div>
                  <p className="mt-0.5 tabular-nums text-[16px] font-bold text-white">
                    ~{stats.estMinutes} min
                  </p>
                </div>
              </div>

              {/* Targeted Muscles Pills */}
              {muscles.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {muscles.map((m) => (
                    <span
                      key={m}
                      className="rounded-full bg-white/[0.07] px-3 py-1 text-[11.5px] font-semibold text-[#e4e4e7]"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              )}

              {/* Full Exercise Breakdown List */}
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-[14.5px] font-bold tracking-[-0.015em] text-white">
                    Ejercicios de la rutina
                  </h3>
                  <span className="text-[11.5px] font-medium text-[#8e8e93]">
                    Toca para ver técnica
                  </span>
                </div>

                <div className="divide-y divide-white/[0.06] overflow-hidden rounded-[20px] bg-[#18181c] ring-1 ring-inset ring-white/[0.06]">
                  {inspectingRoutine.exercises.map((item, idx) => {
                    const ex = EXERCISE_MAP[item.exerciseId];
                    if (!ex) return null;
                    const exRank = exerciseRanksMap[ex.id];
                    const exMeta = RANK_META[exRank?.rank ?? "sin_rango"];
                    const isRanked = exRank && exRank.rank !== "sin_rango";
                    return (
                      <button
                        key={`${item.exerciseId}-${idx}`}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          setPreviewExercise(ex);
                        }}
                        className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors active:bg-white/[0.05]"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/[0.07] tabular-nums text-[11.5px] font-bold text-[#a1a1aa]">
                          {idx + 1}
                        </span>
                        <ExerciseAnimation
                          exerciseId={ex.id}
                          exerciseName={ex.name}
                          size="sm"
                          eager
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-semibold text-white">
                            {ex.name}
                          </p>
                          <p className="mt-0.5 text-[12px] font-medium text-[#8e8e93]">
                            {MUSCLES[ex.primaryMuscle].name} · {ex.equipment}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md bg-white/[0.07] px-2 py-0.5 tabular-nums text-[11px] font-semibold text-[#f5f5f7]">
                              {item.targetSets} × {item.targetReps}
                            </span>
                            {item.defaultWeightKg > 0 && (
                              <span className="rounded-md bg-white/[0.05] px-2 py-0.5 tabular-nums text-[11px] font-medium text-[#d4d4d8]">
                                {item.defaultWeightKg} kg
                              </span>
                            )}
                            {isRanked && (
                              <span
                                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.03em]"
                                style={{
                                  backgroundColor: exMeta.badgeBg,
                                  color: exMeta.textColor,
                                }}
                              >
                                {exMeta.label}
                              </span>
                            )}
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#52525b]" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}
      </BottomSheet>

      {/* Exercise Detail & Individual Rank Sheet */}
      <ExerciseDetailSheet
        exercise={previewExercise}
        rankSummary={previewExercise ? (exerciseRanksMap[previewExercise.id] ?? null) : null}
        onClose={() => setPreviewExercise(null)}
      />

      <RoutineEditorSheet
        open={editorOpen}
        initialRoutine={editingRoutine}
        onClose={() => setEditorOpen(false)}
        onSave={onSaveRoutine}
        onDelete={onDeleteRoutine}
      />
    </div>
  );
}
