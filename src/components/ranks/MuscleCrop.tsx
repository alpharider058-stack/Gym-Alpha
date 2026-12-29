import { AnatomyFigure, ANATOMY_HEIGHT, ANATOMY_WIDTH } from "@/components/body/AnatomyFigure";
import type { MuscleId } from "@/types/gym";

// [view, centre x, centre y, side] in anatomy-figure pixels
const CROPS: Record<MuscleId, ["front" | "back", number, number, number]> = {
  pecho: ["front", 287, 266, 250],
  espalda: ["back", 249, 330, 400],
  hombros: ["front", 285, 254, 370],
  biceps: ["front", 145, 346, 140],
  triceps: ["back", 100, 348, 160],
  antebrazos: ["front", 105, 446, 175],
  abdomen: ["front", 287, 443, 310],
  cuadriceps: ["front", 287, 702, 410],
  isquiotibiales: ["back", 248, 706, 290],
  gluteos: ["back", 250, 565, 220],
  gemelos: ["back", 248, 947, 320],
};

const BLUE = { top: "#4fb0ff", bottom: "#0a6cff" };

export function MuscleCrop({ muscle, size = 40 }: { muscle: MuscleId; size?: number }) {
  const [view, cx, cy, side] = CROPS[muscle];
  const k = size / side;
  return (
    <div
      aria-hidden="true"
      className="relative shrink-0 overflow-hidden rounded-[12px] bg-[#2c2c32]"
      style={{ width: size, height: size }}
    >
      <div
        className="absolute"
        style={{
          width: ANATOMY_WIDTH * k,
          height: ANATOMY_HEIGHT * k,
          left: size / 2 - cx * k,
          top: size / 2 - cy * k,
        }}
      >
        <AnatomyFigure view={view} fills={{ [muscle]: BLUE }} scale={2} />
      </div>
    </div>
  );
}
