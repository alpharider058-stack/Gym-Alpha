import { useEffect, useRef, useState } from "react";
import { Dumbbell } from "lucide-react";
import {
  getExerciseGifNetworkUrl,
  peekWarmExerciseGifUrl,
  releaseExerciseGifUrl,
  resolveLocalExerciseGifUrl,
  retainExerciseGifUrl,
} from "@/services/exerciseMediaCache";
import type { Exercise } from "@/types/gym";

interface ExerciseAnimationProps {
  exerciseId: string;
  exerciseName?: string;
  size?: "sm" | "md" | "lg";
  eager?: boolean;
  className?: string;
}

export function ExerciseAnimation({
  exerciseId,
  exerciseName = "Animación del ejercicio",
  size = "sm",
  eager = false,
  className = "",
}: ExerciseAnimationProps) {
  const isLg = size === "lg";
  const isMd = size === "md";
  const isWear =
    typeof window !== "undefined" && window.location.pathname.startsWith("/wear");
  const shouldEagerLoad = eager || isLg || isMd || isWear;

  const containerRef = useRef<HTMLDivElement>(null);
  const [inViewport, setInViewport] = useState<boolean>(shouldEagerLoad);
  const [resolvedBlobSrc, setResolvedBlobSrc] = useState<string | null>(() =>
    peekWarmExerciseGifUrl(exerciseId),
  );
  const [failed, setFailed] = useState(false);
  const [usedNetworkFallback, setUsedNetworkFallback] = useState(false);

  // Sync state immediately if exerciseId changes
  const prevIdRef = useRef(exerciseId);
  if (prevIdRef.current !== exerciseId) {
    prevIdRef.current = exerciseId;
    setResolvedBlobSrc(peekWarmExerciseGifUrl(exerciseId));
    setFailed(false);
    setUsedNetworkFallback(false);
    if (shouldEagerLoad && !inViewport) {
      setInViewport(true);
    }
  }

  // Windowed IntersectionObserver for 277-item mobile catalog lists so WebKit stays fast
  useEffect(() => {
    if (shouldEagerLoad) {
      setInViewport(true);
      return;
    }
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInViewport(entry.isIntersecting);
        }
      },
      { rootMargin: "340px 0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldEagerLoad]);

  // Warm local CacheStorage blob in background (non-blocking — img displays immediately via CacheFirst URL!)
  useEffect(() => {
    if (!inViewport) return;
    let cancelled = false;
    let retained = false;

    const warm = peekWarmExerciseGifUrl(exerciseId);
    if (warm) {
      retainExerciseGifUrl(exerciseId);
      retained = true;
      setResolvedBlobSrc(warm);
    } else if (!isWear) {
      void resolveLocalExerciseGifUrl(exerciseId).then((url) => {
        if (cancelled) return;
        if (url.startsWith("blob:")) {
          retainExerciseGifUrl(exerciseId);
          retained = true;
          setResolvedBlobSrc(url);
        }
      });
    }

    return () => {
      cancelled = true;
      if (retained) {
        releaseExerciseGifUrl(exerciseId);
      }
    };
  }, [exerciseId, inViewport, isWear]);

  const sizeClasses = isLg
    ? "h-[184px] w-full rounded-[20px] p-2.5"
    : isMd
      ? "h-[138px] w-full p-2"
      : "h-[52px] w-[52px] rounded-[14px] p-1";

  const networkUrl = getExerciseGifNetworkUrl(exerciseId);
  const activeSrc =
    !usedNetworkFallback && resolvedBlobSrc ? resolvedBlobSrc : networkUrl;

  return (
    <div
      ref={containerRef}
      className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-[#161619] ring-1 ring-inset ring-white/[0.06] ${sizeClasses} ${className}`}
    >
      {failed ? (
        <Dumbbell
          className={isLg ? "h-8 w-8 text-[#52525b]" : "h-5 w-5 text-[#52525b]"}
          strokeWidth={1.7}
          aria-hidden="true"
        />
      ) : inViewport ? (
        <img
          key={`${exerciseId}-${usedNetworkFallback ? "net" : resolvedBlobSrc ? "blob" : "url"}`}
          src={activeSrc}
          alt={`Animación anatómica de ${exerciseName}`}
          loading={shouldEagerLoad ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
          onError={() => {
            if (!usedNetworkFallback && resolvedBlobSrc) {
              setUsedNetworkFallback(true);
            } else {
              setFailed(true);
            }
          }}
          className={
            isLg
              ? "h-full w-auto max-w-full select-none object-contain"
              : "h-full w-full select-none object-contain"
          }
        />
      ) : (
        <div
          aria-hidden="true"
          className="h-full w-full rounded-[inherit] bg-[#1c1c1e]/55 animate-pulse"
        />
      )}
    </div>
  );
}

export function getExerciseAnimationCaption(ex: Exercise): string {
  return ex.equipment;
}
