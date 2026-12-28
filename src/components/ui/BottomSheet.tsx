import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useDragControls, type PanInfo } from "framer-motion";
import { X } from "lucide-react";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxHeightClass?: string;
}

// Track concurrent open sheets so closing one never unlocks body while another is open
let openSheetCount = 0;

export function BottomSheet({
  open,
  onClose,
  title,
  children,
  footer,
  maxHeightClass = "max-h-[84dvh]",
}: BottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const dragControls = useDragControls();

  useEffect(() => {
    if (!open) return;
    const savedScrollY = window.scrollY;
    openSheetCount += 1;

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    // Guarantee zero scroll jump on open
    if (window.scrollY !== savedScrollY) {
      window.scrollTo(0, savedScrollY);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);

    const focusTimer = window.setTimeout(() => {
      sheetRef.current?.focus({ preventScroll: true });
      if (window.scrollY !== savedScrollY) {
        window.scrollTo(0, savedScrollY);
      }
    }, 40);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      openSheetCount = Math.max(0, openSheetCount - 1);
      if (openSheetCount === 0) {
        document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
        if (Math.abs(window.scrollY - savedScrollY) > 2) {
          window.scrollTo(0, savedScrollY);
        }
      }
    };
  }, [open]);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 90 || info.velocity.y > 480) {
      onClose();
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          {/* Scrim — sits cleanly above floating TabBar (z-40) and prevents touch scroll bleed */}
          <motion.div
            className="absolute inset-0 touch-none bg-black/75 backdrop-blur-[8px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={onClose}
          />

          {/* Sheet surface — drag-to-dismiss ONLY from header/grabber so inner scroll never gets hijacked */}
          <motion.div
            ref={sheetRef}
            tabIndex={-1}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.45 }}
            onDragEnd={handleDragEnd}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{
              type: "spring",
              damping: 32,
              stiffness: 260,
              mass: 1,
            }}
            className={`relative z-10 flex w-full max-w-[440px] ${maxHeightClass} flex-col overflow-hidden rounded-t-[28px] border-t border-white/[0.08] bg-[#121214] text-[#f5f5f7] shadow-[0_-20px_56px_rgba(0,0,0,0.85)] outline-none`}
          >
            {/* Draggable iOS Grabber + Header */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="shrink-0 touch-none cursor-grab select-none active:cursor-grabbing"
            >
              <div className="flex items-center justify-center pt-2.5 pb-1">
                <div className="h-1 w-9 rounded-full bg-white/24" />
              </div>

              <div className="flex items-center justify-between px-5 pt-2 pb-3">
                <h2 className="pr-3 text-[20px] font-bold tracking-[-0.02em] text-white">
                  {title}
                </h2>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  aria-label="Cerrar"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1c1c1e] text-[#a1a1aa] transition-colors active:scale-95 hover:text-white"
                >
                  <X className="h-4.5 w-4.5" strokeWidth={1.9} />
                </button>
              </div>
            </div>

            {/* Scrollable body — completely free for mouse wheel, scrollbar & touch drag */}
            <div
              className={`min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 ${
                footer
                  ? "pb-4"
                  : "pb-[calc(1.35rem+env(safe-area-inset-bottom))]"
              }`}
              style={{ WebkitOverflowScrolling: "touch" }}
            >
              {children}
            </div>

            {/* Optional pinned footer (stays always visible at bottom of sheet) */}
            {footer && (
              <div className="shrink-0 border-t border-white/[0.06] bg-[#121214] px-5 pt-3 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
