import { useEffect, useState } from "react";

export interface VisualViewportState {
  /** Exact visible viewport height in CSS pixels (shrinks when iOS/Android keyboard opens) */
  height: number;
  /** Top offset of visual viewport relative to layout viewport */
  offsetTop: number;
  /** Estimated virtual keyboard height in px */
  keyboardOffset: number;
  /** True when virtual keyboard is visibly open */
  isKeyboardOpen: boolean;
}

function readViewportState(textInputFocused: boolean): VisualViewportState {
  if (typeof window === "undefined") {
    return { height: 800, offsetTop: 0, keyboardOffset: 0, isKeyboardOpen: false };
  }
  const vv = window.visualViewport;
  if (!vv) {
    return {
      height: window.innerHeight,
      offsetTop: 0,
      keyboardOffset: 0,
      isKeyboardOpen: textInputFocused,
    };
  }

  const fullHeight = Math.max(window.innerHeight, document.documentElement.clientHeight);
  const rawKeyboard = Math.max(0, Math.round(fullHeight - (vv.height + vv.offsetTop)));
  const isKeyboardOpen = rawKeyboard > 90 || (textInputFocused && rawKeyboard > 40);

  return {
    height: Math.round(vv.height),
    offsetTop: Math.round(vv.offsetTop),
    keyboardOffset: rawKeyboard,
    isKeyboardOpen,
  };
}

function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "TEXTAREA") return true;
  if (tag === "INPUT") {
    const type = (el as HTMLInputElement).type;
    return !["button", "checkbox", "radio", "range", "submit", "reset", "file"].includes(type);
  }
  return (el as HTMLElement).isContentEditable === true;
}

/**
 * Synchronizes UI with iOS Safari / standalone PWA & Android virtual keyboard via `visualViewport`,
 * and repairs iOS WebKit's infamous bug where closing the virtual keyboard leaves `window.scrollY`
 * or fixed bottom bars (`position: fixed; bottom: 0`) shifted upward.
 */
export function useVisualViewport(lockWindowScrollToZero = false): VisualViewportState {
  const [state, setState] = useState<VisualViewportState>(() =>
    readViewportState(typeof document !== "undefined" && isEditableElement(document.activeElement)),
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    const vv = window.visualViewport;
    let settleTimers: number[] = [];

    const clearSettleTimers = () => {
      for (const t of settleTimers) window.clearTimeout(t);
      settleTimers = [];
    };

    const repairViewportScroll = () => {
      if (lockWindowScrollToZero) {
        if (window.scrollY !== 0 || window.scrollX !== 0) {
          window.scrollTo(0, 0);
        }
        if (document.documentElement.scrollTop !== 0) {
          document.documentElement.scrollTop = 0;
        }
        if (document.body.scrollTop !== 0) {
          document.body.scrollTop = 0;
        }
        return;
      }

      // Only clamp past the real bottom (leftover iOS keyboard offset).
      // A negative scrollY is normal iOS rubber-band overscroll at the top:
      // calling scrollTo(0, 0) there fights the gesture and makes the page shake.
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      if (window.scrollY > maxScroll + 1) {
        window.scrollTo(0, maxScroll);
      }
    };

    const update = () => {
      const focused = isEditableElement(document.activeElement);
      const next = readViewportState(focused);
      setState((prev) => {
        if (
          prev.height === next.height &&
          prev.offsetTop === next.offsetTop &&
          prev.keyboardOffset === next.keyboardOffset &&
          prev.isKeyboardOpen === next.isKeyboardOpen
        ) {
          return prev;
        }
        return next;
      });

      // Never write window scroll during normal scrolling — only repair while the
      // window is intentionally locked (Coach IA) or after the keyboard closes.
      if (lockWindowScrollToZero) {
        repairViewportScroll();
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      if (isEditableElement(e.target as Element | null)) {
        clearSettleTimers();
        update();
        settleTimers.push(window.setTimeout(update, 120));
        settleTimers.push(window.setTimeout(update, 300));
      }
    };

    const onFocusOut = () => {
      clearSettleTimers();
      // iOS WebKit animates keyboard dismissal over ~260ms; reset viewport at each stage
      for (const delay of [0, 50, 140, 260, 400]) {
        settleTimers.push(
          window.setTimeout(() => {
            if (!isEditableElement(document.activeElement)) {
              repairViewportScroll();
            }
            update();
          }, delay),
        );
      }
    };

    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);

    return () => {
      clearSettleTimers();
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, [lockWindowScrollToZero]);

  return state;
}
