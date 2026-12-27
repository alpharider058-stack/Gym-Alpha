import { RANK_META } from "@/data/muscles";
import type { MuscleId, RankTier } from "@/types/gym";

export type MiniHighlight =
  | "arms"
  | "legs"
  | MuscleId;

interface MuscleMiniIconProps {
  highlight: MiniHighlight;
  rank: RankTier;
  size?: number;
  hex?: boolean;
  accentColor?: string;
}

/**
 * Compact Symmetry-style hexagonal/circular mini anatomy badge
 * highlighting the target muscle or group in its exact rank color
 * (or a refined group accent tint when unranked so rows stay distinct).
 */
export function MuscleMiniIcon({
  highlight,
  rank,
  size = 44,
  hex = true,
  accentColor,
}: MuscleMiniIconProps) {
  const meta = RANK_META[rank];
  const isUnranked = rank === "sin_rango";
  const hi = isUnranked ? (accentColor ?? "#8e8e93") : meta.colorTop;
  const body = isUnranked ? "#3a3a3c" : "#444448";
  const frameBg = isUnranked
    ? accentColor
      ? `${accentColor}1a`
      : "#1c1c1e"
    : meta.badgeBg;
  const frameStroke = isUnranked
    ? accentColor
      ? `${accentColor}66`
      : "rgba(255,255,255,0.08)"
    : `${meta.color}b8`;
  const isLegs =
    highlight === "legs" ||
    highlight === "cuadriceps" ||
    highlight === "isquiotibiales" ||
    highlight === "gluteos" ||
    highlight === "gemelos";
  const isBack =
    highlight === "espalda" ||
    highlight === "triceps" ||
    highlight === "gluteos" ||
    highlight === "isquiotibiales";

  const on = (key: MiniHighlight | MiniHighlight[]) => {
    const arr = Array.isArray(key) ? key : [key];
    return arr.includes(highlight) ? hi : body;
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 56 56"
      fill="none"
      className="shrink-0"
      aria-hidden="true"
    >
      {hex ? (
        <polygon
          points="28,3 50,15.5 50,40.5 28,53 6,40.5 6,15.5"
          fill={frameBg}
          stroke={frameStroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      ) : (
        <circle
          cx="28"
          cy="28"
          r="24"
          fill={frameBg}
          stroke={frameStroke}
          strokeWidth="1.5"
        />
      )}

      {isLegs ? (
        <g stroke="#0d0d10" strokeWidth="1" strokeLinejoin="round">
          {/* Waist */}
          <path d="M18 11 L38 11 L36 18 L20 18 Z" fill={highlight === "gluteos" ? hi : body} />
          {/* Left thigh */}
          <path
            d="M19 18 L27 18 L25 34 L20 34 Z"
            fill={on(["legs", "cuadriceps", "isquiotibiales"])}
          />
          {/* Right thigh */}
          <path
            d="M29 18 L37 18 L36 34 L31 34 Z"
            fill={on(["legs", "cuadriceps", "isquiotibiales"])}
          />
          {/* Left calf */}
          <path d="M20 35 L25 35 L24 47 L21 47 Z" fill={on(["legs", "gemelos"])} />
          {/* Right calf */}
          <path d="M31 35 L36 35 L35 47 L32 47 Z" fill={on(["legs", "gemelos"])} />
        </g>
      ) : (
        <g stroke="#0d0d10" strokeWidth="1" strokeLinejoin="round">
          {/* Neck */}
          <rect x="24.5" y="10" width="7" height="5" rx="1.5" fill={body} />
          {/* Shoulders */}
          <path d="M14 16 C17 14 21 15 21 18 L18 22 L12 21 Z" fill={on("hombros")} />
          <path d="M42 16 C39 14 35 15 35 18 L38 22 L44 21 Z" fill={on("hombros")} />
          {/* Upper Arms */}
          <path
            d="M12 22 L17 23 L15 32 L11 31 Z"
            fill={on(isBack ? ["arms", "triceps"] : ["arms", "biceps"])}
          />
          <path
            d="M44 22 L39 23 L41 32 L45 31 Z"
            fill={on(isBack ? ["arms", "triceps"] : ["arms", "biceps"])}
          />
          {/* Forearms */}
          <path d="M11 32 L15 33 L13 42 L9 41 Z" fill={on(["arms", "antebrazos"])} />
          <path d="M45 32 L41 33 L43 42 L47 41 Z" fill={on(["arms", "antebrazos"])} />
          {/* Torso */}
          {isBack ? (
            <>
              <path d="M21 16 L35 16 L33 27 L23 27 Z" fill={on("espalda")} />
              <path d="M18 22 L23 27 L22 36 L19 36 Z" fill={on("espalda")} />
              <path d="M38 22 L33 27 L34 36 L37 36 Z" fill={on("espalda")} />
              <path d="M23 28 L33 28 L32 41 L24 41 Z" fill={body} />
            </>
          ) : (
            <>
              <path d="M20 17 L27.5 17 L27.5 25 L19 25 Z" fill={on("pecho")} />
              <path d="M28.5 17 L36 17 L37 25 L28.5 25 Z" fill={on("pecho")} />
              <path d="M22 26 L34 26 L32 42 L24 42 Z" fill={on("abdomen")} />
            </>
          )}
        </g>
      )}
    </svg>
  );
}
