import type { WorkoutSession } from "@/types/gym";

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function triggerHaptic(ms = 10): void {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(ms);
    }
  } catch {
    // Gracefully ignored on iOS Safari without Vibration API
  }
}

export function formatWeight(kg: number): string {
  if (!Number.isFinite(kg) || kg <= 0) return "PC";
  const rounded = Math.round(kg * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded} kg` : `${rounded.toFixed(1)} kg`;
}

export function formatVolume(kg: number): string {
  if (!Number.isFinite(kg) || kg <= 0) return "0 kg";
  if (kg >= 1000) {
    return `${(kg / 1000).toLocaleString("es-ES", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} t`;
  }
  return `${Math.round(kg).toLocaleString("es-ES")} kg`;
}

export function formatVolumeExact(kg: number): string {
  return `${Math.round(kg).toLocaleString("es-ES", { useGrouping: true })} kg`;
}

export function formatRelativeDate(iso: string | null): string {
  if (!iso) return "Sin registro";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Sin registro";

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDate) / 86400000);

  if (diffDays === 0) return "Hoy";
  if (diffDays === 1) return "Ayer";
  if (diffDays > 1 && diffDays < 7) return `Hace ${diffDays} días`;

  return date.toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
  });
}

export function formatSessionDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/**
 * Counts distinct training days in the active streak allowing rest days in between
 * (e.g., train day 1, rest 2 days, train day 4 -> streak = 2 days).
 * Resets only if more than 4 days have elapsed between consecutive sessions or since the last session.
 */
export function computeTrainingDayStreak(workouts: WorkoutSession[]): {
  streakDays: number;
  thisWeekCount: number;
} {
  if (workouts.length === 0) return { streakDays: 0, thisWeekCount: 0 };

  const startOfDay = (date: Date): number =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

  const ONE_DAY = 86400000;
  const MAX_GAP_DAYS = 4;

  const uniqueDays = Array.from(
    new Set(
      workouts
        .map((w) => {
          const d = new Date(w.completedAt);
          return Number.isNaN(d.getTime()) ? null : startOfDay(d);
        })
        .filter((t): t is number => t !== null),
    ),
  ).sort((a, b) => b - a); // newest first

  const now = new Date();
  const today = startOfDay(now);
  const weekDay = (now.getDay() + 6) % 7; // Monday = 0
  const weekStart = today - weekDay * ONE_DAY;
  const thisWeekCount = workouts.filter((w) => {
    const d = new Date(w.completedAt);
    return !Number.isNaN(d.getTime()) && startOfDay(d) >= weekStart;
  }).length;

  if (uniqueDays.length === 0) return { streakDays: 0, thisWeekCount };

  const gapFromToday = Math.round((today - uniqueDays[0]) / ONE_DAY);
  if (gapFromToday > MAX_GAP_DAYS) {
    return { streakDays: 0, thisWeekCount };
  }

  let streakDays = 1;
  for (let i = 1; i < uniqueDays.length; i++) {
    const gap = Math.round((uniqueDays[i - 1] - uniqueDays[i]) / ONE_DAY);
    if (gap <= MAX_GAP_DAYS) {
      streakDays += 1;
    } else {
      break;
    }
  }

  return { streakDays, thisWeekCount };
}

/** Kept for compatibility where existing callers import computeWeeklyStreak */
export function computeWeeklyStreak(workouts: WorkoutSession[]): {
  streakWeeks: number;
  thisWeekCount: number;
} {
  const { streakDays, thisWeekCount } = computeTrainingDayStreak(workouts);
  return { streakWeeks: streakDays, thisWeekCount };
}

/** Compresses an uploaded image file to a lightweight JPEG DataURL suitable for localStorage */
export function compressImageToDataUrl(
  file: File,
  maxDimension = 720,
  quality = 0.72,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Formato de imagen no compatible."));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("No se pudo procesar la imagen."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
