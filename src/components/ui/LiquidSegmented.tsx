import { useCallback, useEffect, useLayoutEffect, useRef, type PointerEvent, type ReactNode, type Ref } from "react";
import { useReducedMotion } from "framer-motion";
import { triggerHaptic } from "@/utils/format";

interface Props<T extends string> {
  items: ReadonlyArray<{ id: T; label: ReactNode }>;
  value: T;
  onChange: (id: T) => void;
  label: string;
  itemClass?: string;
  /** Chips that overflow sideways: swipe scrolls, so the lens moves on tap only. */
  scroll?: boolean;
  scrollRef?: Ref<HTMLDivElement>;
  /** Equal-width items filling the container. */
  fill?: boolean;
}

const PAD = 4;

/** Segmented control with the same liquid lens as the tab bar. */
export function LiquidSegmented<T extends string>({
  items, value, onChange, label, itemClass = "min-h-[36px] px-4 text-[13px]", scroll, scrollRef, fill,
}: Props<T>) {
  const calm = useReducedMotion();
  const index = Math.max(0, items.findIndex((i) => i.id === value));
  const rowRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const shineRef = useRef<HTMLDivElement>(null);
  const copies = useRef<Array<HTMLDivElement | null>>([]);
  const sel = useRef(index);
  // x/w = lens centre and width, k = lift (0 pill, 1 lens)
  const m = useRef({ x: 0, v: 0, w: 0, vw: 0, k: 0, vk: 0, tx: 0, tw: 0, last: 0, raf: 0, pointer: null as number | null });

  const cell = `flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold text-white ${fill ? "flex-1" : ""} ${itemClass}`;

  const box = (i: number) => {
    const el = rowRef.current?.children[i] as HTMLElement | undefined;
    return el ? { x: el.offsetLeft + el.offsetWidth / 2, w: el.offsetWidth } : { x: 0, w: 0 };
  };

  const draw = useCallback(() => {
    const row = rowRef.current, lens = lensRef.current, s = m.current;
    if (!row || !lens || !s.w) return;
    const h = row.offsetHeight;
    const L = Math.max(0, Math.min(1.15, s.k));
    const stretch = Math.min(0.24, Math.abs(s.v) / 3500);
    const lw = (s.w + L * 18) * (1 + stretch);
    const lh = h + L * 14 - stretch * 10;
    Object.assign(lens.style, {
      width: `${lw}px`, height: `${lh}px`,
      left: `${PAD + s.x - lw / 2}px`, top: `${PAD + h / 2 - lh / 2}px`,
      background: L > 0.05 ? "rgba(128,128,140,.12)" : "rgba(255,255,255,.16)",
    });
    if (shineRef.current) shineRef.current.style.opacity = String(L);
    copies.current.forEach((c, i) => {
      if (!c?.parentElement) return;
      const sx = 1 + L * (i ? 0.2 : 0.1), sy = 1 + L * (i ? 0.24 : 0.14);
      c.style.width = `${row.offsetWidth}px`;
      c.style.transform = `translate(${lw / 2 - s.x * sx}px,${lh / 2 - (h / 2) * sy}px) scale(${sx},${sy})`;
      c.parentElement.style.opacity = String(Math.min(1, L * 3));
    });
    const a = s.x - lw / 2, b = s.x + lw / 2;
    const mask = L > 0.02 ? `linear-gradient(90deg,#000 ${a}px,transparent ${a}px,transparent ${b}px,#000 ${b}px)` : "none";
    row.style.maskImage = mask;
    row.style.setProperty("-webkit-mask-image", mask);
  }, []);

  const go = useCallback(() => {
    const s = m.current;
    if (calm) {
      s.x = s.tx; s.w = s.tw; s.v = s.vw = s.k = s.vk = 0;
      draw();
      return;
    }
    if (s.raf) return;
    s.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - s.last) / 1000 || 0.016);
      s.last = now;
      const down = s.pointer !== null;
      const goal = down || Math.abs(s.tx - s.x) > 6 ? 1 : 0;
      const stiff = down ? 420 : 180, damp = down ? 38 : 22;
      s.v += ((s.tx - s.x) * stiff - s.v * damp) * dt;
      s.x += s.v * dt;
      s.vw += ((s.tw - s.w) * 210 - s.vw * 26) * dt;
      s.w += s.vw * dt;
      s.vk += ((goal - s.k) * 260 - s.vk * 22) * dt;
      s.k += s.vk * dt;
      const done = !down && Math.abs(s.tx - s.x) < 0.3 && Math.abs(s.v) < 3 && Math.abs(s.tw - s.w) < 0.3 && Math.abs(s.k) < 0.005 && Math.abs(s.vk) < 0.05;
      if (done) { s.x = s.tx; s.w = s.tw; s.v = s.vw = s.k = s.vk = 0; }
      draw();
      s.raf = done ? 0 : requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
  }, [calm, draw]);

  const aim = (i: number) => {
    const b = box(i);
    m.current.tx = b.x;
    m.current.tw = b.w;
    go();
  };

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const place = () => {
      const b = box(sel.current), s = m.current;
      s.x = s.tx = b.x;
      s.w = s.tw = b.w;
      draw();
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(row);
    return () => observer.disconnect();
  }, [draw]);

  useEffect(() => {
    sel.current = index;
    if (m.current.pointer === null) aim(index);
  }, [index, go]);

  useEffect(() => () => { cancelAnimationFrame(m.current.raf); m.current.raf = 0; }, [go]);

  const select = (i: number) => {
    aim(i);
    if (i !== sel.current) {
      sel.current = i;
      triggerHaptic(7);
      onChange(items[i].id);
    }
  };

  const local = (clientX: number) => clientX - rowRef.current!.getBoundingClientRect().left;
  const nearest = (x: number) =>
    items.reduce((best, _, i) => (Math.abs(box(i).x - x) < Math.abs(box(best).x - x) ? i : best), 0);
  const follow = (clientX: number) => {
    const s = m.current;
    s.tx = Math.max(box(0).x, Math.min(box(items.length - 1).x, local(clientX)));
    s.tw = box(nearest(s.tx)).w;
    go();
  };

  const drag = scroll ? {} : {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if (m.current.pointer !== null || (e.pointerType === "mouse" && e.button !== 0)) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      m.current.pointer = e.pointerId;
      follow(e.clientX);
    },
    onPointerMove: (e: PointerEvent) => { if (m.current.pointer === e.pointerId) follow(e.clientX); },
    onPointerUp: (e: PointerEvent) => {
      if (m.current.pointer !== e.pointerId) return;
      m.current.pointer = null;
      select(nearest(local(e.clientX)));
    },
    onPointerCancel: (e: PointerEvent) => {
      if (m.current.pointer !== e.pointerId) return;
      m.current.pointer = null;
      aim(sel.current);
    },
  };

  const control = (
    <div role="group" aria-label={label} {...drag}
      className={`native-ui-control relative p-1 ${scroll ? "w-max" : "touch-none"}`}>
      <div aria-hidden="true" className="liquid-glass-bar absolute inset-0 rounded-full" />
      <div ref={lensRef} aria-hidden="true" className="pointer-events-none absolute overflow-hidden rounded-full">
        {["liquid-lens-core", "liquid-lens-rim"].map((layer, i) => (
          <div key={layer} className={`absolute inset-0 ${layer}`}>
            <div ref={(el) => { copies.current[i] = el; }} className="absolute top-0 left-0 flex origin-top-left">
              {items.map((item) => <span key={item.id} className={cell}>{item.label}</span>)}
            </div>
          </div>
        ))}
        <div ref={shineRef} className="liquid-lens-shine" />
      </div>
      <div ref={rowRef} className="relative flex">
        {items.map((item, i) => (
          <button key={item.id} type="button" aria-pressed={i === index} className={cell}
            onClick={(e) => { if (scroll || e.detail === 0) select(i); }}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );

  // The padding leaves room for the lifted lens, which a scroll container would clip.
  return scroll ? (
    <div ref={scrollRef} className="no-scrollbar -mx-4 -my-1 overflow-x-auto px-4 py-2">{control}</div>
  ) : control;
}
