import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Award, Check, Clock, Dumbbell, Layers } from "lucide-react";
import { RankBadge } from "@/components/ranks/RankBadge";
import { MUSCLES, RANK_META } from "@/data/muscles";
import type { WorkoutFinishSummary } from "@/types/gym";
import { formatVolume } from "@/utils/format";

interface WorkoutSummaryModalProps {
  summary: WorkoutFinishSummary | null;
  onViewRanks: () => void;
  onClose: () => void;
}

export function WorkoutSummaryModal({
  summary,
  onViewRanks,
  onClose,
}: WorkoutSummaryModalProps) {
  return (
    <AnimatePresence>
      {summary && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Resumen del entrenamiento"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] mx-auto flex w-full max-w-[440px] flex-col bg-black px-5 pt-[max(1.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[#f5f5f7]"
        >
          {/* Top check badge */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y pb-6">
            <motion.div
              initial={{ scale: 0.72, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 380, damping: 24 }}
              className="mx-auto mt-2 flex h-14 w-14 items-center justify-center rounded-full bg-[#30d158]/15 text-[#30d158] ring-1 ring-[#30d158]/30"
            >
              <Check className="h-7 w-7" strokeWidth={2.4} />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
              className="mt-4 text-center"
            >
              <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#f5f5f7]">
                Sesión completada
              </h1>
              <p className="mt-1 text-[14px] text-[#8e8e93]">{summary.session.routineName}</p>
            </motion.div>

            {/* Compact stats row — borderless #141414 elevation */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.14 }}
              className="mt-6 grid grid-cols-3 gap-2.5"
            >
              <div className="rounded-[18px] bg-[#141414] p-3.5 text-center">
                <Clock className="mx-auto h-4 w-4 text-[#8e8e93]" />
                <p className="mt-2 tabular-nums text-[18px] font-extrabold tracking-[-0.02em] text-white">
                  {summary.session.durationMinutes} min
                </p>
                <p className="text-[11px] font-medium text-[#8e8e93]">Duración</p>
              </div>
              <div className="rounded-[18px] bg-[#141414] p-3.5 text-center">
                <Dumbbell className="mx-auto h-4 w-4 text-[#8e8e93]" />
                <p className="mt-2 tabular-nums text-[18px] font-extrabold tracking-[-0.02em] text-white">
                  {formatVolume(summary.session.totalVolumeKg)}
                </p>
                <p className="text-[11px] font-medium text-[#8e8e93]">Volumen</p>
              </div>
              <div className="rounded-[18px] bg-[#141414] p-3.5 text-center">
                <Layers className="mx-auto h-4 w-4 text-[#8e8e93]" />
                <p className="mt-2 tabular-nums text-[18px] font-extrabold tracking-[-0.02em] text-white">
                  {summary.session.totalSets}
                </p>
                <p className="text-[11px] font-medium text-[#8e8e93]">Series</p>
              </div>
            </motion.div>

            {/* New Rank Ups (animated!) */}
            {summary.rankUpgrades.length > 0 && (
              <motion.section
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.24 }}
                className="mt-6 space-y-2.5"
              >
                <div className="flex items-center gap-2 text-[14px] font-semibold text-[#f5f5f7]">
                  <Award className="h-4.5 w-4.5 text-[#c59b43]" />
                  Nuevos rangos conseguidos
                </div>

                {summary.rankUpgrades.map((up, i) => {
                  const fromMeta = RANK_META[up.fromRank];
                  const toMeta = RANK_META[up.toRank];
                  return (
                    <motion.div
                      key={up.muscleId}
                      initial={{ opacity: 0, scale: 0.92, y: 12 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{
                        delay: 0.3 + i * 0.12,
                        type: "spring",
                        stiffness: 340,
                        damping: 22,
                      }}
                      className="flex items-center justify-between rounded-2xl border px-4 py-3.5"
                      style={{
                        borderColor: `${toMeta.color}55`,
                        backgroundColor: toMeta.badgeBg,
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <RankBadge rank={up.toRank} size={42} animated />
                        <div>
                          <p className="text-[15px] font-semibold text-[#f5f5f7]">
                            {MUSCLES[up.muscleId].name}
                          </p>
                          <p className="mt-0.5 text-[12px] text-[#a1a1aa]">
                            Subida de rango
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-[13px] font-semibold">
                        <span style={{ color: fromMeta.textColor }}>{fromMeta.label}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#a1a1aa]" />
                        <motion.span
                          initial={{ scale: 0.7 }}
                          animate={{ scale: 1 }}
                          transition={{
                            delay: 0.42 + i * 0.12,
                            type: "spring",
                            stiffness: 420,
                            damping: 16,
                          }}
                          className="rounded-full px-2.5 py-0.5"
                          style={{
                            backgroundColor: toMeta.color,
                            color: "#000000",
                          }}
                        >
                          {toMeta.label}
                        </motion.span>
                      </div>
                    </motion.div>
                  );
                })}
              </motion.section>
            )}

            {/* Trained Muscles Progress */}
            <motion.section
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: summary.rankUpgrades.length > 0 ? 0.38 : 0.22 }}
              className="mt-6 space-y-3"
            >
              <h2 className="text-[14px] font-semibold text-[#f5f5f7]">
                Progreso en esta sesión
              </h2>
              <div className="space-y-3 rounded-[18px] bg-[#141414] p-4">
                {summary.trainedMuscles.slice(0, 6).map((m, idx) => {
                  const meta = RANK_META[m.rank];
                  return (
                    <div key={m.muscleId} className="space-y-1.5">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-medium text-[#e8e8ec]">
                          {MUSCLES[m.muscleId].name}
                          {m.upgraded && (
                            <span className="ml-1.5 text-[11px] font-semibold text-[#30d158]">
                              ↑ Nuevo rango
                            </span>
                          )}
                        </span>
                        <span
                          className="tabular-nums text-[12px] font-medium"
                          style={{ color: meta.textColor }}
                        >
                          {meta.label} · {Math.round(m.newProgress * 100)}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ backgroundColor: meta.color }}
                          initial={{
                            width: `${m.upgraded ? 0 : Math.round(m.oldProgress * 100)}%`,
                          }}
                          animate={{ width: `${Math.round(m.newProgress * 100)}%` }}
                          transition={{
                            delay: 0.28 + idx * 0.08,
                            duration: 0.65,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.section>
          </div>

          {/* Footer CTAs */}
          <div className="shrink-0 space-y-2.5 pt-2">
            <button
              type="button"
              onClick={onViewRanks}
              className="w-full rounded-full bg-white py-3.5 text-[15px] font-bold text-black transition-transform active:scale-[0.98]"
            >
              Ver mis rangos
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-full py-2.5 text-[14px] font-medium text-[#a1a1aa] active:bg-white/[0.04]"
            >
              Cerrar
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
