import { useEffect, useRef, useState } from "react";

// Lives in memory: plays on a cold start, not when the app returns from the background.
let played = false;

/** A glass drop falls and opens into the tab bar, then the app is revealed. Tap to skip. */
export function IntroSplash() {
  const [show, setShow] = useState(
    () => !played && !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current, drop = dropRef.current;
    if (!show || !root || !drop) return;
    const nav = document.querySelector('nav[aria-label="Navegación principal"]');
    if (!nav) {
      setShow(false);
      return;
    }
    const bar = nav.getBoundingClientRect();
    const W = root.clientWidth, H = root.clientHeight;
    const barY = bar.top + bar.height / 2;
    // spring = [position, speed, target, stiffness, damping]
    const y = [H * 0.36, 0, H * 0.36, 170, 19];
    const w = [0, 0, 84, 220, 20];
    const h = [0, 0, 84, 220, 18];
    let raf = 0, stage = 0, t0 = 0, last = 0;

    const tick = (now: number) => {
      if (!t0) t0 = last = now;
      const dt = Math.min(0.032, (now - last) / 1000);
      const t = (now - t0) / 1000;
      last = now;
      if (stage === 0 && t > 0.55) { stage = 1; y[2] = barY; }
      if (stage === 1 && y[0] > barY - 30) { stage = 2; w[2] = bar.width; h[2] = bar.height; w[1] += 500; }
      if (stage === 2 && t > 1.3) {
        stage = 3;
        played = true;
        root.style.opacity = "0";
        root.style.pointerEvents = "none";
      }
      for (const s of [y, w, h]) {
        s[1] += ((s[2] - s[0]) * s[3] - s[1] * s[4]) * dt;
        s[0] += s[1] * dt;
      }
      const stretch = stage === 1 ? Math.min(0.5, Math.abs(y[1]) / 2600) : 0;
      const width = Math.max(0, w[0]) * (1 - stretch * 0.5);
      const height = Math.max(0, h[0]) * (1 + stretch);
      drop.style.width = `${width}px`;
      drop.style.height = `${height}px`;
      drop.style.transform = `translate(${(W - width) / 2}px, ${y[0] - height / 2}px)`;
      drop.style.opacity = String(Math.min(1, t * 5));
      if (t < 1.75) raf = requestAnimationFrame(tick);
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
      className="fixed inset-0 z-[100] bg-black transition-opacity duration-[400ms] ease-out"
    >
      <div ref={dropRef} className="intro-drop liquid-glass-bar absolute top-0 left-0 rounded-full opacity-0">
        <div className="liquid-lens-shine" style={{ opacity: 1 }} />
      </div>
    </div>
  );
}
