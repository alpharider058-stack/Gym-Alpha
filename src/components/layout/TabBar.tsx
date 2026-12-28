import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useReducedMotion } from "framer-motion";
import { LiftIcon, MedalIcon, PersonIcon, SparkIcon } from "./TabIcons";
import type { TabId } from "@/types/gym";
import { triggerHaptic } from "@/utils/format";

interface TabBarProps {
  activeTab: TabId;
  onChange: (tab: TabId) => void;
  hasActiveWorkout?: boolean;
  hiddenByKeyboard?: boolean;
}

const TABS: Array<{
  id: TabId;
  label: string;
  Icon: typeof MedalIcon;
}> = [
  { id: "ranges", label: "Rangos", Icon: MedalIcon },
  { id: "workout", label: "Entrenar", Icon: LiftIcon },
  { id: "coach", label: "Coach IA", Icon: SparkIcon },
  { id: "profile", label: "Perfil", Icon: PersonIcon },
];

const ROW = "absolute top-0 flex h-[66px]";
const CELL = "flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-[3px] text-white";

export function TabBar({ activeTab, onChange, hasActiveWorkout = false, hiddenByKeyboard = false }: TabBarProps) {
  const calm = useReducedMotion();
  const activeIndex = Math.max(0, TABS.findIndex((tab) => tab.id === activeTab));
  const [near, setNear] = useState(activeIndex);

  // Which icon is animating; n changes on every selection so the animation restarts.
  const [play, setPlay] = useState({ i: -1, n: 0 });
  const rowRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const shineRef = useRef<HTMLDivElement>(null);
  const copies = useRef<Array<HTMLDivElement | null>>([]);
  const sel = useRef(activeIndex);
  // x = lens centre, v = its speed, k = lift (0 pill, 1 lens), vk = lift speed
  const m = useRef({ x: 0, v: 0, k: 0, vk: 0, target: 0, last: 0, raf: 0, near: activeIndex, pointer: null as number | null });

  const slot = () => (rowRef.current?.offsetWidth ?? 0) / TABS.length;
  const center = (i: number) => slot() * (i + 0.5);

  const draw = useCallback(() => {
    const row = rowRef.current, lens = lensRef.current, s = m.current;
    const w = slot();
    if (!row || !lens || !w) return;
    const L = Math.max(0, Math.min(1.15, s.k));
    const stretch = Math.min(0.28, Math.abs(s.v) / 3500);
    const lw = (w + L * w * 0.34) * (1 + stretch);
    const lh = 58 + L * 26 - stretch * 20;
    Object.assign(lens.style, {
      width: `${lw}px`, height: `${lh}px`,
      left: `${4 + s.x - lw / 2}px`, top: `${33 - lh / 2}px`,
      background: L > 0.05 ? "rgba(128,128,140,.12)" : "rgba(0,0,0,.45)",
    });
    if (shineRef.current) shineRef.current.style.opacity = String(L);
    copies.current.forEach((c, i) => {
      if (!c?.parentElement) return;
      const sx = 1 + L * (i ? 0.42 : 0.18), sy = 1 + L * (i ? 0.26 : 0.18);
      c.style.width = `${row.offsetWidth}px`;
      c.style.transform = `translate(${lw / 2 - s.x * sx}px,${lh / 2 - 33 * sy}px) scale(${sx},${sy})`;
      c.parentElement.style.opacity = String(Math.min(1, L * 3));
    });
    const a = s.x - lw / 2, b = s.x + lw / 2;
    const mask = L > 0.02 ? `linear-gradient(90deg,#000 ${a}px,transparent ${a}px,transparent ${b}px,#000 ${b}px)` : "none";
    row.style.maskImage = mask;
    row.style.setProperty("-webkit-mask-image", mask);
    const n = Math.max(0, Math.min(TABS.length - 1, Math.floor(s.x / w)));
    if (n !== s.near) {
      s.near = n;
      setNear(n);
      if (s.pointer !== null) triggerHaptic(5);
    }
  }, []);

  const go = useCallback(() => {
    const s = m.current;
    if (calm) {
      s.x = s.target; s.v = s.k = s.vk = 0;
      draw();
      return;
    }
    if (s.raf) return;
    s.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - s.last) / 1000 || 0.016);
      s.last = now;
      const down = s.pointer !== null;
      const goal = down || Math.abs(s.target - s.x) > 6 ? 1 : 0;
      s.v += ((s.target - s.x) * (down ? 420 : 180) - s.v * (down ? 38 : 22)) * dt;
      s.x += s.v * dt;
      s.vk += ((goal - s.k) * 260 - s.vk * 22) * dt;
      s.k += s.vk * dt;
      const done = !down && Math.abs(s.target - s.x) < 0.3 && Math.abs(s.v) < 3 && Math.abs(s.k) < 0.005 && Math.abs(s.vk) < 0.05;
      if (done) { s.x = s.target; s.v = s.k = s.vk = 0; }
      draw();
      s.raf = done ? 0 : requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
  }, [calm, draw]);

  // Place the pill on first measure and after resize or rotation.
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const place = () => {
      m.current.x = m.current.target = center(sel.current);
      draw();
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(row);
    return () => observer.disconnect();
  }, [draw]);

  // Follow tab changes made elsewhere in the app.
  useEffect(() => {
    if (sel.current !== activeIndex) setPlay((p) => ({ i: activeIndex, n: p.n + 1 }));
    sel.current = activeIndex;
    if (m.current.pointer !== null) return;
    m.current.target = center(activeIndex);
    go();
  }, [activeIndex, go]);

  useEffect(() => () => {
    cancelAnimationFrame(m.current.raf);
    m.current.raf = 0;
  }, [go]);

  const at = (clientX: number) => {
    const rect = rowRef.current!.getBoundingClientRect();
    return Math.max(slot() / 2, Math.min(rect.width - slot() / 2, clientX - rect.left));
  };

  const select = (i: number, animate = true) => {
    if (animate) setPlay((p) => ({ i, n: p.n + 1 }));
    m.current.target = center(i);
    go();
    if (i !== sel.current) {
      sel.current = i;
      triggerHaptic(8);
      onChange(TABS[i].id);
    }
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (m.current.pointer !== null || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    m.current.pointer = e.pointerId;
    m.current.target = at(e.clientX);
    triggerHaptic(4);
    go();
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    if (m.current.pointer !== e.pointerId) return;
    m.current.target = at(e.clientX);
    go();
  };
  const onPointerEnd = (e: ReactPointerEvent<HTMLElement>, cancelled: boolean) => {
    if (m.current.pointer !== e.pointerId) return;
    m.current.pointer = null;
    select(cancelled ? sel.current : Math.floor(at(e.clientX) / slot()), !cancelled);
  };

  const content = ({ id, label, Icon }: (typeof TABS)[number], index: number) => (
    <>
      <span className="relative flex items-center justify-center">
        <span key={play.i === index ? play.n : 0} className={`flex ${play.i === index ? `tab-anim-${id}` : ""}`}>
          <Icon className="h-[27px] w-[27px]" strokeWidth={1.8} fill={near === index ? "currentColor" : "none"} />
        </span>
                    {id === "workout" && hasActiveWorkout && (
                      <span
                        className="absolute -top-0.5 -right-1.5 h-2 w-2 rounded-full bg-[#30d158] ring-2 ring-[#141414]"
                        aria-label="Entreno en curso"
                      />
                    )}
      </span>
      <span className="text-[11px] font-semibold leading-none">{label}</span>
    </>
  );

  return (
    <div
      aria-hidden={hiddenByKeyboard || undefined}
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        hiddenByKeyboard
          ? "translate-y-[130%] opacity-0"
          : "translate-y-0 opacity-100"
      }`}
    >
      <nav
        aria-label="Navegación principal"
        className={`native-ui-control relative h-[66px] w-full max-w-[396px] cursor-pointer touch-none ${
          hiddenByKeyboard ? "pointer-events-none" : "pointer-events-auto"
        }`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => onPointerEnd(e, false)}
        onPointerCancel={(e) => onPointerEnd(e, true)}
      >
        <div aria-hidden="true" className="liquid-glass-bar absolute inset-0 rounded-full" />
        <div ref={lensRef} aria-hidden="true" className="pointer-events-none absolute overflow-hidden rounded-full">
          {["liquid-lens-core", "liquid-lens-rim"].map((layer, i) => (
            <div key={layer} className={`absolute inset-0 ${layer}`}>
              <div ref={(el) => { copies.current[i] = el; }} className={`${ROW} left-0 origin-top-left`}>
                {TABS.map((tab, index) => (
                  <span key={tab.id} className={CELL}>{content(tab, index)}</span>
                ))}
              </div>
            </div>
          ))}
          <div ref={shineRef} className="liquid-lens-shine" />
        </div>
        <div ref={rowRef} className={`${ROW} inset-x-1`}>
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              type="button"
              tabIndex={hiddenByKeyboard ? -1 : 0}
              aria-current={activeTab === tab.id ? "page" : undefined}
              // Pointer input is handled by the bar; this covers keyboard and screen readers.
              onClick={(e) => { if (e.detail === 0) select(index); }}
              className={`${CELL} rounded-full`}
            >
              {content(tab, index)}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
