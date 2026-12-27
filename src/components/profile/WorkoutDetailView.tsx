import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  BicepsFlexed,
  ChevronLeft,
  Flame,
  MoreHorizontal,
  RotateCcw,
  Share,
  Trash2,
} from "lucide-react";
import { ExerciseAnimation } from "@/components/workout/ExerciseAnimation";
import type { BodyView, WorkoutSession } from "@/types/gym";
import { formatVolumeExact, formatWeight, triggerHaptic } from "@/utils/format";
import { SessionBodyMap, getSessionMuscles } from "./SessionBodyMap";

interface WorkoutDetailViewProps {
  session: WorkoutSession;
  userName: string;
  streakWeeks: number;
  onClose: () => void;
  onDelete: (sessionId: string) => void;
  onNotify: (msg: string) => void;
}

function formatFullSpanishDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function WorkoutDetailView({
  session,
  userName,
  streakWeeks,
  onClose,
  onDelete,
  onNotify,
}: WorkoutDetailViewProps) {
  const muscleInfo = useMemo(() => getSessionMuscles(session), [session]);
  const [showBody, setShowBody] = useState(false);
  const [bodyView, setBodyView] = useState<BodyView>(muscleInfo.defaultView);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const handleShare = async () => {
    triggerHaptic(7);
    const lines = [
      `${session.routineName} — ${formatFullSpanishDate(session.completedAt)}`,
      `${session.durationMinutes}min · ${formatVolumeExact(session.totalVolumeKg)} · ${session.totalSets} series`,
    ];
    try {
      if (navigator.share) {
        await navigator.share({ title: session.routineName, text: lines.join("\n") });
      } else {
        await navigator.clipboard.writeText(lines.join("\n"));
        onNotify("Resumen copiado");
      }
    } catch {
      // User dismissed share
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Detalle de entrenamiento"
      initial={{ x: "100%", opacity: 0.9 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: "100%", opacity: 0.9 }}
      transition={{ type: "spring", stiffness: 360, damping: 34, mass: 0.85 }}
      className="fixed inset-0 z-[70] mx-auto flex w-full max-w-[440px] flex-col bg-black text-[#f5f5f7]"
    >
      {/* Top Bar matching reference screenshot */}
      <header className="relative flex shrink-0 items-center justify-between px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            onClose();
          }}
          aria-label="Volver al perfil"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#141414] text-white transition-colors active:scale-95 hover:bg-[#1c1c1e]"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2} />
        </button>

        <h1 className="text-[18px] font-bold tracking-[-0.02em] text-white">
          Detalle de entrenamiento
        </h1>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              setMenuOpen((v) => !v);
            }}
            aria-label="Más opciones"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#141414] text-white transition-colors active:scale-95 hover:bg-[#1c1c1e]"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setMenuOpen(false)}
                />
                <motion.div
                  initial={{ opacity: 0, scale: 0.94, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: -6 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 z-20 mt-2 w-44 overflow-hidden rounded-[16px] bg-[#1c1c1e] p-1 shadow-xl"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(session.id);
                      onClose();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13.5px] font-medium text-[#ff453a] active:bg-white/[0.06]"
                  >
                    <Trash2 className="h-4 w-4" />
                    Eliminar sesión
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </header>

      {/* Scrollable content */}
      <main
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 pt-2 pb-[max(2rem,env(safe-area-inset-bottom))]"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {/* User & date meta */}
        <div className="space-y-0.5">
          <p className="text-[14.5px] font-medium text-[#e8e8ec]">{userName}</p>
          <p className="text-[13px] text-[#8e8e93]">
            {formatFullSpanishDate(session.completedAt)}
          </p>
        </div>

        {/* Workout Title */}
        <h2 className="mt-2.5 text-[24px] font-extrabold tracking-[-0.025em] text-white">
          {session.routineName}
        </h2>

        {/* 4-column horizontal stats strip (Tiempo | Volumen | Series | Racha) */}
        <div className="mt-4 grid grid-cols-4 gap-2">
          <div>
            <p className="text-[12px] font-medium text-[#8e8e93]">Tiempo</p>
            <p className="mt-0.5 tabular-nums text-[16px] font-bold text-white">
              {session.durationMinutes}min
            </p>
          </div>
          <div>
            <p className="text-[12px] font-medium text-[#8e8e93]">Volumen</p>
            <p className="mt-0.5 tabular-nums text-[16px] font-bold text-white">
              {formatVolumeExact(session.totalVolumeKg)}
            </p>
          </div>
          <div>
            <p className="text-[12px] font-medium text-[#8e8e93]">Series</p>
            <p className="mt-0.5 tabular-nums text-[16px] font-bold text-white">
              {session.totalSets}
            </p>
          </div>
          <div>
            <p className="text-[12px] font-medium text-[#8e8e93]">Racha</p>
            <p className="mt-0.5 flex items-center gap-1 tabular-nums text-[16px] font-bold text-white">
              <Flame className="h-4 w-4 text-[#f59e0b]" fill="#f59e0b" strokeWidth={1.6} />
              {streakWeeks}
            </p>
          </div>
        </div>

        {/* Icon action row (toggle trained body map + share) */}
        <div className="mt-5 flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(7);
              setShowBody((v) => !v);
            }}
            aria-label="Ver músculos trabajados"
            aria-pressed={showBody}
            className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors active:scale-95 ${
              showBody
                ? "bg-[#4f9cff]/20 text-[#4f9cff]"
                : "text-[#f5f5f7] hover:bg-white/[0.08]"
            }`}
          >
            <BicepsFlexed className="h-5.5 w-5.5" strokeWidth={1.7} />
          </button>

          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label="Compartir entrenamiento"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#f5f5f7] transition-colors active:scale-95 hover:bg-white/[0.08]"
          >
            <Share className="h-5 w-5" strokeWidth={1.7} />
          </button>
        </div>

        {/* Optional expandable trained body map */}
        <AnimatePresence initial={false}>
          {showBody && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="relative mt-4 flex flex-col items-center rounded-[18px] bg-[#141414] py-3">
                <button
                  type="button"
                  onClick={() => setBodyView((v) => (v === "front" ? "back" : "front"))}
                  aria-label="Cambiar vista frontal/trasera"
                  className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-[#1c1c1e] text-white active:scale-95"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <SessionBodyMap
                  primaryMuscles={muscleInfo.primary}
                  secondaryMuscles={muscleInfo.secondary}
                  view={bodyView}
                  className="h-[230px] w-full"
                />
                <div className="mt-1 flex items-center gap-4 text-[11.5px] text-[#a1a1aa]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#4f9cff]" />
                    Principal
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#b5d8ff]" />
                    Secundario
                  </span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Ejercicios section matching screenshot exactly */}
        <section className="mt-6 space-y-6">
          <h3 className="text-[14px] font-medium text-[#8e8e93]">Ejercicios</h3>

          {session.exercises.map((ex, idx) => (
            <div key={`${ex.exerciseId}-${idx}`} className="space-y-3">
              {/* Exercise thumbnail + title */}
              <div className="flex items-center gap-3.5">
                <ExerciseAnimation
                  exerciseId={ex.exerciseId}
                  exerciseName={ex.exerciseName}
                  size="sm"
                  className="h-[52px] w-[52px] rounded-xl"
                />
                <h4 className="min-w-0 flex-1 text-[16.5px] font-semibold leading-snug text-[#f5f5f7]">
                  {ex.exerciseName}
                </h4>
              </div>

              {/* Serie | Peso / Reps header */}
              <div className="grid grid-cols-[54px_1fr] items-center text-[12.5px] text-[#8e8e93]">
                <span>Serie</span>
                <span>Peso / Reps</span>
              </div>

              {/* Set rows */}
              <div className="space-y-2">
                {ex.sets.map((s, setIdx) => (
                  <div
                    key={setIdx}
                    className="grid grid-cols-[54px_1fr] items-center"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#1c1c1e] tabular-nums text-[14.5px] font-bold text-white">
                      {setIdx + 1}
                    </span>
                    <span className="tabular-nums text-[15.5px] font-medium text-[#e8e8ec]">
                      {s.weightKg > 0 ? formatWeight(s.weightKg) : "PC"} × {s.reps} reps
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      </main>
    </motion.div>,
    document.body,
  );
}
