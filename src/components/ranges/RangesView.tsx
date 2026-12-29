import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  ChevronDown,
  Dumbbell,
  Flame,
  Info,
  RotateCcw,
  Share,
  Trophy,
} from "lucide-react";
import { BodyMapSvg } from "@/components/body/BodyMapSvg";
import { MuscleMiniIcon, type MiniHighlight } from "@/components/ranks/MuscleMiniIcon";
import { RankBadge } from "@/components/ranks/RankBadge";
import { LiquidSegmented } from "@/components/ui/LiquidSegmented";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ExerciseAnimation } from "@/components/workout/ExerciseAnimation";
import { ExerciseDetailSheet } from "@/components/workout/ExerciseDetailSheet";
import { EXERCISE_MAP } from "@/data/exercises";
import {
  MUSCLES,
  RANK_META,
  RANK_ORDER,
  computeExerciseRanksForMuscle,
  computeGlobalRank,
  computeSingleExerciseRank,
} from "@/data/muscles";
import { useHorizontalScroll } from "@/hooks/useHorizontalScroll";
import { preloadExerciseGifs } from "@/services/exerciseMediaCache";
import type {
  BodyView,
  Exercise,
  MuscleId,
  MuscleStatus,
  RankTier,
  WorkoutSession,
} from "@/types/gym";
import { computeWeeklyStreak, formatRelativeDate, triggerHaptic } from "@/utils/format";

interface RangesViewProps {
  muscleStatuses: Record<MuscleId, MuscleStatus>;
  workouts: WorkoutSession[];
  bodyWeightKg: number;
  onNotify: (msg: string) => void;
}

interface RankingGroup {
  id: string;
  label: string;
  highlight: MiniHighlight;
  muscles: MuscleId[];
  expandable: boolean;
  accent: string;
}

const RANKING_GROUPS: RankingGroup[] = [
  {
    id: "brazos",
    label: "Brazos",
    highlight: "arms",
    muscles: ["biceps", "antebrazos", "triceps"],
    expandable: true,
    accent: "#f59e0b",
  },
  {
    id: "piernas",
    label: "Piernas",
    highlight: "legs",
    muscles: ["cuadriceps", "isquiotibiales", "gluteos", "gemelos"],
    expandable: true,
    accent: "#e11d48",
  },
  {
    id: "espalda",
    label: "Espalda",
    highlight: "espalda",
    muscles: ["espalda"],
    expandable: false,
    accent: "#94a3b8",
  },
  {
    id: "pecho",
    label: "Pecho",
    highlight: "pecho",
    muscles: ["pecho"],
    expandable: false,
    accent: "#ea580c",
  },
  {
    id: "hombros",
    label: "Hombros",
    highlight: "hombros",
    muscles: ["hombros"],
    expandable: false,
    accent: "#b45309",
  },
  {
    id: "abdomen",
    label: "Abdominales",
    highlight: "abdomen",
    muscles: ["abdomen"],
    expandable: false,
    accent: "#fbbf24",
  },
];

function getBestRank(ids: MuscleId[], statuses: Record<MuscleId, MuscleStatus>): RankTier {
  let bestIdx = 0;
  for (const id of ids) {
    const idx = RANK_ORDER.indexOf(statuses[id].rank);
    if (idx > bestIdx) bestIdx = idx;
  }
  return RANK_ORDER[bestIdx];
}

/**
 * Renders two sleek symmetric lines orbiting continuously at constant speed
 * around the exact rounded pill perimeter in the active rank's mineral color.
 */
function RankOrbitBorder({
  color,
  highlightColor,
}: {
  color: string;
  highlightColor: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number }>({ w: 396, h: 132 });

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBox((prev) => {
          const nw = Math.round(rect.width);
          const nh = Math.round(rect.height);
          return prev.w === nw && prev.h === nh ? prev : { w: nw, h: nh };
        });
      }
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const inset = 1;
  const rw = Math.max(40, box.w - inset * 2);
  const rh = Math.max(40, box.h - inset * 2);
  const rx = 21;

  return (
    <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
      <svg
        className="h-full w-full overflow-visible"
        viewBox={`0 0 ${box.w} ${box.h}`}
        fill="none"
      >
        {/* Subtle static tinted perimeter track */}
        <rect
          x={inset}
          y={inset}
          width={rw}
          height={rh}
          rx={rx}
          ry={rx}
          stroke={color}
          strokeOpacity={0.22}
          strokeWidth={1.2}
        />

        {/* Soft outer aura following the two orbiting lines */}
        <rect
          x={inset}
          y={inset}
          width={rw}
          height={rh}
          rx={rx}
          ry={rx}
          pathLength={1000}
          stroke={color}
          strokeOpacity={0.45}
          strokeWidth={3.6}
          strokeLinecap="round"
          strokeDasharray="145 355 145 355"
          className="rank-orbit-beam"
          style={{ filter: "blur(2.4px)" }}
        />

        {/* Razor-sharp dual orbiting lines in rank highlight color */}
        <rect
          x={inset}
          y={inset}
          width={rw}
          height={rh}
          rx={rx}
          ry={rx}
          pathLength={1000}
          stroke={highlightColor}
          strokeOpacity={0.96}
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeDasharray="115 385 115 385"
          className="rank-orbit-beam"
        />
      </svg>
    </div>
  );
}

export function RangesView({
  muscleStatuses,
  workouts,
  bodyWeightKg,
  onNotify,
}: RangesViewProps) {
  const [view, setView] = useState<BodyView>("front");
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleId | null>(null);
  const [inspectedExercise, setInspectedExercise] = useState<Exercise | null>(null);
  const [globalSheetOpen, setGlobalSheetOpen] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const exerciseCarouselRef = useHorizontalScroll<HTMLDivElement>();

  const globalRank = useMemo(() => computeGlobalRank(muscleStatuses), [muscleStatuses]);
  const globalMeta = RANK_META[globalRank.rank];
  const { streakWeeks } = useMemo(() => computeWeeklyStreak(workouts), [workouts]);

  const selectedStatus = selectedMuscle ? muscleStatuses[selectedMuscle] : null;
  const selectedRankMeta = selectedStatus ? RANK_META[selectedStatus.rank] : null;

  const selectedExercises = useMemo(() => {
    if (!selectedMuscle) return [];
    return computeExerciseRanksForMuscle(selectedMuscle, workouts, bodyWeightKg);
  }, [selectedMuscle, workouts, bodyWeightKg]);

  // Preload local GIF blobs immediately when a muscle is selected
  useEffect(() => {
    if (selectedExercises.length === 0) return;
    preloadExerciseGifs(selectedExercises.slice(0, 12).map((e) => e.exerciseId));
  }, [selectedExercises]);

  const inspectedExerciseRank = useMemo(() => {
    if (!inspectedExercise) return null;
    const fromSelected = selectedExercises.find((e) => e.exerciseId === inspectedExercise.id);
    if (fromSelected) return fromSelected;
    return computeSingleExerciseRank(inspectedExercise.id, workouts, bodyWeightKg);
  }, [inspectedExercise, selectedExercises, workouts, bodyWeightKg]);

  const orbitColor =
    globalRank.rank === "sin_rango" ? "#71717a" : globalMeta.color;
  const orbitHighlight =
    globalRank.rank === "sin_rango" ? "#d4d4d8" : globalMeta.colorTop;

  const handleShare = async () => {
    triggerHaptic(8);
    const text = `Mi rango en FORMA es ${globalMeta.label.toUpperCase()} — Top ${globalRank.topPercent}% más fuerte.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "FORMA", text });
      } else {
        await navigator.clipboard.writeText(text);
        onNotify("Rango copiado al portapapeles");
      }
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-col px-4 pt-safe pb-tabbar">
      {/* Top Bar */}
      <header className="flex items-center justify-between pt-1 pb-3">
        <span className="text-[30px] font-extrabold tracking-[-0.03em] text-white">
          Rango
        </span>

        <div className="flex items-center gap-1.5 rounded-full bg-[#141414] px-3 py-1.5 text-[13.5px] tabular-nums text-white">
          <Flame className="h-4 w-4 text-[#f59e0b]" fill="#f59e0b" strokeWidth={1.6} />
          <span className="font-bold">{streakWeeks}</span>
        </div>
      </header>

      {/* Global Rank Hero Pill — sculpted metallic sheen, orbiting beams & global progress */}
      <section
        className="relative overflow-hidden rounded-[24px] p-5"
        style={{
          background:
            globalRank.rank === "sin_rango"
              ? "linear-gradient(145deg, #1d1d22 0%, #121215 100%)"
              : `radial-gradient(118% 145% at 92% 48%, ${globalMeta.color}42 0%, rgba(22,22,27,0.96) 54%, #111114 100%)`,
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
        }}
      >
        <RankOrbitBorder color={orbitColor} highlightColor={orbitHighlight} />

        {globalRank.rank !== "sin_rango" && (
          <div
            aria-hidden="true"
            className="rank-sheen-sweep pointer-events-none absolute inset-0 z-10"
          />
        )}

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setGlobalSheetOpen(true);
              }}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.07em] text-[#a1a1aa] uppercase transition-colors hover:text-white"
            >
              <span>RANGO FORMA</span>
              <Info className="h-3.5 w-3.5" />
            </button>

            <h1
              className="mt-1.5 text-[36px] font-extrabold leading-none tracking-[-0.03em] uppercase"
              style={
                globalRank.rank === "sin_rango"
                  ? { color: "#e5e5ea" }
                  : {
                      background: `linear-gradient(180deg, #ffffff 0%, ${globalMeta.colorTop} 36%, ${globalMeta.color} 100%)`,
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                    }
              }
            >
              {globalMeta.label}
            </h1>

            <p className="mt-2 text-[13.5px] font-medium text-[#a1a1aa]">
              Eres parte del{" "}
              <span className="font-bold tabular-nums text-white">
                top {globalRank.topPercent}%
              </span>{" "}
              más fuerte
            </p>
          </div>

          <div className="flex flex-col items-end justify-between gap-1.5">
            <button
              type="button"
              onClick={() => void handleShare()}
              aria-label="Compartir rango"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.08] text-[#d4d4d8] transition-colors hover:bg-white/[0.15] hover:text-white active:scale-95"
            >
              <Share className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
            <RankBadge rank={globalRank.rank} size={64} animated />
          </div>
        </div>

        {/* Integrated global rank progress bar */}
        <div className="relative z-10 mt-3.5 space-y-1.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/55 ring-1 ring-inset ring-white/[0.06]">
            <motion.div
              className="relative h-full overflow-hidden rounded-full"
              style={{
                background:
                  globalRank.rank === "sin_rango"
                    ? "linear-gradient(90deg, #52525b 0%, #a1a1aa 100%)"
                    : `linear-gradient(90deg, ${globalMeta.colorBottom} 0%, ${globalMeta.color} 55%, ${globalMeta.colorTop} 100%)`,
              }}
              initial={{ width: 0 }}
              animate={{
                width: `${globalRank.score > 0 ? Math.max(5, Math.round(globalRank.progress * 100)) : 0}%`,
              }}
              transition={{ type: "spring", stiffness: 120, damping: 24, mass: 1 }}
            >
              {globalRank.rank !== "sin_rango" && (
                <span
                  aria-hidden="true"
                  className="rank-bar-shimmer absolute inset-y-0 w-1/2"
                />
              )}
            </motion.div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-medium tabular-nums text-[#a1a1aa]">
            <span>{globalRank.score} pts</span>
            <span>
              {globalRank.nextRank
                ? `${Math.round(globalRank.progress * 100)}% hacia ${RANK_META[globalRank.nextRank].label}`
                : "Nivel máximo"}
            </span>
          </div>
        </div>
      </section>

      {/* Centerpiece Anatomical Body Map + View Toggle */}
      <section className="relative flex flex-col items-center justify-center py-4">
        <div className="mb-3 flex w-full items-center justify-center px-0.5">
          <LiquidSegmented
            label="Vista del cuerpo"
            itemClass="min-h-[30px] px-3.5 text-[11.5px]"
            items={[{ id: "front", label: "Frontal" }, { id: "back", label: "Trasera" }]}
            value={view}
            onChange={setView}
          />
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            setView((v) => (v === "front" ? "back" : "front"));
          }}
          aria-label={view === "front" ? "Ver vista trasera" : "Ver vista frontal"}
          className="absolute top-14 right-0 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-[#1c1c1e] text-white shadow-lg transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-92"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={2} />
        </button>

        <div
          className="relative mx-auto flex h-[min(500px,60dvh)] w-full max-w-[308px] items-center justify-center"
          style={{ perspective: 1200 }}
        >
          <motion.div
            animate={{
              rotateY: view === "front" ? 0 : 180,
              scale: [1, 0.96, 1],
            }}
            transition={{
              rotateY: { duration: 0.68, ease: [0.22, 1, 0.36, 1] },
              scale: { duration: 0.68, ease: [0.22, 1, 0.36, 1] },
            }}
            className="relative h-full w-full"
            style={{ transformStyle: "preserve-3d" }}
          >
            <motion.div
              className="absolute inset-0 flex items-center justify-center"
              initial={false}
              animate={{ opacity: view === "front" ? 1 : 0 }}
              transition={{ duration: 0.18, delay: view === "front" ? 0.14 : 0.08, ease: "easeOut" }}
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "translateZ(1px)",
                WebkitTransform: "translateZ(1px)",
                pointerEvents: view === "front" ? "auto" : "none",
              }}
              aria-hidden={view !== "front"}
            >
              <BodyMapSvg
                view="front"
                statuses={muscleStatuses}
                selectedMuscle={selectedMuscle}
                onSelectMuscle={(id) => setSelectedMuscle(id)}
              />
            </motion.div>

            <motion.div
              className="absolute inset-0 flex items-center justify-center"
              initial={false}
              animate={{ opacity: view === "back" ? 1 : 0 }}
              transition={{ duration: 0.18, delay: view === "back" ? 0.14 : 0.08, ease: "easeOut" }}
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "rotateY(180deg) translateZ(1px)",
                WebkitTransform: "rotateY(180deg) translateZ(1px)",
                pointerEvents: view === "back" ? "auto" : "none",
              }}
              aria-hidden={view !== "back"}
            >
              <BodyMapSvg
                view="back"
                statuses={muscleStatuses}
                selectedMuscle={selectedMuscle}
                onSelectMuscle={(id) => setSelectedMuscle(id)}
              />
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Rankings Musculares Section */}
      <section className="mt-1 space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-2">
            <h2 className="text-[21px] font-bold tracking-[-0.02em] text-white">
              Rankings Musculares
            </h2>
            <button
              type="button"
              onClick={() => setGlobalSheetOpen(true)}
              aria-label="Ver escala de rangos"
              className="text-[#8e8e93] hover:text-white"
            >
              <Info className="h-4 w-4" />
            </button>
          </div>
          <span className="text-[11.5px] font-medium tabular-nums text-[#8e8e93]">
            {RANKING_GROUPS.length} grupos
          </span>
        </div>

        <div className="space-y-2.5">
          {RANKING_GROUPS.map((group) => {
            const groupRank = getBestRank(group.muscles, muscleStatuses);
            const gMeta = RANK_META[groupRank];
            const isUnranked = groupRank === "sin_rango";
            const trainedCount = group.muscles.filter(
              (m) => muscleStatuses[m].rank !== "sin_rango",
            ).length;
            const isOpen = expandedGroup === group.id;

            const cardBg = isUnranked
              ? "#141414"
              : `linear-gradient(90deg, ${gMeta.color}20 0%, #141414 55%)`;

            if (!group.expandable) {
              const targetMuscle = group.muscles[0];
              const mStatus = muscleStatuses[targetMuscle];
              const mPct = Math.round(Math.max(0, Math.min(1, mStatus.progress)) * 100);
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(7);
                    setSelectedMuscle(targetMuscle);
                  }}
                  className="flex w-full items-center gap-3.5 rounded-[20px] px-3.5 py-3 text-left transition-transform active:scale-[0.985]"
                  style={{
                    background: cardBg,
                    boxShadow:
                      "inset 0 1px 0 rgba(255,255,255,0.07), inset 0 0 0 1px rgba(255,255,255,0.04)",
                  }}
                >
                  <MuscleMiniIcon
                    highlight={group.highlight}
                    rank={groupRank}
                    size={46}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-bold tracking-[-0.015em] text-white">
                      {group.label}
                    </p>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p
                        className="text-[11.5px] font-semibold uppercase tracking-[0.04em]"
                        style={{ color: isUnranked ? "#8e8e93" : gMeta.textColor }}
                      >
                        {gMeta.label}
                      </p>
                      <span className="tabular-nums text-[10.5px] font-medium text-[#8e8e93]">
                        {isUnranked ? "0%" : `${mPct}%`}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-black/50">
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{
                          width: `${isUnranked ? 0 : Math.max(6, mPct)}%`,
                          background: isUnranked
                            ? "#52525b"
                            : `linear-gradient(90deg, ${gMeta.colorBottom}, ${gMeta.colorTop})`,
                        }}
                      />
                    </div>
                  </div>
                  <RankBadge rank={groupRank} size={38} />
                </button>
              );
            }

            const bestMember = group.muscles.reduce((best, id) =>
              muscleStatuses[id].score >= muscleStatuses[best].score ? id : best,
            );
            const gPct = Math.round(
              Math.max(0, Math.min(1, muscleStatuses[bestMember].progress)) * 100,
            );

            return (
              <div key={group.id} className="space-y-2">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => {
                    triggerHaptic(7);
                    setExpandedGroup(isOpen ? null : group.id);
                  }}
                  className="flex w-full items-center gap-3.5 rounded-[20px] px-3.5 py-3 text-left transition-transform active:scale-[0.985]"
                  style={{
                    background: cardBg,
                    boxShadow:
                      "inset 0 1px 0 rgba(255,255,255,0.07), inset 0 0 0 1px rgba(255,255,255,0.04)",
                  }}
                >
                  <MuscleMiniIcon
                    highlight={group.highlight}
                    rank={groupRank}
                    size={46}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-bold tracking-[-0.015em] text-white">
                      {group.label}
                    </p>
                    <p className="mt-0.5 text-[11.5px] font-semibold tracking-[0.04em] text-[#a1a1aa]">
                      <span
                        className="uppercase"
                        style={{ color: isUnranked ? "#8e8e93" : gMeta.textColor }}
                      >
                        {gMeta.label}
                      </span>{" "}
                      <span className="tabular-nums text-[#8e8e93]">
                        · {trainedCount}/{group.muscles.length}
                      </span>
                    </p>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-black/50">
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{
                          width: `${isUnranked ? 0 : Math.max(6, gPct)}%`,
                          background: isUnranked
                            ? "#52525b"
                            : `linear-gradient(90deg, ${gMeta.colorBottom}, ${gMeta.colorTop})`,
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <RankBadge rank={groupRank} size={32} />
                    <ChevronDown
                      className={`h-4 w-4 text-[#a1a1aa] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-1.5 overflow-hidden pl-3"
                    >
                      {group.muscles.map((mId) => {
                        const ms = muscleStatuses[mId];
                        const mMeta = RANK_META[ms.rank];
                        const mUnranked = ms.rank === "sin_rango";
                        const mPct = Math.round(Math.max(0, Math.min(1, ms.progress)) * 100);
                        return (
                          <button
                            key={mId}
                            type="button"
                            onClick={() => {
                              triggerHaptic(7);
                              setSelectedMuscle(mId);
                            }}
                            className="flex w-full items-center gap-3 rounded-[16px] px-3.5 py-2.5 text-left transition-transform active:scale-[0.985]"
                            style={{
                              background: mUnranked
                                ? "#1a1a1e"
                                : `linear-gradient(90deg, ${mMeta.color}1e 0%, #1a1a1e 62%)`,
                              boxShadow:
                                "inset 0 1px 0 rgba(255,255,255,0.05), inset 0 0 0 1px rgba(255,255,255,0.03)",
                            }}
                          >
                            <MuscleMiniIcon
                              highlight={mId}
                              rank={ms.rank}
                              size={42}
                              hex={false}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[15px] font-bold tracking-[-0.015em] text-white">
                                {MUSCLES[mId].name}
                              </p>
                              <div className="mt-0.5 flex items-center justify-between gap-2">
                                <p
                                  className="text-[11px] font-semibold uppercase tracking-[0.04em]"
                                  style={{ color: mUnranked ? "#8e8e93" : mMeta.textColor }}
                                >
                                  {mMeta.label}
                                </p>
                                <span className="tabular-nums text-[10px] text-[#8e8e93]">
                                  {mUnranked ? "0%" : `${mPct}%`}
                                </span>
                              </div>
                              <div className="mt-1 h-0.5 w-full overflow-hidden rounded-full bg-black/50">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${mUnranked ? 0 : Math.max(6, mPct)}%`,
                                    background: mUnranked
                                      ? "#52525b"
                                      : `linear-gradient(90deg, ${mMeta.colorBottom}, ${mMeta.colorTop})`,
                                  }}
                                />
                              </div>
                            </div>
                            <RankBadge rank={ms.rank} size={32} />
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* Rangos Globales Showcase Bottom Sheet */}
      <BottomSheet
        open={globalSheetOpen}
        onClose={() => setGlobalSheetOpen(false)}
        title="Rangos Globales"
        maxHeightClass="max-h-[84dvh]"
      >
        <div className="space-y-2 pb-3">
          {[...RANK_ORDER]
            .filter((r) => r !== "sin_rango")
            .reverse()
            .map((tier) => {
              const meta = RANK_META[tier];
              const isCurrent = tier === globalRank.rank;
              return (
                <div
                  key={tier}
                  className="relative flex items-center justify-between gap-3 overflow-hidden rounded-[18px] px-3.5 py-2.5"
                  style={{
                    background: isCurrent
                      ? `radial-gradient(120% 150% at 96% 50%, ${meta.color}36 0%, #1c1c21 62%)`
                      : "#18181c",
                    boxShadow: isCurrent
                      ? `inset 0 0 0 1px ${meta.color}88`
                      : "inset 0 0 0 1px rgba(255,255,255,0.04)",
                  }}
                >
                  {isCurrent && (
                    <div
                      aria-hidden="true"
                      className="rank-sheen-sweep pointer-events-none absolute inset-0"
                    />
                  )}
                  <div className="relative z-10 flex items-center gap-3">
                    <RankBadge rank={tier} size={42} animated={isCurrent} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="text-[15px] font-bold tracking-[-0.015em]"
                          style={{ color: isCurrent ? meta.colorTop : "#f5f5f7" }}
                        >
                          {meta.label}
                        </span>
                        {isCurrent && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[9.5px] font-extrabold tracking-[0.06em] uppercase text-black"
                            style={{ backgroundColor: meta.colorTop }}
                          >
                            Tu rango
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 tabular-nums text-[11.5px] font-medium text-[#8e8e93]">
                        Desde {meta.minScore} pts
                      </p>
                    </div>
                  </div>
                  <span
                    className="relative z-10 rounded-full px-2.5 py-1 tabular-nums text-[11.5px] font-bold"
                    style={{
                      backgroundColor: isCurrent ? `${meta.color}28` : "rgba(255,255,255,0.05)",
                      color: isCurrent ? meta.colorTop : "#a1a1aa",
                    }}
                  >
                    Top {meta.topPercent}%
                  </span>
                </div>
              );
            })}
        </div>
      </BottomSheet>

      {/* Redesigned Muscle Detail Bottom Sheet — sits ABOVE TabBar, zero scroll jump, dark local GIFs */}
      <BottomSheet
        open={selectedMuscle !== null}
        onClose={() => setSelectedMuscle(null)}
        title={selectedMuscle ? MUSCLES[selectedMuscle].name : ""}
        maxHeightClass="max-h-[86dvh]"
      >
        {selectedMuscle && selectedStatus && selectedRankMeta && (
          <div className="space-y-5 pb-2">
            {/* Hero Muscle Status Card */}
            <div
              className="relative overflow-hidden rounded-[22px] p-4 ring-1 ring-inset ring-white/[0.07]"
              style={{
                background:
                  selectedStatus.rank === "sin_rango"
                    ? "linear-gradient(145deg, #1b1b1e 0%, #151518 100%)"
                    : `radial-gradient(120% 135% at 96% 14%, ${selectedRankMeta.color}32 0%, #19191c 56%, #141417 100%)`,
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <MuscleMiniIcon
                    highlight={selectedMuscle}
                    rank={selectedStatus.rank}
                    size={48}
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold tracking-[0.05em] text-[#8e8e93] uppercase">
                      Nivel muscular
                    </p>
                    <p
                      className="mt-0.5 text-[21px] font-extrabold leading-tight tracking-[-0.02em]"
                      style={{
                        color:
                          selectedStatus.rank === "sin_rango"
                            ? "#e5e5ea"
                            : selectedRankMeta.textColor,
                      }}
                    >
                      {selectedRankMeta.label}
                    </p>
                    <p className="mt-0.5 text-[12px] font-medium text-[#a1a1aa]">
                      {selectedStatus.nextRank
                        ? `${Math.round(selectedStatus.progress * 100)}% hacia ${RANK_META[selectedStatus.nextRank].label}`
                        : "Rango máximo alcanzado"}
                    </p>
                  </div>
                </div>

                <RankBadge rank={selectedStatus.rank} size={56} animated />
              </div>

              {/* Luminous progress track */}
              <div className="mt-4 space-y-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-black/50 ring-1 ring-inset ring-white/[0.05]">
                  <motion.div
                    className="h-full rounded-full"
                    style={{
                      background:
                        selectedStatus.rank === "sin_rango"
                          ? "linear-gradient(90deg, #52525b 0%, #a1a1aa 100%)"
                          : `linear-gradient(90deg, ${selectedRankMeta.color} 0%, ${selectedRankMeta.colorTop} 100%)`,
                    }}
                    initial={{ width: 0 }}
                    animate={{
                      width: `${Math.max(selectedStatus.score > 0 ? 5 : 0, Math.round(selectedStatus.progress * 100))}%`,
                    }}
                    transition={{ type: "spring", stiffness: 260, damping: 28 }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-medium tabular-nums text-[#8e8e93]">
                  <span>{selectedStatus.score} pts</span>
                  <span>
                    {selectedStatus.nextThreshold !== null
                      ? `Meta: ${selectedStatus.nextThreshold} pts`
                      : `Top ${selectedRankMeta.topPercent}%`}
                  </span>
                </div>
              </div>

              {/* 3-stat quick overview */}
              <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-3">
                <div className="rounded-[13px] bg-black/30 px-2.5 py-2">
                  <div className="flex items-center gap-1 text-[10.5px] font-medium text-[#8e8e93]">
                    <Trophy className="h-3 w-3 text-[#f59e0b]" />
                    <span>Mejor serie</span>
                  </div>
                  <p className="mt-0.5 truncate tabular-nums text-[12.5px] font-bold text-white">
                    {selectedStatus.bestSetWeightKg > 0
                      ? `${selectedStatus.bestSetWeightKg}kg × ${selectedStatus.bestSetReps}`
                      : selectedStatus.totalSets > 0
                        ? "Peso corp."
                        : "—"}
                  </p>
                </div>

                <div className="rounded-[13px] bg-black/30 px-2.5 py-2">
                  <div className="flex items-center gap-1 text-[10.5px] font-medium text-[#8e8e93]">
                    <Dumbbell className="h-3 w-3 text-[#a1a1aa]" />
                    <span>Series</span>
                  </div>
                  <p className="mt-0.5 tabular-nums text-[12.5px] font-bold text-white">
                    {selectedStatus.totalSets}
                  </p>
                </div>

                <div className="rounded-[13px] bg-black/30 px-2.5 py-2">
                  <div className="flex items-center gap-1 text-[10.5px] font-medium text-[#8e8e93]">
                    <Calendar className="h-3 w-3 text-[#a1a1aa]" />
                    <span>Último</span>
                  </div>
                  <p className="mt-0.5 truncate text-[12.5px] font-bold text-white">
                    {selectedStatus.lastTrainedAt
                      ? formatRelativeDate(selectedStatus.lastTrainedAt)
                      : "Sin datos"}
                  </p>
                </div>
              </div>
            </div>

            {/* Rangos de tus ejercicios — dark matte cards, local GIFs, full 2-line titles & tap to inspect */}
            <div className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h3 className="text-[15.5px] font-bold tracking-[-0.015em] text-white">
                  Rangos de tus ejercicios
                </h3>
                <span className="tabular-nums text-[11.5px] font-medium text-[#8e8e93]">
                  {Math.min(12, selectedExercises.length)} ejercicios
                </span>
              </div>

              <div
                ref={exerciseCarouselRef}
                className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 cursor-grab gap-3 overflow-x-auto px-5 pb-1 active:cursor-grabbing"
              >
                {selectedExercises.slice(0, 12).map((ex) => {
                  const exMeta = RANK_META[ex.rank];
                  const isTrained = ex.rank !== "sin_rango";
                  const fullEx = EXERCISE_MAP[ex.exerciseId] ?? null;

                  return (
                    <button
                      key={ex.exerciseId}
                      type="button"
                      onClick={() => {
                        if (fullEx) {
                          triggerHaptic(6);
                          setInspectedExercise(fullEx);
                        }
                      }}
                      className="group relative flex w-[160px] shrink-0 snap-start flex-col overflow-hidden rounded-[20px] bg-[#18181c] text-left ring-1 ring-inset ring-white/[0.07] transition-transform active:scale-[0.98]"
                    >
                      <div className="relative w-full bg-[#161619]">
                        <ExerciseAnimation
                          exerciseId={ex.exerciseId}
                          exerciseName={ex.exerciseName}
                          size="md"
                          eager
                          className="h-[136px] rounded-none ring-0"
                        />
                        <div className="pointer-events-none absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 backdrop-blur-md ring-1 ring-white/[0.08]">
                          <RankBadge rank={ex.rank} size={20} />
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col justify-between border-t border-white/[0.05] px-3 py-2.5">
                        <p className="line-clamp-2 min-h-[33px] text-[13px] font-semibold leading-[1.28] tracking-[-0.01em] text-[#f5f5f7]">
                          {ex.exerciseName}
                        </p>

                        <div className="mt-2 flex items-center justify-between gap-1.5">
                          <span
                            className="truncate text-[11px] font-bold uppercase tracking-[0.03em]"
                            style={{
                              color: isTrained ? exMeta.textColor : "#8e8e93",
                            }}
                          >
                            {exMeta.label}
                          </span>

                          {ex.bestReps > 0 && (
                            <span className="shrink-0 rounded-md bg-white/[0.06] px-1.5 py-0.5 tabular-nums text-[10.5px] font-semibold text-[#d4d4d8]">
                              {ex.bestWeightKg > 0 ? `${ex.bestWeightKg}kg` : "PC"}×{ex.bestReps}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </BottomSheet>

      {/* Secondary Exercise Detail & Individual Rank Sheet when tapping a card inside Muscle Sheet */}
      <ExerciseDetailSheet
        exercise={inspectedExercise}
        rankSummary={inspectedExerciseRank}
        onClose={() => setInspectedExercise(null)}
      />
    </div>
  );
}
