import { useId } from "react";
import { RANK_META } from "@/data/muscles";
import type { RankTier } from "@/types/gym";

interface RankBadgeProps {
  rank: RankTier;
  size?: number;
  animated?: boolean;
  className?: string;
}

/**
 * Architectural high-craft metallic & crystal vector rank crest.
 * Distinct silhouettes per family (shield / heraldic crest / cut gem / imperial crown),
 * 3D dual-plane bevels, obsidian core contrast, division-tiered wings & pips.
 */
export function RankBadge({
  rank,
  size = 40,
  animated = false,
  className = "",
}: RankBadgeProps) {
  const uid = useId().replace(/:/g, "");
  const meta = RANK_META[rank];
  const isUnranked = meta.family === "sin_rango";
  const isChampion = meta.family === "campeon";
  const isDiamond = meta.family === "diamante";
  const isGemFamily =
    meta.family === "rubi" ||
    meta.family === "esmeralda" ||
    isDiamond ||
    isChampion;
  const isHeraldic = meta.family === "plata" || meta.family === "oro";

  const showTier1Fins = !isUnranked && meta.division === 1 && !isChampion;
  const showTier2Wings = !isUnranked && meta.division === 2 && !isChampion;
  const showTier3Wings = !isUnranked && (meta.division === 3 || isChampion);
  const showCrown = isDiamond || isChampion;

  const gradMain = `rb-m-${uid}`;
  const gradLight = `rb-l-${uid}`;
  const gradDark = `rb-d-${uid}`;
  const gradWing = `rb-w-${uid}`;
  const gradCore = `rb-c-${uid}`;
  const gradGlow = `rb-g-${uid}`;
  const gradGold = `rb-gold-${uid}`;

  // Outer crest polygon based on rank family
  const outerPath = isUnranked
    ? "36,12 56,24 56,48 36,60 16,48 16,24"
    : isChampion
      ? "36,12 55,21 57,38 48,54 36,61 24,54 15,38 17,21"
      : isGemFamily
        ? "36,11 54,23 56,37 36,61 16,37 18,23"
        : isHeraldic
          ? "36,12 56,22 52,44 36,59 20,44 16,22"
          : "36,13 54,23 54,43 36,58 18,43 18,23";

  const corePath = isUnranked
    ? "36,19 49,27 49,45 36,53 23,45 23,27"
    : isChampion
      ? "36,20 48,26 49,38 43,48 36,53 29,48 23,38 24,26"
      : isGemFamily
        ? "36,19 47,27 48,36 36,52 24,36 25,27"
        : isHeraldic
          ? "36,20 48,27 45,42 36,51 27,42 24,27"
          : "36,20 47,27 47,41 36,51 25,41 25,27";

  const divisionCount = isChampion ? 3 : meta.division;
  const pipOffsets =
    divisionCount === 1
      ? [36]
      : divisionCount === 2
        ? [31.5, 40.5]
        : divisionCount === 3
          ? [28.5, 36, 43.5]
          : [];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 72 72"
      fill="none"
      className={`shrink-0 select-none ${animated && !isUnranked ? "overflow-visible" : ""} ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradMain} x1="12" y1="8" x2="60" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={meta.colorTop} />
          <stop offset="48%" stopColor={meta.color} />
          <stop offset="100%" stopColor={meta.colorBottom} />
        </linearGradient>

        <linearGradient id={gradLight} x1="14" y1="12" x2="36" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
          <stop offset="45%" stopColor={meta.colorTop} stopOpacity="0.35" />
          <stop offset="100%" stopColor={meta.color} stopOpacity="0.05" />
        </linearGradient>

        <linearGradient id={gradDark} x1="36" y1="14" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#000000" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.48" />
        </linearGradient>

        <linearGradient id={gradWing} x1="0" y1="18" x2="0" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={meta.colorTop} stopOpacity="0.98" />
          <stop offset="60%" stopColor={meta.color} stopOpacity="0.86" />
          <stop offset="100%" stopColor={meta.colorBottom} stopOpacity="0.65" />
        </linearGradient>

        <linearGradient id={gradCore} x1="36" y1="18" x2="36" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1b1b21" />
          <stop offset="55%" stopColor="#0e0e12" />
          <stop offset="100%" stopColor="#08080a" />
        </linearGradient>

        <radialGradient id={gradGlow} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={meta.colorTop} stopOpacity="0.52" />
          <stop offset="55%" stopColor={meta.color} stopOpacity="0.16" />
          <stop offset="100%" stopColor={meta.color} stopOpacity="0" />
        </radialGradient>

        <linearGradient id={gradGold} x1="22" y1="4" x2="50" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff3b0" />
          <stop offset="50%" stopColor="#f5c542" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>

      {/* Breathing ambient aura on hero / modal badges */}
      {!isUnranked && (
        <circle
          cx="36"
          cy="36"
          r={animated ? 33 : 28}
          fill={`url(#${gradGlow})`}
          className={animated ? "rank-badge-aura" : undefined}
        />
      )}

      {/* Subtle dotted orbital halo for Champion */}
      {isChampion && (
        <circle
          cx="36"
          cy="36"
          r="30.5"
          stroke={meta.colorTop}
          strokeOpacity="0.48"
          strokeWidth="0.9"
          strokeDasharray="2.5 4.5"
          className={animated ? "rank-badge-ring" : undefined}
        />
      )}

      {/* Tier I: Sleek beveled side fins */}
      {showTier1Fins && (
        <g>
          <path
            d="M19 31 L10 27 L12 34 L18 39 Z"
            fill={`url(#${gradWing})`}
            stroke="#ffffff"
            strokeOpacity="0.3"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <path
            d="M53 31 L62 27 L60 34 L54 39 Z"
            fill={`url(#${gradWing})`}
            stroke="#ffffff"
            strokeOpacity="0.3"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Tier II: Dual-feather sculpted metallic wings */}
      {showTier2Wings && (
        <g>
          <path
            d="M20 28 L6 19 L9.5 29 L5.5 32.5 L15 36.5 L11.5 41.5 L21 40.5 Z"
            fill={`url(#${gradWing})`}
            stroke="#ffffff"
            strokeOpacity="0.38"
            strokeWidth="0.75"
            strokeLinejoin="round"
          />
          <path
            d="M18 33 L9.5 30 L17.5 36.5"
            stroke="#0b0b0e"
            strokeOpacity="0.38"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
          <path
            d="M52 28 L66 19 L62.5 29 L66.5 32.5 L57 36.5 L60.5 41.5 L51 40.5 Z"
            fill={`url(#${gradWing})`}
            stroke="#ffffff"
            strokeOpacity="0.38"
            strokeWidth="0.75"
            strokeLinejoin="round"
          />
          <path
            d="M54 33 L62.5 30 L54.5 36.5"
            stroke="#0b0b0e"
            strokeOpacity="0.38"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Tier III / Champion: Triple-feather imperial wings */}
      {showTier3Wings && (
        <g>
          <path
            d="M21 25 L4 13 L8.5 25 L2.5 28 L12.5 34.5 L6 38.5 L16 42 L13 46.5 L23 44.5 Z"
            fill={`url(#${gradWing})`}
            stroke="#ffffff"
            strokeOpacity="0.46"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          <path
            d="M18 28 L8.5 25 L17.5 32.5 M18 35 L11 35.5 L19 40"
            stroke="#0b0b0e"
            strokeOpacity="0.4"
            strokeWidth="0.85"
            strokeLinecap="round"
          />
          <path
            d="M51 25 L68 13 L63.5 25 L69.5 28 L59.5 34.5 L66 38.5 L56 42 L59 46.5 L49 44.5 Z"
            fill={`url(#${gradWing})`}
            stroke="#ffffff"
            strokeOpacity="0.46"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          <path
            d="M54 28 L63.5 25 L54.5 32.5 M54 35 L61 35.5 L53 40"
            stroke="#0b0b0e"
            strokeOpacity="0.4"
            strokeWidth="0.85"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Imperial Crown on Diamante & Campeón */}
      {showCrown && (
        <g>
          <path
            d="M25.5 18 L27 8.5 L32 13.5 L36 6 L40 13.5 L45 8.5 L46.5 18 Z"
            fill={isChampion ? `url(#${gradGold})` : `url(#${gradMain})`}
            stroke="#ffffff"
            strokeOpacity="0.65"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
          <circle
            cx="36"
            cy="12.5"
            r="1.4"
            fill={isChampion ? "#ffffff" : meta.colorTop}
          />
        </g>
      )}

      {/* Outer beveled metal / crystal frame */}
      <polygon
        points={outerPath}
        fill={isUnranked ? "#222226" : `url(#${gradMain})`}
        stroke={isUnranked ? "#48484c" : meta.stroke}
        strokeWidth={isUnranked ? "1.6" : "1.25"}
        strokeLinejoin="round"
      />

      {/* 3D Left-half specular bevel + Right-half shadow plane */}
      {!isUnranked && (
        <>
          <polygon
            points={
              isGemFamily
                ? "36,11 18,23 16,37 36,61 36,36"
                : "36,12 16,22 20,44 36,59 36,36"
            }
            fill={`url(#${gradLight})`}
          />
          <polygon
            points={
              isGemFamily
                ? "36,11 54,23 56,37 36,61 36,36"
                : "36,12 56,22 52,44 36,59 36,36"
            }
            fill={`url(#${gradDark})`}
          />
        </>
      )}

      {/* Deep obsidian inner core for luxury contrast */}
      <polygon
        points={corePath}
        fill={isUnranked ? "#141417" : `url(#${gradCore})`}
        stroke={isUnranked ? "#323236" : meta.colorTop}
        strokeOpacity={isUnranked ? "0.9" : "0.62"}
        strokeWidth="0.95"
        strokeLinejoin="round"
      />

      {/* Inner jewel / forged emblem artwork */}
      {isUnranked ? (
        <path
          d="M36 27 L43 36 L36 45 L29 36 Z"
          fill="#26262b"
          stroke="#52525b"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      ) : isGemFamily ? (
        <g>
          {/* Faceted brilliant-cut center gem */}
          <polygon
            points="36,24 44.5,31.5 41.5,42 30.5,42 27.5,31.5"
            fill={`url(#${gradMain})`}
            stroke={meta.colorTop}
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {/* Crystal refraction facets */}
          <polygon
            points="36,24 40.5,31.5 36,39.5 31.5,31.5"
            fill="#ffffff"
            fillOpacity="0.28"
          />
          <path
            d="M27.5 31.5 L31.5 31.5 M44.5 31.5 L40.5 31.5 M31.5 31.5 L30.5 42 M40.5 31.5 L41.5 42"
            stroke="#ffffff"
            strokeOpacity="0.42"
            strokeWidth="0.7"
          />
          {/* Top specular twinkle */}
          <path
            d="M36 26.2 L37.3 30.2 L41.2 31.5 L37.3 32.8 L36 36.8 L34.7 32.8 L30.8 31.5 L34.7 30.2 Z"
            fill={isChampion ? "#fff7cc" : "#ffffff"}
            fillOpacity={animated ? "0.96" : "0.86"}
            className={animated ? "rank-badge-twinkle" : undefined}
          />
        </g>
      ) : (
        <g>
          {/* Sculpted chevron + polar star for Hierro / Bronce / Plata / Oro */}
          <path
            d="M28.5 32.5 L36 25.5 L43.5 32.5 L40.2 35.4 L36 31.4 L31.8 35.4 Z"
            fill={`url(#${gradMain})`}
            stroke="#ffffff"
            strokeOpacity="0.42"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <path
            d="M36 32.2 L37.4 35.8 L41 37.2 L37.4 38.6 L36 42.2 L34.6 38.6 L31 37.2 L34.6 35.8 Z"
            fill="#ffffff"
            fillOpacity={animated ? "0.95" : "0.88"}
            className={animated ? "rank-badge-twinkle" : undefined}
          />
          {/* Forged corner rivets for Hierro & Bronce */}
          {(meta.family === "hierro" || meta.family === "bronce") && (
            <>
              <circle cx="23.5" cy="27" r="1.2" fill={meta.colorTop} fillOpacity="0.85" />
              <circle cx="48.5" cy="27" r="1.2" fill={meta.colorTop} fillOpacity="0.85" />
            </>
          )}
        </g>
      )}

      {/* Division I / II / III luminous pips embedded at base of crest */}
      {!isUnranked && pipOffsets.length > 0 && (
        <g>
          {pipOffsets.map((cx, i) => (
            <polygon
              key={i}
              points={`${cx},45.2 ${cx + 2},47.2 ${cx},49.2 ${cx - 2},47.2`}
              fill={isChampion ? "#f5c542" : meta.colorTop}
              stroke="#0b0b0e"
              strokeWidth="0.55"
            />
          ))}
        </g>
      )}

      {/* Crisp center spine glint */}
      {!isUnranked && (
        <path
          d="M36 12.5 L36 18.5"
          stroke="#ffffff"
          strokeOpacity="0.7"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
