import type { BodyView, MuscleId, WorkoutSession } from "@/types/gym";
import { AnatomyFigure, type MuscleFill } from "@/components/body/AnatomyFigure";

interface SessionBodyMapProps {
  primaryMuscles: Set<MuscleId>;
  secondaryMuscles: Set<MuscleId>;
  view: BodyView;
  className?: string;
  /** Use half resolution for small grid thumbnails */
  thumbnail?: boolean;
}

const PRIMARY: MuscleFill = { top: "#6aaeff", bottom: "#2f7de6" };
const SECONDARY: MuscleFill = { top: "#cfe6ff", bottom: "#9cc8f5" };

const BACK_DOMINANT: MuscleId[] = ["espalda", "triceps", "gluteos", "isquiotibiales"];

export function getSessionMuscles(session: WorkoutSession): {
  primary: Set<MuscleId>;
  secondary: Set<MuscleId>;
  defaultView: BodyView;
} {
  const primary = new Set<MuscleId>();
  const secondary = new Set<MuscleId>();
  let backWeight = 0;
  let frontWeight = 0;

  for (const ex of session.exercises) {
    primary.add(ex.primaryMuscle);
    if (BACK_DOMINANT.includes(ex.primaryMuscle)) {
      backWeight += 2;
    } else if (ex.primaryMuscle === "hombros" || ex.primaryMuscle === "gemelos") {
      backWeight += 0.5;
      frontWeight += 0.5;
    } else {
      frontWeight += 2;
    }
    for (const s of ex.secondaryMuscles) {
      if (!primary.has(s)) secondary.add(s);
    }
  }

  for (const p of primary) secondary.delete(p);
  return {
    primary,
    secondary,
    defaultView: backWeight > frontWeight ? "back" : "front",
  };
}

/** Same reference line-art body, highlighting trained muscles in blue. */
export function SessionBodyMap({
  primaryMuscles,
  secondaryMuscles,
  view,
  className = "",
  thumbnail = false,
}: SessionBodyMapProps) {
  const fills: Partial<Record<MuscleId, MuscleFill>> = {};
  for (const m of secondaryMuscles) fills[m] = SECONDARY;
  for (const m of primaryMuscles) fills[m] = PRIMARY;

  return (
    <div className={`flex items-center justify-center ${className}`}>
      <AnatomyFigure
        view={view}
        fills={fills}
        scale={thumbnail ? 2 : 1}
        className="h-full w-auto max-w-full"
        ariaLabel={
          view === "front" ? "Músculos entrenados, vista frontal" : "Músculos entrenados, vista trasera"
        }
      />
    </div>
  );
}
