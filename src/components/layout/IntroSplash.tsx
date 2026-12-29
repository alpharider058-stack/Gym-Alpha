import { useEffect, useRef, useState } from "react";
import { createLiquid, type Blob } from "./liquid";

// Lives in memory: plays on a cold start, not when the app returns from the background.
let played = false;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const inOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const out = (p: number) => 1 - (1 - p) ** 3;

// The alpha as a single stroke, designed around the point (195, 318)
const CURVES = [
  [[276, 232], [254, 335], [212, 394], [164, 394]],
  [[164, 394], [122, 394], [96, 358], [96, 314]],
  [[96, 314], [96, 270], [124, 234], [166, 234]],
  [[166, 234], [214, 234], [244, 312], [284, 388]],
];
const PATH = CURVES.flatMap((q) =>
  Array.from({ length: 80 }, (_, i) => {
    const t = i / 80, u = 1 - t;
    const at = (k: number) =>
      u * u * u * q[0][k] + 3 * u * u * t * q[1][k] + 3 * u * t * t * q[2][k] + t * t * t * q[3][k];
    return [at(0), at(1)];
  }),
);

type Box = { x: number; y: number; w: number; h: number };

/** The liquid for second `t`. (ox, oy) places the alpha; `bar` is the real tab bar. */
function scene(t: number, ox: number, oy: number, bar: Box): Blob[] {
  const blobs: Blob[] = [];
  const cx = ox + 195, cy = oy + 318;
  const dot = (x: number, y: number, r: number) => blobs.push({ x, y, r });
  if (t < 2.75) {
    const draw = inOut(seg(t, 0.15, 1.35));
    const head = Math.floor(draw * (PATH.length - 1));
    for (let i = 0; draw > 0 && i <= head; i++) {
      const u = i / (PATH.length - 1);
      const lag = (1 - Math.hypot(PATH[i][0] - 195, PATH[i][1] - 318) / 130) * 0.12;
      const k = inOut(seg(t, 1.85 + lag, 2.45 + lag)); // surface tension pulls it in
      const tip = 6 * clamp(1 - (head - i) / 26) ** 2 * (1 - seg(t, 1.3, 1.6));
      dot(mix(ox + PATH[i][0], cx, k), mix(oy + PATH[i][1], cy, k), mix(15 + Math.sin(u * 14 - t * 5) * 1.2 + tip, 13, k));
    }
    const join = inOut(seg(t, 2.05, 2.5));
    dot(cx, cy, 34 * join);
    const stretch = inOut(seg(t, 2.45, 2.75));
    for (let i = 0; i < 8; i++) dot(cx, cy - i * 6 * stretch + 14 * stretch, 30 * join * (1 - i / 9) * stretch);
  } else if (t < 3.5) {
    const p = seg(t, 2.75, 3.5);
    const y = mix(cy + 14, bar.y - 10, 0.1 * p + 0.9 * p * p);
    const r = mix(32, 25, p), gap = mix(6, 13, p);
    for (let i = 0; i < 9; i++) dot(cx, y - i * gap, r * (1 - i / 10));
    const q = seg(t, 2.8, 3.3);
    if (q < 1) dot(cx, mix(cy - 22, cy + 150, q * q), 9 * (1 - q));
  } else {
    const u = t - 3.5;
    const spread = 1 - Math.exp(-6 * u) * Math.cos(8.5 * u);
    const wobble = Math.exp(-6 * u) * Math.sin(17 * u);
    blobs.push({
      x: bar.x, y: bar.y,
      w: mix(56, bar.w, spread),
      h: mix(30, bar.h, out(seg(u, 0, 0.45))) * (1 + wobble * 0.22),
    });
    [[-1, 54, 92, 11], [1, 76, 72, 9], [-1, 108, 50, 7], [1, 40, 112, 8]].forEach(([side, reach, lift, r], i) => {
      const k = seg(u, 0, 0.5 + i * 0.04);
      if (k < 1) dot(bar.x + side * reach * k, bar.y - 4 * lift * k * (1 - k), r * (1 - 0.4 * k));
    });
  }
  return blobs;
}

/** A liquid-glass alpha gathers into one drop that falls and becomes the tab bar. Tap to skip. */
export function IntroSplash() {
  const [show, setShow] = useState(
    () => !played && !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nameRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!show) return;
    const root = rootRef.current!, canvas = canvasRef.current!, name = nameRef.current!;
    const nav = document.querySelector('nav[aria-label="Navegación principal"]');
    const g = canvas.getContext("2d");
    if (!nav || !g) {
      setShow(false);
      return;
    }
    const draw = createLiquid();
    let raf = 0, t0 = 0;

    const tick = (now: number) => {
      if (!t0) t0 = now;
      const t = (now - t0) / 1000;
      const W = root.clientWidth, H = root.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const rect = nav.getBoundingClientRect();
      const bar = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, w: rect.width, h: rect.height };
      const oy = H * 0.377 - 318;
      draw(g, scene(t, bar.x - 195, oy, bar));

      name.style.top = `${oy + 446}px`;
      name.style.opacity = String(inOut(seg(t, 0.95, 1.45)) * (1 - seg(t, 1.8, 2.15)));
      name.style.letterSpacing = `${mix(14, 8, out(seg(t, 0.95, 1.8)))}px`;

      // The app fades in underneath the finished bar
      root.style.opacity = String(1 - inOut(seg(t, 4.1, 4.65)));
      if (t >= 4.1) {
        played = true;
        root.style.pointerEvents = "none";
      }
      if (t < 4.7) raf = requestAnimationFrame(tick);
      else setShow(false);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [show]);

  if (!show) return null;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      onClick={() => { played = true; setShow(false); }}
      className="fixed inset-0 z-[100] bg-black"
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <p ref={nameRef} className="absolute inset-x-0 pl-2 text-center text-[24px] font-bold text-[#f2f4f8] opacity-0">
        GYM ALPHA
      </p>
    </div>
  );
}
