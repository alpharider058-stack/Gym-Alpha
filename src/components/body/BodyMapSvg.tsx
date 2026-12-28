import { useMemo } from "react";
import { MUSCLES, RANK_META } from "@/data/muscles";
import type { BodyView, MuscleId, MuscleStatus } from "@/types/gym";
import { triggerHaptic } from "@/utils/format";
import { AnatomyFigure, ANATOMY_MUSCLE_IDS, type MuscleFill } from "./AnatomyFigure";

interface BodyMapSvgProps {
  view: BodyView;
  statuses: Record<MuscleId, MuscleStatus>;
  selectedMuscle: MuscleId | null;
  onSelectMuscle: (muscle: MuscleId) => void;
}

const FRONT_MUSCLES: MuscleId[] = [
  "hombros", "pecho", "biceps", "antebrazos", "abdomen", "cuadriceps", "gemelos", "espalda",
];
const BACK_MUSCLES: MuscleId[] = [
  "espalda", "hombros", "triceps", "antebrazos", "gluteos", "isquiotibiales", "gemelos",
];

/** Rank-colored body map using the exact per-rank colors and reference line-art. */
export function BodyMapSvg({ view, statuses, selectedMuscle, onSelectMuscle }: BodyMapSvgProps) {
  const fills = useMemo(() => {
    const out: Partial<Record<MuscleId, MuscleFill>> = {};
    for (const id of ANATOMY_MUSCLE_IDS) {
      const rank = statuses[id]?.rank ?? "sin_rango";
      if (rank === "sin_rango") continue;
      const meta = RANK_META[rank];
      out[id] = { top: meta.colorTop, bottom: meta.colorBottom };
    }
    return out;
  }, [statuses]);

  const select = (id: MuscleId) => {
    triggerHaptic(8);
    onSelectMuscle(id);
  };

  const visible = view === "front" ? FRONT_MUSCLES : BACK_MUSCLES;

  return (
    <div className="relative mx-auto flex w-full items-center justify-center">
      <AnatomyFigure
        view={view}
        fills={fills}
        highlighted={selectedMuscle}
        onPointerSelect={select}
        className="h-[min(500px,60dvh)] w-auto"
        ariaLabel={
          view === "front"
            ? "Mapa anatómico frontal de rangos musculares"
            : "Mapa anatómico trasero de rangos musculares"
        }
      />
      {/* Keyboard / screen reader access to each muscle */}
      <div className="sr-only">
        {visible.map((id) => (
          <button key={id} type="button" onClick={() => select(id)}>
            {MUSCLES[id].name}, rango {RANK_META[statuses[id].rank].label}
          </button>
        ))}
      </div>
    </div>
  );
}
