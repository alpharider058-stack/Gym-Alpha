import { useEffect, useRef, useState } from "react";

// Lives in memory: plays on a cold start, not when the app returns from the background.
let played = false;

// Timeline, in seconds
const BEAD = 1.15; // a bead of sweat forms on the brow
const ROLL = 1.55; // it runs down the face
const HANG = 2.2; // it hangs from the chin and stretches
const FALL = 2.55; // it lets go
const HIT = 3.5; // it lands where the tab bar lives
const FADE = 4.45;
const END = 4.9;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/** Teardrop centred on (x, y): radius r, with a tail of length `tail` above it. */
const tear = (x: number, y: number, r: number, tail: number) =>
  `M${x} ${y - r - tail}C${x + r * 0.18} ${y - r - tail * 0.45} ${x + r} ${y - r * 0.75} ${x + r} ${y}` +
  `A${r} ${r} 0 1 1 ${x - r} ${y}C${x - r} ${y - r * 0.75} ${x - r * 0.18} ${y - r - tail * 0.45} ${x} ${y - r - tail}Z`;

/** An athlete curls; one drop of sweat falls and spreads into the glass tab bar. Tap to skip. */
export function IntroSplash() {
  const [show, setShow] = useState(
    () => !played && !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const athleteRef = useRef<HTMLDivElement>(null);
  const dropRef = useRef<SVGPathElement>(null);
  const shineRef = useRef<SVGEllipseElement>(null);
  const barRef = useRef<SVGRectElement>(null);
  const rippleRef = useRef<SVGEllipseElement>(null);
  const beadsRef = useRef<SVGGElement>(null);

  useEffect(() => {
    if (!show) return;
    const root = rootRef.current!, figure = athleteRef.current!, drop = dropRef.current!;
    const shine = shineRef.current!, pill = barRef.current!, ripple = rippleRef.current!;
    const beads = Array.from(beadsRef.current!.children) as SVGCircleElement[];
    const nav = document.querySelector('nav[aria-label="Navegación principal"]');
    if (!nav) {
      setShow(false);
      return;
    }
    const set = (el: Element, attrs: Record<string, number | string>) => {
      for (const k in attrs) el.setAttribute(k, String(attrs[k]));
    };
    /** A point of the 600×750 athlete frame, in screen pixels. */
    const at = (x: number, y: number) => {
      const box = figure.getBoundingClientRect();
      return [box.left + (x / 600) * box.width, box.top + (y / 750) * box.height] as const;
    };
    let raf = 0, t0 = 0;
    let chin: readonly [number, number] | null = null;

    const tick = (now: number) => {
      if (!t0) t0 = now;
      const t = (now - t0) / 1000;
      const bar = nav.getBoundingClientRect();
      const cx = bar.left + bar.width / 2, cy = bar.top + bar.height / 2;
      let x = 0, y = 0, r = 0, tail = 0;

      if (t >= BEAD && t < FALL) {
        if (t < ROLL) {
          [x, y] = at(328, 72);
          r = 7 * clamp((t - BEAD) / (ROLL - BEAD));
        } else if (t < HANG) {
          // brow, nose, chin
          const p = clamp((t - ROLL) / (HANG - ROLL));
          const e = p * p * (3 - 2 * p);
          [x, y] = e < 0.45
            ? at(mix(328, 343, e / 0.45), mix(72, 104, e / 0.45))
            : at(mix(343, 326, (e - 0.45) / 0.55), mix(104, 142, (e - 0.45) / 0.55));
          r = 7 + e * 2;
          tail = 5;
        } else {
          const p = clamp((t - HANG) / (FALL - HANG));
          [x, y] = at(326, 142);
          y += p * p * 14;
          r = 9 + p * 3;
          tail = 5 + p * p * 20; // carries over into the fall
          chin = [x, y];
        }
      } else if (t >= FALL && t < HIT) {
        const p = (t - FALL) / (HIT - FALL);
        const g = p * p; // gravity
        // Straight down from where it let go: same place, size and shape as the last hanging frame
        const from = chin ?? at(326, 156);
        x = from[0];
        y = mix(from[1], cy - 12, g);
        r = mix(12, 17, p);
        tail = mix(25, 32, p);
      }

      const visible = r > 0;
      set(drop, { d: visible ? tear(x, y, r, tail) : "" });
      set(shine, { cx: x - r * 0.38, cy: y - r * 0.2, rx: r * 0.2, ry: r * 0.36, opacity: visible ? 0.95 : 0 });

      // The athlete dims while the drop falls, and leaves once it lands
      if (t >= FALL) figure.style.opacity = String(t < HIT ? 1 - 0.6 * clamp((t - FALL) / (HIT - FALL)) : 0.4 * (1 - clamp((t - HIT) / 0.35)));

      if (t >= HIT) {
        const s = t - HIT;
        // Damped spring: overshoots the bar's size once, then settles
        const spread = 1 - Math.exp(-5 * s) * Math.cos(6.5 * s);
        const wobble = Math.exp(-6 * s) * Math.sin(18 * s);
        // Spreads from the point of impact and drifts to the centre as it widens
        const mid = mix(chin?.[0] ?? cx, cx, clamp(spread));
        const w = mix(52, bar.width, spread);
        const h = mix(16, bar.height, clamp(s / 0.45)) * (1 + wobble * 0.22);
        set(pill, { x: mid - w / 2, y: cy - h / 2, width: w, height: h, rx: h / 2, opacity: 1 });
        const q = clamp(s / 0.6);
        set(ripple, { cx: mid, cy, rx: mix(20, bar.width * 0.72, 1 - (1 - q) ** 3), ry: mix(6, 54, 1 - (1 - q) ** 3), opacity: 0.5 * (1 - q) });
        beads.forEach((bead, i) => {
          // Splash: small beads jump out and fall back into the pool
          const side = i % 2 ? 1 : -1;
          const reach = 34 + i * 17, lift = 62 - i * 9;
          const p = clamp(s / (0.46 + i * 0.03));
          set(bead, { cx: mid + side * reach * p, cy: cy - 4 * lift * p * (1 - p), r: (5 - i * 0.7) * (1 - p * 0.5), opacity: p < 1 ? 0.9 : 0 });
        });
      }

      if (t >= FADE) {
        played = true;
        root.style.opacity = "0";
        root.style.pointerEvents = "none";
      }
      if (t < END) raf = requestAnimationFrame(tick);
      else setShow(false);
    };
    let cancelled = false;
    // Start the clock once the athlete is on screen
    void Promise.all(Array.from(figure.querySelectorAll("img"), (i) => i.decode()))
      .catch(() => undefined)
      .then(() => {
      if (cancelled) return;
      figure.classList.add("intro-ready");
      raf = requestAnimationFrame(tick);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [show]);

  if (!show) return null;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      onClick={() => { played = true; setShow(false); }}
      className="fixed inset-0 z-[100] bg-black transition-opacity duration-[450ms] ease-out"
    >
      {/* Body and curling forearm are separate layers, so the arm really bends at the elbow */}
      <div
        ref={athleteRef}
        className="intro-athlete absolute inset-x-0 top-[5dvh] mx-auto aspect-[4/5] w-[min(100vw,57dvh)]"
      >
        <img src="/intro-body.webp" alt="" draggable={false} className="absolute inset-0 h-full w-full" />
        <img src="/intro-arm.webp" alt="" draggable={false} className="intro-arm absolute inset-0 h-full w-full" />
      </div>
      <svg className="pointer-events-none absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="glass-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.34" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.26" />
          </linearGradient>
          <linearGradient id="glass-rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.2" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.8" />
          </linearGradient>
        </defs>
        <ellipse ref={rippleRef} fill="none" stroke="#fff" strokeWidth="1.2" opacity="0" />
        <rect ref={barRef} fill="url(#glass-body)" stroke="url(#glass-rim)" strokeWidth="1.4" opacity="0" />
        <g ref={beadsRef} fill="url(#glass-body)" stroke="url(#glass-rim)">
          {[0, 1, 2, 3].map((i) => <circle key={i} opacity="0" />)}
        </g>
        <path ref={dropRef} style={{ filter: "drop-shadow(0 0 3px rgb(0 0 0 / 0.95))" }} fill="url(#glass-body)" stroke="url(#glass-rim)" strokeWidth="1.4" />
        <ellipse ref={shineRef} fill="#fff" opacity="0" />
      </svg>
    </div>
  );
}
