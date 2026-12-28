import { useLayoutEffect, useRef, useState } from "react";
import type { BodyView, MuscleId } from "@/types/gym";

/** Index order must match the label PNGs in /public/body (value = index + 1). */
export const ANATOMY_MUSCLE_IDS: MuscleId[] = [
  "pecho",
  "espalda",
  "hombros",
  "biceps",
  "triceps",
  "antebrazos",
  "abdomen",
  "cuadriceps",
  "isquiotibiales",
  "gluteos",
  "gemelos",
];

const BODY_VALUE = 254;
export const ANATOMY_WIDTH = 548;
export const ANATOMY_HEIGHT = 1177;

export interface MuscleFill {
  top: string;
  bottom: string;
}

interface LabelData {
  data: Uint8ClampedArray;
  /** Vertical extent per muscle value, used for per-muscle gradients */
  extents: Array<{ minY: number; maxY: number } | null>;
}

const labelCache = new Map<BodyView, Promise<LabelData>>();
const labelSyncCache = new Map<BodyView, LabelData>();

function loadLabels(view: BodyView): Promise<LabelData> {
  const sync = labelSyncCache.get(view);
  if (sync) return Promise.resolve(sync);
  const cached = labelCache.get(view);
  if (cached) return cached;
  const promise = new Promise<LabelData>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = ANATOMY_WIDTH;
      canvas.height = ANATOMY_HEIGHT;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        reject(new Error("Canvas no disponible"));
        return;
      }
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, ANATOMY_WIDTH, ANATOMY_HEIGHT);
      const extents: LabelData["extents"] = Array.from({ length: 12 }, () => null);
      for (let y = 0; y < ANATOMY_HEIGHT; y++) {
        for (let x = 0; x < ANATOMY_WIDTH; x++) {
          const v = data[(y * ANATOMY_WIDTH + x) * 4];
          if (v >= 1 && v <= 11) {
            const e = extents[v];
            if (!e) extents[v] = { minY: y, maxY: y };
            else {
              if (y < e.minY) e.minY = y;
              if (y > e.maxY) e.maxY = y;
            }
          }
        }
      }
      const result: LabelData = { data, extents };
      labelSyncCache.set(view, result);
      resolve(result);
    };
    img.onerror = () => {
      labelCache.delete(view);
      reject(new Error("No se pudo cargar el mapa corporal"));
    };
    img.src = `/body/${view}-labels.png`;
  });
  labelCache.set(view, promise);
  return promise;
}

/** Preloads both front & back anatomy maps and line-art so tab switches never flicker. */
export function preloadAnatomyLabels(): void {
  if (typeof window === "undefined") return;
  void loadLabels("front").catch(() => undefined);
  void loadLabels("back").catch(() => undefined);
  for (const view of ["front", "back"] as const) {
    const lineImg = new Image();
    lineImg.decoding = "async";
    lineImg.src = `/body/${view}-lines.png`;
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Returns the muscle under a point given in the figure's own pixel space, or null. */
export async function hitTestAnatomy(
  view: BodyView,
  x: number,
  y: number,
): Promise<MuscleId | null> {
  const labels = await loadLabels(view);
  const px = Math.round(x);
  const py = Math.round(y);
  // Search a small radius so taps on the white separator line still resolve
  for (let r = 0; r <= 8; r += 2) {
    for (let dy = -r; dy <= r; dy += 2) {
      for (let dx = -r; dx <= r; dx += 2) {
        const sx = px + dx;
        const sy = py + dy;
        if (sx < 0 || sy < 0 || sx >= ANATOMY_WIDTH || sy >= ANATOMY_HEIGHT) continue;
        const v = labels.data[(sy * ANATOMY_WIDTH + sx) * 4];
        if (v >= 1 && v <= 11) return ANATOMY_MUSCLE_IDS[v - 1];
      }
    }
  }
  return null;
}

interface AnatomyFigureProps {
  view: BodyView;
  /** Fill per muscle; muscles not present render as pure black */
  fills: Partial<Record<MuscleId, MuscleFill>>;
  highlighted?: MuscleId | null;
  /** Render resolution divisor (2 = half resolution, ideal for thumbnails) */
  scale?: 1 | 2;
  className?: string;
  onPointerSelect?: (muscle: MuscleId) => void;
  ariaLabel?: string;
}

/**
 * Pixel-exact anatomy figure built from the user's reference illustration:
 * muscle fills are painted on a canvas from a label map, then the original
 * white line-art is layered on top, so the silhouette is identical to the reference.
 */
export function AnatomyFigure({
  view,
  fills,
  highlighted = null,
  scale = 1,
  className = "",
  onPointerSelect,
  ariaLabel,
}: AnatomyFigureProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState<boolean>(() => labelSyncCache.has(view));
  const fillsKey = JSON.stringify(fills);

  useLayoutEffect(() => {
    const paint = (labels: LabelData) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const w = Math.round(ANATOMY_WIDTH / scale);
      const h = Math.round(ANATOMY_HEIGHT / scale);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const out = ctx.createImageData(w, h);

      const palette: Array<{
        top: [number, number, number];
        bottom: [number, number, number];
        minY: number;
        span: number;
        boost: number;
      } | null> = Array.from({ length: 12 }, () => null);
      ANATOMY_MUSCLE_IDS.forEach((id, i) => {
        const f = fills[id];
        const ext = labels.extents[i + 1];
        if (!f || !ext) return;
        palette[i + 1] = {
          top: hexToRgb(f.top),
          bottom: hexToRgb(f.bottom),
          minY: ext.minY,
          span: Math.max(1, ext.maxY - ext.minY),
          boost: highlighted === id ? 1.2 : 1,
        };
      });

      for (let y = 0; y < h; y++) {
        const sy = y * scale;
        for (let x = 0; x < w; x++) {
          const sx = x * scale;
          const v = labels.data[(sy * ANATOMY_WIDTH + sx) * 4];
          const o = (y * w + x) * 4;
          if (v === 0) continue; // outside body: transparent
          const p = v <= 11 ? palette[v] : null;
          if (!p || v === BODY_VALUE) {
            out.data[o + 3] = 255; // pure black body interior
            continue;
          }
          const t = Math.min(1, Math.max(0, (sy - p.minY) / p.span));
          out.data[o] = Math.min(255, (p.top[0] + (p.bottom[0] - p.top[0]) * t) * p.boost);
          out.data[o + 1] = Math.min(255, (p.top[1] + (p.bottom[1] - p.top[1]) * t) * p.boost);
          out.data[o + 2] = Math.min(255, (p.top[2] + (p.bottom[2] - p.top[2]) * t) * p.boost);
          out.data[o + 3] = 255;
        }
      }
      ctx.putImageData(out, 0, 0);
      setReady(true);
    };

    const sync = labelSyncCache.get(view);
    if (sync) {
      paint(sync);
      return;
    }

    let cancelled = false;
    setReady(false);
    void loadLabels(view).then((labels) => {
      if (!cancelled) paint(labels);
    });
    return () => {
      cancelled = true;
    };
    // fillsKey captures fills changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, fillsKey, highlighted, scale]);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onPointerSelect) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * ANATOMY_WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * ANATOMY_HEIGHT;
    void hitTestAnatomy(view, x, y).then((m) => {
      if (m) onPointerSelect(m);
    });
  };

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      onClick={handleClick}
      className={`relative select-none ${onPointerSelect ? "cursor-pointer" : ""} ${className}`}
      style={{ aspectRatio: `${ANATOMY_WIDTH} / ${ANATOMY_HEIGHT}` }}
    >
      {!ready && (
        <div
          aria-hidden="true"
          className="skeleton-subtle absolute inset-[8%_14%] rounded-[999px]"
        />
      )}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full transition-opacity duration-300 ease-out will-change-[opacity]"
        style={{ opacity: ready ? 1 : 0 }}
        aria-hidden="true"
      />
      <img
        src={`/body/${view}-lines.png`}
        alt=""
        draggable={false}
        decoding="async"
        className="pointer-events-none absolute inset-0 h-full w-full"
        style={{ filter: "contrast(1.16) brightness(1.08)" }}
        aria-hidden="true"
      />
    </div>
  );
}
