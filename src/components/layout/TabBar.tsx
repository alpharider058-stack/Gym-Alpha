import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import { Award, Dumbbell, Sparkles, User } from "lucide-react";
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
  Icon: typeof Award;
}> = [
  { id: "ranges", label: "Rangos", Icon: Award },
  { id: "workout", label: "Entrenar", Icon: Dumbbell },
  { id: "coach", label: "Coach IA", Icon: Sparkles },
  { id: "profile", label: "Perfil", Icon: User },
];

const PILL_SPRING = {
  type: "spring",
  stiffness: 420,
  damping: 28,
  mass: 0.72,
} as const;

// Jelly physics: under-damped springs so the pill inflates, wobbles and settles.
const JELLY_SCALE_SPRING = { stiffness: 520, damping: 12, mass: 0.45 };
const JELLY_FOLLOW_SPRING = { stiffness: 620, damping: 19, mass: 0.4 };
const INSTANT_SPRING = { stiffness: 1400, damping: 90, mass: 0.1 };

const HELD_SCALE_X = 1.08;
const HELD_SCALE_Y = 1.2;
const MAX_STRETCH = 0.18;

export function TabBar({
  activeTab,
  onChange,
  hasActiveWorkout = false,
  hiddenByKeyboard = false,
}: TabBarProps) {
  const reduceMotion = useReducedMotion();
  const activeIndex = Math.max(
    0,
    TABS.findIndex((tab) => tab.id === activeTab),
  );

  const trackRef = useRef<HTMLDivElement>(null);
  const [trackWidth, setTrackWidth] = useState(0);
  const colW = trackWidth / TABS.length;
  const maxPillX = Math.max(0, trackWidth - colW);

  // Drag target x (follows the finger) and a springy follow for the visible pill.
  const pillX = useMotionValue(0);
  const pillVisualX = useSpring(
    pillX,
    reduceMotion ? INSTANT_SPRING : JELLY_FOLLOW_SPRING,
  );

  // Jelly scale: target values are driven by press, drag velocity and release.
  const scaleXTarget = useMotionValue(1);
  const scaleYTarget = useMotionValue(1);
  const pillScaleX = useSpring(
    scaleXTarget,
    reduceMotion ? INSTANT_SPRING : JELLY_SCALE_SPRING,
  );
  const pillScaleY = useSpring(
    scaleYTarget,
    reduceMotion ? INSTANT_SPRING : JELLY_SCALE_SPRING,
  );

  const snapAnimRef = useRef<{ stop: () => void } | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startPillX: number;
  } | null>(null);
  const lastMoveRef = useRef<{ t: number; x: number } | null>(null);
  const stretchTimerRef = useRef<number | null>(null);
  const hoverIndexRef = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // Measure the tab track once mounted and keep it in sync on resize/rotation.
  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const measure = () => {
      const next = el.getBoundingClientRect().width;
      setTrackWidth((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const snapPill = useCallback(
    (index: number) => {
      if (colW <= 0) return;
      snapAnimRef.current?.stop();
      const target = index * colW;
      if (reduceMotion) {
        pillX.set(target);
        return;
      }
      snapAnimRef.current = animate(pillX, target, PILL_SPRING);
    },
    [colW, pillX, reduceMotion],
  );

  const setHeldShape = useCallback(() => {
    scaleXTarget.set(reduceMotion ? 1 : HELD_SCALE_X);
    scaleYTarget.set(reduceMotion ? 1 : HELD_SCALE_Y);
  }, [reduceMotion, scaleXTarget, scaleYTarget]);

  const resetShape = useCallback(() => {
    if (stretchTimerRef.current !== null) {
      window.clearTimeout(stretchTimerRef.current);
      stretchTimerRef.current = null;
    }
    scaleXTarget.set(1);
    scaleYTarget.set(1);
  }, [scaleXTarget, scaleYTarget]);

  // Keep the pill aligned with the active tab (or settle it after a drag).
  useEffect(() => {
    if (dragging) return;
    snapPill(activeIndex);
  }, [activeIndex, colW, dragging, snapPill]);

  useEffect(
    () => () => {
      snapAnimRef.current?.stop();
      if (stretchTimerRef.current !== null) {
        window.clearTimeout(stretchTimerRef.current);
      }
    },
    [],
  );

  const handlePillPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current || colW <= 0) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    snapAnimRef.current?.stop();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture is not available for every pointer type.
    }
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startPillX: Math.min(maxPillX, Math.max(0, pillX.get())),
    };
    lastMoveRef.current = { t: performance.now(), x: e.clientX };
    hoverIndexRef.current = activeIndex;
    setDragIndex(activeIndex);
    setDragging(true);
    setHeldShape();
    triggerHaptic(4);
  };

  const handlePillPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || colW <= 0) return;

    const now = performance.now();
    const last = lastMoveRef.current;
    const dt = last ? Math.max(4, now - last.t) : 16;
    const velocity = last ? (e.clientX - last.x) / dt : 0; // px per ms
    lastMoveRef.current = { t: now, x: e.clientX };

    const nextX = Math.min(
      maxPillX,
      Math.max(0, drag.startPillX + (e.clientX - drag.startClientX)),
    );
    pillX.set(nextX);

    // Stretch with drag speed and squash slightly the other axis, like jelly.
    const stretch = Math.min(MAX_STRETCH, Math.abs(velocity) * 0.055);
    scaleXTarget.set(HELD_SCALE_X + stretch);
    scaleYTarget.set(HELD_SCALE_Y - stretch * 0.55);
    if (stretchTimerRef.current !== null) {
      window.clearTimeout(stretchTimerRef.current);
    }
    stretchTimerRef.current = window.setTimeout(() => {
      stretchTimerRef.current = null;
      if (dragRef.current) {
        scaleXTarget.set(HELD_SCALE_X);
        scaleYTarget.set(HELD_SCALE_Y);
      }
    }, 90);

    const nextIndex = Math.min(
      TABS.length - 1,
      Math.max(0, Math.round(nextX / colW)),
    );
    if (hoverIndexRef.current !== nextIndex) {
      hoverIndexRef.current = nextIndex;
      setDragIndex(nextIndex);
      triggerHaptic(5);
    }
  };

  const endPillDrag = (
    e: ReactPointerEvent<HTMLDivElement>,
    cancelled: boolean,
  ) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    lastMoveRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore capture release errors.
    }

    const targetIndex = cancelled
      ? activeIndex
      : (hoverIndexRef.current ?? activeIndex);
    hoverIndexRef.current = null;
    setDragIndex(null);
    setDragging(false);
    // Back to normal size with a bouncy settle.
    resetShape();

    if (!cancelled && targetIndex !== activeIndex) {
      triggerHaptic(8);
      onChange(TABS[targetIndex].id);
    }
  };

  // The tab under the pill previews as selected while dragging.
  const highlightedIndex =
    dragging && dragIndex !== null ? dragIndex : activeIndex;

  return (
    <div
      aria-hidden={hiddenByKeyboard || undefined}
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[transform,opacity] duration-150 ease-out ${
        hiddenByKeyboard
          ? "translate-y-[130%] opacity-0"
          : "translate-y-0 opacity-100"
      }`}
    >
      <nav
        aria-label="Navegación principal"
        className={`liquid-glass-bar native-ui-control relative w-full max-w-[396px] rounded-full p-1.5 ${
          hiddenByKeyboard ? "pointer-events-none" : "pointer-events-auto"
        }`}
      >
        <div ref={trackRef} className="relative z-10 grid grid-cols-4 items-center">
          {trackWidth > 0 && (
            <>
              {/* Sliding selection pill — jelly-scaled, placed from the measured column width */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 z-0"
                style={{ width: colW, x: pillVisualX }}
              >
                <motion.span
                  className={`liquid-glass-pill absolute inset-x-[3px] inset-y-[3px] block rounded-full ${
                    dragging ? "liquid-glass-pill-dragging" : ""
                  }`}
                  style={{ scaleX: pillScaleX, scaleY: pillScaleY }}
                />
              </motion.div>

              {/* Invisible drag handle over the pill — press, move and release to pick a tab */}
              <motion.div
                aria-hidden="true"
                className="native-ui-control absolute inset-y-[3px] left-0 z-20 cursor-grab touch-none select-none active:cursor-grabbing"
                style={{ width: colW, x: pillX }}
                onPointerDown={handlePillPointerDown}
                onPointerMove={handlePillPointerMove}
                onPointerUp={(e) => endPillDrag(e, false)}
                onPointerCancel={(e) => endPillDrag(e, true)}
              >
                <span className="absolute inset-x-[3px] inset-y-0 rounded-full" />
              </motion.div>
            </>
          )}

          {TABS.map(({ id, label, Icon }, index) => {
            const isActive = activeTab === id;
            const isHighlighted = highlightedIndex === index;
            return (
              <button
                key={id}
                type="button"
                tabIndex={hiddenByKeyboard ? -1 : 0}
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  if (!isActive) {
                    triggerHaptic(7);
                    onChange(id);
                  }
                }}
                className={`group relative z-10 flex min-h-[52px] flex-col items-center justify-center rounded-full px-1 transition-colors ${
                  isHighlighted
                    ? "text-white"
                    : "text-[#9b9ba4] hover:text-[#d4d4d8]"
                }`}
              >
                <span className="flex flex-col items-center justify-center gap-0.5 transition-transform duration-150 ease-out group-active:scale-[0.92]">
                  <span className="relative flex items-center justify-center">
                    <Icon
                      className="h-[21px] w-[21px]"
                      strokeWidth={isHighlighted ? 2.25 : 1.7}
                    />
                    {id === "workout" && hasActiveWorkout && (
                      <span
                        className="absolute -top-0.5 -right-1.5 h-2 w-2 rounded-full bg-[#30d158] ring-2 ring-[#141414]"
                        aria-label="Entreno en curso"
                      />
                    )}
                  </span>
                  <span className="text-[10.5px] font-semibold tracking-[0.005em]">
                    {label}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
