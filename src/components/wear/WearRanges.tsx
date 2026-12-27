import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  ChevronLeft,
  Flame,
  Info,
  RotateCcw,
} from "lucide-react";
import { BodyMapSvg } from "@/components/body/BodyMapSvg";
import { MuscleMiniIcon, type MiniHighlight } from "@/components/ranks/MuscleMiniIcon";
import { RankBadge } from "@/components/ranks/RankBadge";
import { ExerciseAnimation } from "@/components/workout/ExerciseAnimation";
import {
  MUSCLES,
  RANK_META,
  RANK_ORDER,
  computeExerciseRanksForMuscle,
  computeGlobalRank,
} from "@/data/muscles";
import type {
  BodyView,
  MuscleId,
  MuscleStatus,
  RankTier,
  WorkoutSession,
} from "@/types/gym";
import {
  computeTrainingDayStreak,
  formatRelativeDate,
  formatVolume,
  triggerHaptic,
} from "@/utils/format";

interface WearRangesProps {
  muscleStatuses: Record<MuscleId, MuscleStatus>;
  workouts: WorkoutSession[];
  bodyWeightKg: number;
}

const GROUPS: Array<{
  id: string;
  label: string;
  highlight: MiniHighlight;
  muscles: MuscleId[];
  accent: string;
}> = [
  { id: "pecho", label: "Pecho", highlight: "pecho", muscles: ["pecho"], accent: "#ea580c" },
  { id: "espalda", label: "Espalda", highlight: "espalda", muscles: ["espalda"], accent: "#94a3b8" },
  {
    id: "brazos",
    label: "Brazos",
    highlight: "arms",
    muscles: ["biceps", "triceps", "antebrazos"],
    accent: "#f59e0b",
  },
  {
    id: "piernas",
    label: "Piernas",
    highlight: "legs",
    muscles: ["cuadriceps", "isquiotibiales", "gluteos", "gemelos"],
    accent: "#e11d48",
  },
  { id: "hombros", label: "Hombros", highlight: "hombros", muscles: ["hombros"], accent: "#b45309" },
  { id: "abdomen", label: "Abdomen", highlight: "abdomen", muscles: ["abdomen"], accent: "#fbbf24" },
];

const APPLE_SPRING = { type: "spring" as const, stiffness: 380, damping: 30, mass: 0.8 };

function bestRank(ids: MuscleId[], statuses: Record<MuscleId, MuscleStatus>): RankTier {
  let idx = 0;
  for (const id of ids) {
    const r = RANK_ORDER.indexOf(statuses[id].rank);
    if (r > idx) idx = r;
  }
  return RANK_ORDER[idx];
}

export function WearRanges({
  muscleStatuses,
  workouts,
  bodyWeightKg,
}: WearRangesProps) {
  const [bodyView, setBodyView] = useState<BodyView>("front");
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleId | null>(null);
  const [showScale, setShowScale] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);

  const globalRank = useMemo(() => computeGlobalRank(muscleStatuses), [muscleStatuses]);
  const globalMeta = RANK_META[globalRank.rank];
  const { streakDays } = useMemo(() => computeTrainingDayStreak(workouts), [workouts]);

  const selectedExercises = useMemo(() => {
    if (!selectedMuscle) return [];
    return computeExerciseRanksForMuscle(selectedMuscle, workouts, bodyWeightKg);
  }, [selectedMuscle, workouts, bodyWeightKg]);

  // Global ranks scale
  if (showScale) {
    const reversed = [...RANK_ORDER].reverse().filter((r) => r !== "sin_rango");
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.93, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={APPLE_SPRING}
        className="no-scrollbar h-full overflow-y-auto px-[11%] pt-[12%] pb-[22%]"
      >
        <motion.button
          whileTap={{ scale: 0.9 }}
          type="button"
          onClick={() => {
            triggerHaptic(6);
            setShowScale(false);
          }}
          className="mx-auto mb-2.5 flex items-center gap-1 rounded-full bg-white/[0.1] px-3 py-1 text-[11px] font-semibold text-[#f5f5f7]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Rangos
        </motion.button>

        <p className="text-center text-[12.5px] font-bold tracking-tight text-[#f5f5f7]">
          Escala Global
        </p>

        <div className="mt-2.5 space-y-1.5">
          {reversed.map((tier, idx) => {
            const m = RANK_META[tier];
            const isCurrent = tier === globalRank.rank;
            return (
              <motion.div
                key={tier}
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: Math.min(idx * 0.016, 0.24), ...APPLE_SPRING }}
                className={`flex items-center justify-between rounded-[16px] px-3 py-2 ${
                  isCurrent ? "bg-[#1c1c1e]" : "bg-[#141414]"
                }`}
                style={
                  isCurrent
                    ? { boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.14)" }
                    : undefined
                }
              >
                <div className="flex items-center gap-2">
                  <RankBadge rank={tier} size={20} />
                  <span
                    className="text-[11.5px] font-bold"
                    style={{ color: m.textColor }}
                  >
                    {m.label}
                  </span>
                </div>
                <span className="tabular-nums text-[10px] font-medium text-[#8e8e93]">
                  Top {m.topPercent}%
                </span>
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    );
  }

  // Individual muscle detail screen
  if (selectedMuscle) {
    const status = muscleStatuses[selectedMuscle];
    const meta = RANK_META[status.rank];
    const nextMeta = status.nextRank ? RANK_META[status.nextRank] : null;
    const pct = Math.round(Math.max(0, Math.min(1, status.progress)) * 100);

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={APPLE_SPRING}
        className="no-scrollbar h-full overflow-y-auto px-[11%] pt-[12%] pb-[22%]"
      >
        <motion.button
          whileTap={{ scale: 0.9 }}
          type="button"
          onClick={() => {
            triggerHaptic(6);
            setSelectedMuscle(null);
          }}
          className="mx-auto mb-2 flex items-center gap-1 rounded-full bg-white/[0.1] px-3 py-1 text-[11px] font-semibold text-[#f5f5f7]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Rangos
        </motion.button>

        <div className="relative flex flex-col items-center text-center">
          {/* Breathing radial halo */}
          <motion.div
            animate={{ scale: [1, 1.14, 1], opacity: [0.35, 0.6, 0.35] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
            className="pointer-events-none absolute -top-1 h-16 w-16 rounded-full blur-xl"
            style={{ backgroundColor: meta.color }}
          />
          <motion.div
            initial={{ scale: 0.65, rotate: -10, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 20 }}
            className="relative z-10"
          >
            <RankBadge rank={status.rank} size={48} animated />
          </motion.div>
          <p className="mt-1 text-[14.5px] font-bold tracking-tight text-[#f5f5f7]">
            {MUSCLES[selectedMuscle].name}
          </p>
          <p
            className="text-[10.5px] font-extrabold uppercase tracking-[0.06em]"
            style={{ color: meta.textColor }}
          >
            {meta.label}
          </p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.06, ...APPLE_SPRING }}
          className="mt-2.5 rounded-[18px] bg-[#141414] p-2.5"
        >
          <div className="flex items-center justify-between text-[10px] text-[#a1a1aa]">
            <span>{nextMeta ? `→ ${nextMeta.label}` : "Nivel máximo"}</span>
            <span className="tabular-nums font-bold text-[#f5f5f7]">{pct}%</span>
          </div>
          <div className="relative mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
              className="relative h-full overflow-hidden rounded-full"
              style={{
                background: `linear-gradient(90deg, ${meta.colorBottom}, ${meta.colorTop})`,
              }}
            >
              {/* Soft Apple sheen sweep */}
              <motion.span
                initial={{ x: "-100%" }}
                animate={{ x: "200%" }}
                transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1.6, ease: "easeInOut" }}
                className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent"
              />
            </motion.div>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-center text-[10px]">
            <div className="rounded-xl bg-white/[0.04] py-1">
              <p className="text-[8.5px] text-[#8e8e93]">Último</p>
              <p className="font-semibold text-[#f5f5f7]">
                {formatRelativeDate(status.lastTrainedAt)}
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.04] py-1">
              <p className="text-[8.5px] text-[#8e8e93]">Volumen</p>
              <p className="tabular-nums font-semibold text-[#f5f5f7]">
                {formatVolume(status.totalVolumeKg)}
              </p>
            </div>
          </div>
        </motion.div>

        {selectedExercises.length > 0 && (
          <div className="mt-2.5 space-y-1.5">
            <p className="text-center text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#8e8e93]">
              Mejores ejercicios
            </p>
            {selectedExercises.slice(0, 8).map((ex, i) => {
              const exMeta = RANK_META[ex.rank];
              return (
                <motion.div
                  key={ex.exerciseId}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 + i * 0.03, ...APPLE_SPRING }}
                  className="flex items-center gap-2 rounded-[16px] bg-[#141414] p-1.5"
                >
                  <ExerciseAnimation
                    exerciseId={ex.exerciseId}
                    exerciseName={ex.exerciseName}
                    size="sm"
                    className="!h-8 !w-8 !rounded-lg"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-semibold text-[#f5f5f7]">
                      {ex.exerciseName}
                    </p>
                    <p
                      className="text-[10px] font-bold"
                      style={{ color: exMeta.textColor }}
                    >
                      {exMeta.label} ·{" "}
                      <span className="tabular-nums font-normal text-[#a1a1aa]">
                        {ex.bestWeightKg > 0 ? `${ex.bestWeightKg}kg` : "PC"}×{ex.bestReps}
                      </span>
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </motion.div>
    );
  }

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-[11%] pt-[12%] pb-[22%]">
      {/* Compact Global Rank Hero Pill — luminance elevation, metallic radial tint */}
      <motion.button
        initial={{ opacity: 0, y: -6, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        whileTap={{ scale: 0.95 }}
        transition={APPLE_SPRING}
        type="button"
        onClick={() => {
          triggerHaptic(8);
          setShowScale(true);
        }}
        className="relative mx-auto flex w-full max-w-[244px] items-center justify-between overflow-hidden rounded-[20px] px-3 py-2 text-left"
        style={{
          background:
            globalRank.rank === "sin_rango"
              ? "linear-gradient(135deg, #1c1c1e 0%, #141414 100%)"
              : `radial-gradient(120% 140% at 92% 50%, ${globalMeta.color}30 0%, #141414 64%)`,
          boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.06)",
        }}
      >
        <div className="relative z-10 min-w-0 pr-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-0.5 text-[8.5px] font-bold uppercase tracking-[0.1em] text-[#a1a1aa]">
              Rango <Info className="h-2.5 w-2.5" />
            </span>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[8.5px] font-bold tabular-nums text-[#f59e0b]">
              <Flame className="h-2 w-2" fill="#f59e0b" />
              {streakDays}d
            </span>
          </div>
          <p
            className="mt-0.5 truncate text-[16px] font-extrabold uppercase leading-tight tracking-[-0.02em]"
            style={{
              color: globalRank.rank === "sin_rango" ? "#e5e5ea" : globalMeta.colorTop,
            }}
          >
            {globalMeta.label}
          </p>
          <p className="text-[9.5px] font-medium text-[#a1a1aa]">
            Top <span className="tabular-nums font-bold text-white">{globalRank.topPercent}%</span> más fuerte
          </p>
        </div>

        <div className="relative z-10 shrink-0">
          <RankBadge rank={globalRank.rank} size={38} animated />
        </div>
      </motion.button>

      {/* Full-body 2D Map sized so head-to-feet fits in a SINGLE glance */}
      <div className="relative mt-2 flex items-center justify-center">
        {/* Compact floating flip button on right edge (saves vertical space!) */}
        <motion.button
          whileTap={{ scale: 0.85, rotate: -180 }}
          transition={APPLE_SPRING}
          type="button"
          onClick={() => {
            triggerHaptic(8);
            setBodyView((v) => (v === "front" ? "back" : "front"));
          }}
          aria-label={bodyView === "front" ? "Ver espalda" : "Ver frente"}
          className="absolute top-1 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[#1c1c1e] text-white shadow-md"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </motion.button>

        {/* Subtle label badge on left */}
        <motion.span
          key={bodyView}
          initial={{ opacity: 0, y: -3 }}
          animate={{ opacity: 1, y: 0 }}
          className="pointer-events-none absolute top-2 left-2 rounded-full bg-[#141414] px-2 py-0.5 text-[8.5px] font-semibold uppercase tracking-[0.06em] text-[#a1a1aa]"
        >
          {bodyView === "front" ? "Frente" : "Espalda"}
        </motion.span>

        <div className="w-[122px]" style={{ perspective: 720 }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={bodyView}
              initial={{ opacity: 0.25, rotateY: bodyView === "front" ? -18 : 18, scale: 0.96 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              exit={{ opacity: 0.25, rotateY: bodyView === "front" ? 18 : -18, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="will-change-[transform,opacity]"
            >
              <BodyMapSvg
                view={bodyView}
                statuses={muscleStatuses}
                selectedMuscle={null}
                onSelectMuscle={(id) => {
                  triggerHaptic(9);
                  setSelectedMuscle(id);
                }}
              />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Compact muscle group pills with staggered spring entrance */}
      <div className="mt-1.5 space-y-1.5">
        <p className="text-center text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#8e8e93]">
          Grupos musculares
        </p>
        {GROUPS.map((g, idx) => {
          const rank = bestRank(g.muscles, muscleStatuses);
          const meta = RANK_META[rank];
          const isUnranked = rank === "sin_rango";
          const isOpen = expandedGroup === g.id;
          const multi = g.muscles.length > 1;

          return (
            <motion.div
              key={g.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.04 + idx * 0.03, ...APPLE_SPRING }}
              className="overflow-hidden rounded-[18px]"
              style={{
                background: isUnranked
                  ? "#141414"
                  : `linear-gradient(95deg, ${meta.color}20 0%, #141414 58%)`,
              }}
            >
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => {
                  triggerHaptic(7);
                  if (multi) {
                    setExpandedGroup((prev) => (prev === g.id ? null : g.id));
                  } else {
                    setSelectedMuscle(g.muscles[0]);
                  }
                }}
                className="flex w-full items-center justify-between px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <MuscleMiniIcon
                    highlight={g.highlight}
                    rank={rank}
                    size={24}
                  />
                  <div className="text-left">
                    <p className="text-[12px] font-bold leading-tight text-white">
                      {g.label}
                    </p>
                    <p
                      className="text-[9.5px] font-semibold uppercase tracking-[0.04em]"
                      style={{ color: isUnranked ? "#8e8e93" : meta.textColor }}
                    >
                      {meta.label}
                    </p>
                  </div>
                </div>
                {multi ? (
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-[#8e8e93] transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                ) : (
                  <RankBadge rank={rank} size={20} />
                )}
              </motion.button>

              <AnimatePresence initial={false}>
                {multi && isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-1 overflow-hidden border-t border-white/[0.06] px-2 py-1.5"
                  >
                    {g.muscles.map((mid, subIdx) => {
                      const ms = muscleStatuses[mid];
                      const mm = RANK_META[ms.rank];
                      return (
                        <motion.button
                          key={mid}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: subIdx * 0.03 }}
                          whileTap={{ scale: 0.96 }}
                          type="button"
                          onClick={() => {
                            triggerHaptic(7);
                            setSelectedMuscle(mid);
                          }}
                          className="flex w-full items-center justify-between rounded-2xl bg-white/[0.04] px-2.5 py-1.5 text-[11px]"
                        >
                          <span className="font-medium text-[#e8e8ec]">
                            {MUSCLES[mid].name}
                          </span>
                          <span
                            className="text-[10px] font-bold"
                            style={{ color: mm.textColor }}
                          >
                            {mm.label}
                          </span>
                        </motion.button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
