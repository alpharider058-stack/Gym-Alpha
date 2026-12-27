import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronLeft,
  Eye,
  EyeOff,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { MuscleMiniIcon, type MiniHighlight } from "@/components/ranks/MuscleMiniIcon";
import { RankBadge } from "@/components/ranks/RankBadge";
import { ExerciseAnimation } from "@/components/workout/ExerciseAnimation";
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
  MuscleStatus,
  Routine,
  RoutineExercise,
  WorkoutSession,
} from "@/types/gym";
import { formatRelativeDate, triggerHaptic } from "@/utils/format";

interface WearWorkoutProps {
  routines: Routine[];
  workouts: WorkoutSession[];
  bodyWeightKg: number;
  activeWorkout: ActiveWorkout | null;
  muscleStatuses: Record<MuscleId, MuscleStatus>;
  onStartRoutine: (routine: Routine) => void;
  onResumeActive: () => void;
  onSaveRoutine: (
    routine: Omit<Routine, "id" | "createdAt" | "updatedAt"> & { id?: string },
  ) => void;
  onDeleteRoutine: (id: string) => void;
}

const EQUIPMENTS: Array<"Todo" | Exercise["equipment"]> = [
  "Todo",
  "Máquina",
  "Barra",
  "Mancuernas",
  "Polea",
  "Peso corporal",
];

const APPLE_SPRING = { type: "spring" as const, stiffness: 390, damping: 30, mass: 0.8 };

function getRoutinePrimaryMuscle(routine: Routine): {
  muscleId: MuscleId;
  highlight: MiniHighlight;
  summary: string;
} {
  const counts = new Map<MuscleId, number>();
  for (const item of routine.exercises) {
    const ex = EXERCISE_MAP[item.exerciseId];
    if (!ex) continue;
    counts.set(ex.primaryMuscle, (counts.get(ex.primaryMuscle) ?? 0) + 1);
  }
  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const top = sorted[0]?.[0] ?? "pecho";
  const topLabels = sorted
    .slice(0, 2)
    .map(([m]) => MUSCLES[m].shortName)
    .join(" · ");
  const highlight: MiniHighlight =
    top === "cuadriceps" || top === "isquiotibiales" || top === "gluteos" || top === "gemelos"
      ? "legs"
      : top === "biceps" || top === "triceps" || top === "antebrazos"
        ? "arms"
        : top;
  return {
    muscleId: top,
    highlight,
    summary: topLabels || "Entrenamiento",
  };
}

export function WearWorkout({
  routines,
  workouts,
  bodyWeightKg,
  activeWorkout,
  muscleStatuses,
  onStartRoutine,
  onResumeActive,
  onSaveRoutine,
  onDeleteRoutine,
}: WearWorkoutProps) {
  const [subTab, setSubTab] = useState<"routines" | "exercises">("routines");
  const [expandedRoutineId, setExpandedRoutineId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [muscleFilter, setMuscleFilter] = useState<"all" | MuscleId>("all");
  const [equipFilter, setEquipFilter] = useState<"Todo" | Exercise["equipment"]>("Todo");
  const [previewEx, setPreviewEx] = useState<Exercise | null>(null);
  const [showGifInPreview, setShowGifInPreview] = useState(true);

  const muscleChipsRef = useHorizontalScroll<HTMLDivElement>();
  const equipChipsRef = useHorizontalScroll<HTMLDivElement>();
  const pickerEquipRef = useHorizontalScroll<HTMLDivElement>();

  // Routine editor state (no cover photos)
  const [editing, setEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [nameDraft, setNameDraft] = useState("");
  const [itemsDraft, setItemsDraft] = useState<RoutineExercise[]>([]);
  const [picking, setPicking] = useState(false);

  const exerciseRanksMap = useMemo(
    () => computeAllExerciseRanksMap(workouts, bodyWeightKg),
    [workouts, bodyWeightKg],
  );

  const filteredExercises = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      if (muscleFilter !== "all" && ex.primaryMuscle !== muscleFilter) return false;
      if (equipFilter !== "Todo" && ex.equipment !== equipFilter) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        MUSCLES[ex.primaryMuscle].name.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [query, muscleFilter, equipFilter]);

  const openNewRoutine = () => {
    triggerHaptic(9);
    setEditingId(undefined);
    setNameDraft("Nueva rutina");
    setItemsDraft([]);
    setPicking(false);
    setEditing(true);
  };

  const openEditRoutine = (r: Routine) => {
    triggerHaptic(8);
    setEditingId(r.id);
    setNameDraft(r.name);
    setItemsDraft(r.exercises.map((e) => ({ ...e })));
    setPicking(false);
    setEditing(true);
  };

  const togglePickExercise = (ex: Exercise) => {
    triggerHaptic(7);
    setItemsDraft((prev) => {
      const exists = prev.some((i) => i.exerciseId === ex.id);
      if (exists) return prev.filter((i) => i.exerciseId !== ex.id);
      return [
        ...prev,
        {
          exerciseId: ex.id,
          targetSets: 3,
          targetReps: "10",
          defaultWeightKg: 0,
        },
      ];
    });
  };

  const handleSave = () => {
    if (itemsDraft.length === 0) return;
    triggerHaptic(14);
    onSaveRoutine({
      id: editingId,
      name: nameDraft.trim() || "Rutina",
      exercises: itemsDraft,
      source: "manual",
    });
    setEditing(false);
    setPicking(false);
  };

  // Exercise detail sheet
  if (previewEx) {
    const exRank = exerciseRanksMap[previewEx.id];
    const exMeta = RANK_META[exRank?.rank ?? "sin_rango"];
    const isRanked = exRank && exRank.rank !== "sin_rango";
    const pct = Math.round(Math.max(0, Math.min(1, exRank?.progress ?? 0)) * 100);

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={APPLE_SPRING}
        className="no-scrollbar h-full overflow-y-auto px-[11%] pt-[12%] pb-[22%] text-center"
      >
        <motion.button
          whileTap={{ scale: 0.9 }}
          type="button"
          onClick={() => setPreviewEx(null)}
          className="mx-auto mb-2 flex items-center gap-1 rounded-full bg-white/[0.1] px-3 py-1 text-[11px] font-semibold text-[#f5f5f7]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Ejercicios
        </motion.button>

        <AnimatePresence>
          {showGifInPreview && (
            <motion.div
              initial={{ opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.88 }}
              transition={APPLE_SPRING}
              className="mx-auto w-[124px]"
            >
              <ExerciseAnimation
                exerciseId={previewEx.id}
                exerciseName={previewEx.name}
                size="lg"
                eager
                className="!h-[104px] !rounded-[20px] !p-1"
              />
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          whileTap={{ scale: 0.92 }}
          type="button"
          onClick={() => setShowGifInPreview((v) => !v)}
          className="mx-auto mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#17171d] px-2.5 py-0.5 text-[9.5px] font-medium text-[#a1a1aa]"
        >
          {showGifInPreview ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
          {showGifInPreview ? "Ocultar guía" : "Ver guía"}
        </motion.button>

        <p className="mt-1.5 text-[13.5px] font-bold leading-snug text-[#f5f5f7]">
          {previewEx.name}
        </p>
        <p className="mt-0.5 text-[10.5px] font-medium text-[#8e8e93]">
          {MUSCLES[previewEx.primaryMuscle].name} · {previewEx.equipment}
        </p>

        {/* Compact Watch Rank Card */}
        <div
          className="mt-2 rounded-[18px] p-2.5 text-left ring-1 ring-inset ring-white/[0.08]"
          style={{
            background: isRanked
              ? `radial-gradient(120% 140% at 92% 50%, ${exMeta.color}30 0%, #141418 68%)`
              : "#141418",
          }}
        >
          <div className="flex items-center gap-2">
            <RankBadge rank={exRank?.rank ?? "sin_rango"} size={30} animated />
            <div className="min-w-0 flex-1">
              <p className="text-[8.5px] font-semibold uppercase tracking-[0.08em] text-[#8e8e93]">
                Tu rango
              </p>
              <p
                className="truncate text-[12px] font-extrabold uppercase leading-tight"
                style={{ color: isRanked ? exMeta.colorTop : "#d4d4d8" }}
              >
                {exMeta.label}
              </p>
            </div>
            {exRank && exRank.bestReps > 0 && (
              <span className="shrink-0 rounded-full bg-black/45 px-2 py-0.5 tabular-nums text-[9.5px] font-semibold text-[#e4e4e7]">
                {exRank.bestWeightKg > 0 ? `${exRank.bestWeightKg}kg` : "PC"}×{exRank.bestReps}
              </span>
            )}
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/50">
            <div
              className="h-full rounded-full"
              style={{
                width: `${isRanked ? Math.max(6, pct) : 0}%`,
                background: isRanked
                  ? `linear-gradient(90deg, ${exMeta.colorBottom}, ${exMeta.colorTop})`
                  : "#52525b",
              }}
            />
          </div>
        </div>

        {previewEx.notes && (
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="mt-2 rounded-[18px] border border-white/[0.08] bg-[#131318] p-2.5 text-[10.5px] leading-relaxed text-[#d4d4d8]"
          >
            {previewEx.notes}
          </motion.p>
        )}
      </motion.div>
    );
  }

  // Exercise picker inside routine editor (pinned bottom Listo)
  if (editing && picking) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={APPLE_SPRING}
        className="flex h-full flex-col px-[11%] pt-[12%] pb-[10%]"
      >
        <div className="shrink-0 space-y-1.5 pb-1.5">
          <div className="mx-auto flex max-w-[230px] items-center justify-between">
            <span className="text-[12px] font-bold text-[#f5f5f7]">Elegir ejercicios</span>
            <motion.button
              whileTap={{ scale: 0.88 }}
              type="button"
              onClick={() => setPicking(false)}
              aria-label="Cerrar"
              className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-white/[0.1] text-[#d4d4d8]"
            >
              <X className="h-3.5 w-3.5" />
            </motion.button>
          </div>
          <div className="mx-auto flex max-w-[248px] items-center gap-1.5 rounded-full bg-[#15151b] px-2.5 py-1">
            <Search className="h-3 w-3 text-[#8e8e93]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar…"
              className="min-w-0 flex-1 bg-transparent text-[11px] text-[#f5f5f7] outline-none placeholder:text-[#6e6e73]"
            />
          </div>
          <div
            ref={pickerEquipRef}
            data-no-swipe="true"
            className="no-scrollbar flex gap-1 overflow-x-auto px-1"
          >
            {EQUIPMENTS.map((eq) => (
              <motion.button
                whileTap={{ scale: 0.92 }}
                key={eq}
                type="button"
                onClick={() => setEquipFilter(eq)}
                className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
                  equipFilter === eq
                    ? "bg-[#f5f5f7] text-black"
                    : "bg-[#17171d] text-[#a1a1aa]"
                }`}
              >
                {eq}
              </motion.button>
            ))}
          </div>
        </div>

        <div className="no-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto py-1">
          {filteredExercises.slice(0, 60).map((ex) => {
            const selected = itemsDraft.some((i) => i.exerciseId === ex.id);
            return (
              <motion.button
                whileTap={{ scale: 0.96 }}
                key={ex.id}
                type="button"
                onClick={() => togglePickExercise(ex)}
                className={`flex w-full items-center justify-between rounded-[18px] border px-2.5 py-1.5 text-left transition-colors ${
                  selected
                    ? "border-white/30 bg-[#1e1e27]"
                    : "border-white/[0.06] bg-[#121216]"
                }`}
              >
                <div className="min-w-0 pr-2">
                  <p className="truncate text-[11px] font-semibold text-[#f5f5f7]">
                    {ex.name}
                  </p>
                  <p className="text-[9px] text-[#8e8e93]">
                    {MUSCLES[ex.primaryMuscle].shortName} · {ex.equipment}
                  </p>
                </div>
                <motion.span
                  animate={{ scale: selected ? [1, 1.2, 1] : 1 }}
                  className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border ${
                    selected
                      ? "border-[#30d158] bg-[#30d158] text-black"
                      : "border-white/25"
                  }`}
                >
                  {selected && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                </motion.span>
              </motion.button>
            );
          })}
        </div>

        <motion.button
          whileTap={{ scale: 0.94 }}
          type="button"
          onClick={() => setPicking(false)}
          className="mx-auto mt-1.5 w-full max-w-[186px] shrink-0 rounded-full bg-[#f5f5f7] py-1.5 text-[11.5px] font-bold text-black shadow-lg"
        >
          Listo ({itemsDraft.length})
        </motion.button>
      </motion.div>
    );
  }

  // Routine editor
  if (editing) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={APPLE_SPRING}
        className="flex h-full flex-col px-[11%] pt-[12%] pb-[10%]"
      >
        <div className="mx-auto flex w-full max-w-[230px] shrink-0 items-center justify-between pb-1.5">
          <motion.button
            whileTap={{ scale: 0.88 }}
            type="button"
            onClick={() => setEditing(false)}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.1] text-[#f5f5f7]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </motion.button>
          <span className="text-[12px] font-bold text-[#f5f5f7]">
            {editingId ? "Editar rutina" : "Nueva rutina"}
          </span>
          <motion.button
            whileTap={{ scale: 0.88 }}
            type="button"
            onClick={() => setPicking(true)}
            aria-label="Añadir ejercicios"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#30d158] text-black"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
          </motion.button>
        </div>

        <input
          type="text"
          value={nameDraft}
          onChange={(e) => setNameDraft(e.target.value)}
          placeholder="Nombre de rutina"
          className="mx-auto mb-1.5 w-full max-w-[236px] shrink-0 rounded-full border border-white/[0.12] bg-[#141419] px-3 py-1.5 text-center text-[12px] font-bold text-[#f5f5f7] outline-none focus:border-white/30"
        />

        <div className="no-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto">
          {itemsDraft.length === 0 ? (
            <button
              type="button"
              onClick={() => setPicking(true)}
              className="w-full rounded-[20px] border border-dashed border-white/15 py-5 text-[11px] text-[#8e8e93]"
            >
              Pulsa + para añadir ejercicios
            </button>
          ) : (
            itemsDraft.map((item, idx) => {
              const ex = EXERCISE_MAP[item.exerciseId];
              if (!ex) return null;
              return (
                <div
                  key={`${item.exerciseId}-${idx}`}
                  className="flex items-center justify-between rounded-[18px] border border-white/[0.07] bg-[#131318] px-2.5 py-1.5"
                >
                  <div className="min-w-0 pr-2">
                    <p className="truncate text-[11px] font-semibold text-[#f5f5f7]">
                      {ex.name}
                    </p>
                    <p className="text-[9.5px] text-[#8e8e93]">
                      {item.targetSets}×{item.targetReps}
                      {item.defaultWeightKg > 0 ? ` · ${item.defaultWeightKg}kg` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setItemsDraft((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="p-1 text-[#ff453a]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <motion.button
          whileTap={{ scale: 0.94 }}
          type="button"
          disabled={itemsDraft.length === 0}
          onClick={handleSave}
          className="mx-auto mt-1.5 w-full max-w-[186px] shrink-0 rounded-full bg-[#f5f5f7] py-1.5 text-[11.5px] font-bold text-black disabled:opacity-35"
        >
          Guardar ({itemsDraft.length})
        </motion.button>
      </motion.div>
    );
  }

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-[10.5%] pt-[12%] pb-[22%]">
      {/* Refined floating pill toggle — borderless #141414 + solid white active pill */}
      <div className="mx-auto grid max-w-[190px] grid-cols-2 rounded-full bg-[#141414] p-0.5">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            setSubTab("routines");
          }}
          className={`relative rounded-full py-1 text-[11px] font-bold transition-colors ${
            subTab === "routines" ? "text-black" : "text-[#8e8e93]"
          }`}
        >
          {subTab === "routines" && (
            <motion.span
              layoutId="wearWorkoutPill"
              transition={{ type: "spring", stiffness: 480, damping: 32 }}
              className="absolute inset-0 rounded-full bg-white"
            />
          )}
          <span className="relative z-10">Rutinas</span>
        </button>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            setSubTab("exercises");
          }}
          className={`relative rounded-full py-1 text-[11px] font-bold transition-colors ${
            subTab === "exercises" ? "text-black" : "text-[#8e8e93]"
          }`}
        >
          {subTab === "exercises" && (
            <motion.span
              layoutId="wearWorkoutPill"
              transition={{ type: "spring", stiffness: 480, damping: 32 }}
              className="absolute inset-0 rounded-full bg-white"
            />
          )}
          <span className="relative z-10">Ejercicios</span>
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {subTab === "routines" ? (
          <motion.div
            key="routines"
            initial={{ opacity: 0.25, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0.25, x: 6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="mt-2.5 space-y-2 will-change-[transform,opacity]"
          >
            {activeWorkout && (
              <motion.button
                whileTap={{ scale: 0.95 }}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={APPLE_SPRING}
                type="button"
                onClick={onResumeActive}
                className="relative flex w-full items-center justify-between overflow-hidden rounded-[20px] bg-white px-3.5 py-2 text-left text-black"
              >
                <div className="relative z-10 min-w-0 pr-2">
                  <p className="flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-[0.1em] text-[#141414]/70">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#30d158]" />
                    En curso
                  </p>
                  <p className="truncate text-[13px] font-extrabold leading-tight">
                    {activeWorkout.routineName}
                  </p>
                </div>
                <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black text-[#30d158]">
                  <Zap className="h-4 w-4" fill="currentColor" />
                </span>
              </motion.button>
            )}

            {routines.map((r, idx) => {
              const info = getRoutinePrimaryMuscle(r);
              const mRank = muscleStatuses[info.muscleId]?.rank ?? "sin_rango";
              const meta = RANK_META[mRank];
              const isExpanded = expandedRoutineId === r.id;
              const isHero = idx === 0 && !activeWorkout;
              const coverSrc = r.coverImage || pickRoutineCover(r.exercises);

              if (isHero) {
                return (
                  <motion.div
                    key={r.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={APPLE_SPRING}
                    className="relative overflow-hidden rounded-[20px] bg-[#141414]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        setExpandedRoutineId((prev) => (prev === r.id ? null : r.id));
                      }}
                      className="relative block h-[108px] w-full text-left"
                    >
                      <img
                        src={coverSrc}
                        alt={r.name}
                        className="h-full w-full object-cover object-[50%_20%]"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.45) 55%, rgba(0,0,0,0.08) 100%)",
                        }}
                      />
                      <div className="absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[9px] font-semibold uppercase tracking-[0.06em] text-[#d4d4d8]">
                            Siguiente · {r.exercises.length} ej.
                          </p>
                          <p className="truncate text-[15px] font-extrabold leading-tight tracking-[-0.02em] text-white">
                            {r.name}
                          </p>
                        </div>
                        <span
                          role="button"
                          tabIndex={0}
                          aria-label={`Iniciar ${r.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerHaptic(14);
                            onStartRoutine(r);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              e.stopPropagation();
                              triggerHaptic(14);
                              onStartRoutine(r);
                            }
                          }}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-black transition-transform active:scale-90"
                        >
                          <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                        </span>
                      </div>
                    </button>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                          className="overflow-hidden border-t border-white/[0.06] bg-[#141414] px-3 py-2"
                        >
                          <div className="space-y-1">
                            {r.exercises.slice(0, 4).map((item, i) => {
                              const ex = EXERCISE_MAP[item.exerciseId];
                              return (
                                <p
                                  key={`${item.exerciseId}-${i}`}
                                  className="flex items-center justify-between text-[10px] text-[#c7c7cc]"
                                >
                                  <span className="truncate pr-2">
                                    {ex?.name ?? item.exerciseId}
                                  </span>
                                  <span className="shrink-0 tabular-nums text-[#8e8e93]">
                                    {item.targetSets}×{item.targetReps}
                                  </span>
                                </p>
                              );
                            })}
                          </div>
                          <div className="mt-2 flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditRoutine(r)}
                              className="flex flex-1 items-center justify-center gap-1 rounded-full bg-[#1c1c1e] py-1 text-[10.5px] font-semibold text-white"
                            >
                              <Pencil className="h-3 w-3" /> Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteRoutine(r.id)}
                              className="flex items-center justify-center rounded-full bg-[#e11d48]/18 px-3 py-1 text-[10.5px] font-semibold text-[#fb7185]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              }

              return (
                <motion.div
                  key={r.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.04, ...APPLE_SPRING }}
                  className="overflow-hidden rounded-[18px]"
                  style={{
                    background:
                      mRank === "sin_rango"
                        ? "#141414"
                        : `radial-gradient(110% 130% at 0% 50%, ${meta.color}24 0%, #141414 60%)`,
                  }}
                >
                  <div className="flex items-center gap-2 px-2.5 py-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        setExpandedRoutineId((prev) => (prev === r.id ? null : r.id));
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <MuscleMiniIcon highlight={info.highlight} rank={mRank} size={28} />
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-bold leading-tight tracking-[-0.015em] text-white">
                          {r.name}
                        </p>
                        <p className="truncate text-[9.5px] font-medium text-[#8e8e93]">
                          {info.summary} · {r.exercises.length} ej.
                          {r.lastPerformedAt
                            ? ` · ${formatRelativeDate(r.lastPerformedAt)}`
                            : ""}
                        </p>
                      </div>
                    </button>

                    <motion.button
                      whileTap={{ scale: 0.86 }}
                      type="button"
                      aria-label={`Iniciar ${r.name}`}
                      onClick={() => {
                        triggerHaptic(14);
                        onStartRoutine(r);
                      }}
                      className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full bg-white text-black"
                    >
                      <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                    </motion.button>
                  </div>

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden border-t border-white/[0.06] bg-[#1c1c1e]/70 px-3 py-2"
                      >
                        <div className="space-y-1">
                          {r.exercises.slice(0, 4).map((item, i) => {
                            const ex = EXERCISE_MAP[item.exerciseId];
                            return (
                              <motion.p
                                key={`${item.exerciseId}-${i}`}
                                initial={{ opacity: 0, x: -5 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: i * 0.03 }}
                                className="flex items-center justify-between text-[10px] text-[#c7c7cc]"
                              >
                                <span className="truncate pr-2">
                                  {ex?.name ?? item.exerciseId}
                                </span>
                                <span className="shrink-0 tabular-nums text-[#8e8e93]">
                                  {item.targetSets}×{item.targetReps}
                                </span>
                              </motion.p>
                            );
                          })}
                          {r.exercises.length > 4 && (
                            <p className="text-[9.5px] text-[#8e8e93]">
                              +{r.exercises.length - 4} más
                            </p>
                          )}
                        </div>

                        <div className="mt-2 flex gap-1.5">
                          <motion.button
                            whileTap={{ scale: 0.92 }}
                            type="button"
                            onClick={() => openEditRoutine(r)}
                            className="flex flex-1 items-center justify-center gap-1 rounded-full bg-[#1c1c1e] py-1 text-[10.5px] font-semibold text-white"
                          >
                            <Pencil className="h-3 w-3" /> Editar
                          </motion.button>
                          <motion.button
                            whileTap={{ scale: 0.92 }}
                            type="button"
                            onClick={() => onDeleteRoutine(r.id)}
                            className="flex items-center justify-center rounded-full bg-[#e11d48]/18 px-3 py-1 text-[10.5px] font-semibold text-[#fb7185]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </motion.button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}

            <motion.button
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={openNewRoutine}
              className="mx-auto flex w-full max-w-[172px] items-center justify-center gap-1.5 rounded-full bg-[#141414] py-2 text-[11.5px] font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5 text-[#f59e0b]" strokeWidth={2.5} />
              Nueva rutina
            </motion.button>
          </motion.div>
        ) : (
          <motion.div
            key="exercises"
            initial={{ opacity: 0.25, x: 6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0.25, x: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="mt-2.5 space-y-1.5 will-change-[transform,opacity]"
          >
            <div className="mx-auto flex max-w-[244px] items-center gap-1.5 rounded-full bg-[#141414] px-2.5 py-1">
              <Search className="h-3 w-3 shrink-0 text-[#8e8e93]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Buscar (${EXERCISES.length})…`}
                className="min-w-0 flex-1 bg-transparent text-[11px] text-white outline-none placeholder:text-[#8e8e93]"
              />
            </div>

            <div
              ref={muscleChipsRef}
              data-no-swipe="true"
              className="no-scrollbar flex gap-1 overflow-x-auto px-1 py-0.5"
            >
              <motion.button
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={() => setMuscleFilter("all")}
                className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
                  muscleFilter === "all"
                    ? "bg-white text-black"
                    : "bg-[#141414] text-[#a1a1aa]"
                }`}
              >
                Todos
              </motion.button>
              {MUSCLE_LIST.map((m) => (
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  key={m.id}
                  type="button"
                  onClick={() => setMuscleFilter(m.id)}
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
                    muscleFilter === m.id
                      ? "bg-white text-black"
                      : "bg-[#141414] text-[#a1a1aa]"
                  }`}
                >
                  {m.shortName}
                </motion.button>
              ))}
            </div>

            <div
              ref={equipChipsRef}
              data-no-swipe="true"
              className="no-scrollbar flex gap-1 overflow-x-auto px-1 py-0.5"
            >
              {EQUIPMENTS.map((eq) => (
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  key={eq}
                  type="button"
                  onClick={() => setEquipFilter(eq)}
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
                    equipFilter === eq
                      ? "bg-[#1c1c1e] text-white"
                      : "bg-transparent text-[#8e8e93]"
                  }`}
                >
                  {eq}
                </motion.button>
              ))}
            </div>

            <div className="space-y-1.5">
              {filteredExercises.slice(0, 50).map((ex, i) => {
                const exRank = exerciseRanksMap[ex.id];
                return (
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i * 0.015, 0.16), ...APPLE_SPRING }}
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(7);
                      setPreviewEx(ex);
                    }}
                    className="flex w-full items-center gap-2 rounded-[16px] bg-[#141414] p-1.5 text-left"
                  >
                    <ExerciseAnimation
                      exerciseId={ex.id}
                      exerciseName={ex.name}
                      size="sm"
                      eager
                      className="!h-8 !w-8 !rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold text-[#f5f5f7]">
                        {ex.name}
                      </p>
                      <p className="text-[9.5px] text-[#8e8e93]">
                        {MUSCLES[ex.primaryMuscle].shortName} · {ex.equipment}
                      </p>
                    </div>
                    <RankBadge rank={exRank?.rank ?? "sin_rango"} size={20} />
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
