import { motion } from "framer-motion";
import { Dumbbell, Layers, Trophy } from "lucide-react";
import { RankBadge } from "@/components/ranks/RankBadge";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ExerciseAnimation } from "@/components/workout/ExerciseAnimation";
import { MUSCLES, RANK_META } from "@/data/muscles";
import type { Exercise, ExerciseRankSummary } from "@/types/gym";

interface ExerciseDetailSheetProps {
  exercise: Exercise | null;
  rankSummary: ExerciseRankSummary | null;
  onClose: () => void;
}

export function ExerciseDetailSheet({
  exercise,
  rankSummary,
  onClose,
}: ExerciseDetailSheetProps) {
  const rank = rankSummary?.rank ?? "sin_rango";
  const rankMeta = RANK_META[rank];
  const isRanked = rank !== "sin_rango";
  const nextMeta = rankSummary?.nextRank ? RANK_META[rankSummary.nextRank] : null;
  const pct = Math.round(Math.max(0, Math.min(1, rankSummary?.progress ?? 0)) * 100);

  return (
    <BottomSheet
      open={exercise !== null}
      onClose={onClose}
      title={exercise?.name ?? ""}
      maxHeightClass="max-h-[86dvh]"
    >
      {exercise && (
        <div className="space-y-4 pb-2">
          {/* HD 360x360 dark-studio animated preview */}
          <ExerciseAnimation
            exerciseId={exercise.id}
            exerciseName={exercise.name}
            size="lg"
            eager
            className="h-[224px]"
          />

          {/* Protagonist card: User's rank in THIS exercise */}
          <div
            className="relative overflow-hidden rounded-[22px] p-4 ring-1 ring-inset ring-white/[0.08]"
            style={{
              background: isRanked
                ? `radial-gradient(118% 135% at 92% 16%, ${rankMeta.color}36 0%, #19191d 55%, #131316 100%)`
                : "linear-gradient(145deg, #1b1b20 0%, #131316 100%)",
            }}
          >
            {isRanked && (
              <div
                aria-hidden="true"
                className="rank-sheen-sweep pointer-events-none absolute inset-0"
              />
            )}

            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-[0.06em] text-[#a1a1aa] uppercase">
                  Tu rango en este ejercicio
                </p>
                <p
                  className="mt-1 text-[24px] font-extrabold leading-none tracking-[-0.025em] uppercase"
                  style={
                    isRanked
                      ? {
                          background: `linear-gradient(180deg, ${rankMeta.colorTop} 0%, ${rankMeta.color} 100%)`,
                          WebkitBackgroundClip: "text",
                          WebkitTextFillColor: "transparent",
                        }
                      : { color: "#e5e5ea" }
                  }
                >
                  {rankMeta.label}
                </p>
                <p className="mt-1.5 text-[12px] font-medium text-[#a1a1aa]">
                  {nextMeta
                    ? isRanked
                      ? `${pct}% hacia ${nextMeta.label}`
                      : `Registra series para desbloquear ${nextMeta.label}`
                    : "Rango máximo alcanzado"}
                </p>
              </div>

              <RankBadge rank={rank} size={58} animated />
            </div>

            {/* Luminous progress track */}
            <div className="relative z-10 mt-3.5 space-y-1.5">
              <div className="h-2 w-full overflow-hidden rounded-full bg-black/55 ring-1 ring-inset ring-white/[0.06]">
                <motion.div
                  className="relative h-full overflow-hidden rounded-full"
                  style={{
                    background: isRanked
                      ? `linear-gradient(90deg, ${rankMeta.colorBottom} 0%, ${rankMeta.color} 55%, ${rankMeta.colorTop} 100%)`
                      : "linear-gradient(90deg, #52525b 0%, #a1a1aa 100%)",
                  }}
                  initial={{ width: 0 }}
                  animate={{
                    width: `${(rankSummary?.score ?? 0) > 0 ? Math.max(5, pct) : 0}%`,
                  }}
                  transition={{ type: "spring", stiffness: 250, damping: 28 }}
                >
                  {isRanked && (
                    <span
                      aria-hidden="true"
                      className="rank-bar-shimmer absolute inset-y-0 w-1/2"
                    />
                  )}
                </motion.div>
              </div>

              <div className="flex items-center justify-between tabular-nums text-[11px] font-medium text-[#8e8e93]">
                <span>{rankSummary?.score ?? 0} pts</span>
                <span>
                  {rankSummary?.nextThreshold !== null &&
                  rankSummary?.nextThreshold !== undefined
                    ? `Meta: ${rankSummary.nextThreshold} pts`
                    : `Top ${rankMeta.topPercent}%`}
                </span>
              </div>
            </div>

            {/* Personal best & total sets */}
            <div className="relative z-10 mt-3 grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-3">
              <div className="rounded-[14px] bg-black/32 px-3 py-2">
                <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#8e8e93]">
                  <Trophy className="h-3.5 w-3.5 text-[#f59e0b]" />
                  <span>Mejor marca</span>
                </div>
                <p className="mt-0.5 truncate tabular-nums text-[13.5px] font-bold text-white">
                  {rankSummary && rankSummary.bestReps > 0
                    ? rankSummary.bestWeightKg > 0
                      ? `${rankSummary.bestWeightKg} kg × ${rankSummary.bestReps} reps`
                      : `Peso corporal × ${rankSummary.bestReps}`
                    : "Sin marca aún"}
                </p>
              </div>

              <div className="rounded-[14px] bg-black/32 px-3 py-2">
                <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#8e8e93]">
                  <Layers className="h-3.5 w-3.5 text-[#a1a1aa]" />
                  <span>Series totales</span>
                </div>
                <p className="mt-0.5 tabular-nums text-[13.5px] font-bold text-white">
                  {rankSummary?.totalSets ?? 0}
                </p>
              </div>
            </div>
          </div>

          {/* Clean 2-col Muscle & Equipment metadata (no per-exercise rest time!) */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-[16px] bg-[#1c1c1e] px-3.5 py-3">
              <p className="text-[11px] font-medium text-[#8e8e93]">Músculo principal</p>
              <p className="mt-0.5 truncate text-[14.5px] font-bold text-white">
                {MUSCLES[exercise.primaryMuscle].name}
              </p>
            </div>
            <div className="rounded-[16px] bg-[#1c1c1e] px-3.5 py-3">
              <div className="flex items-center gap-1 text-[11px] font-medium text-[#8e8e93]">
                <Dumbbell className="h-3 w-3" />
                <span>Equipo</span>
              </div>
              <p className="mt-0.5 truncate text-[14.5px] font-bold text-white">
                {exercise.equipment}
              </p>
            </div>
          </div>

          {exercise.secondaryMuscles.length > 0 && (
            <p className="text-[13px] text-[#a1a1aa]">
              Secundarios:{" "}
              <span className="text-[#f5f5f7]">
                {exercise.secondaryMuscles.map((m) => MUSCLES[m].name).join(", ")}
              </span>
            </p>
          )}

          {exercise.notes && (
            <p className="rounded-[16px] bg-[#18181c] px-3.5 py-3 text-[13.5px] leading-relaxed text-[#d4d4d8]">
              {exercise.notes}
            </p>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
