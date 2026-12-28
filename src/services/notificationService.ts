import type { ProgressEntry, WorkoutSession } from "@/types/gym";

const LAST_WORKOUT_REMINDER_KEY = "forma.notif.lastWorkoutDate";
const LAST_MEASURE_REMINDER_KEY = "forma.notif.lastMeasureTs";
const MEASURE_WEEKDAY_KEY = "forma.notif.measureWeekday";
const ENABLED_KEY = "forma.notif.enabled";

export function isNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function getNotificationPermission(): NotificationPermission | "unsupported" {
  if (!isNotificationSupported()) return "unsupported";
  return Notification.permission;
}

export function areNotificationsEnabled(): boolean {
  if (!isNotificationSupported()) return false;
  if (Notification.permission !== "granted") return false;
  return window.localStorage.getItem(ENABLED_KEY) !== "false";
}

export function setNotificationsEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(ENABLED_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore storage errors
  }
}

export async function requestNotificationPermission(): Promise<
  NotificationPermission | "unsupported"
> {
  if (!isNotificationSupported()) return "unsupported";
  try {
    const perm = await Notification.requestPermission();
    if (perm === "granted") setNotificationsEnabled(true);
    return perm;
  } catch {
    return Notification.permission;
  }
}

async function showLocalNotification(title: string, body: string, tag: string): Promise<void> {
  if (!isNotificationSupported() || Notification.permission !== "granted") return;

  const options: NotificationOptions & { vibrate?: number[] } = {
    body,
    icon: "/pwa-192x192.png",
    badge: "/pwa-192x192.png",
    tag,
    vibrate: [200, 100, 200],
  };

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, options);
        return;
      }
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    new Notification(title, options);
  } catch {
    // Gracefully ignored if blocked by platform
  }
}

let restTimerId: number | null = null;

export function cancelScheduledRestNotification(): void {
  if (restTimerId !== null) {
    window.clearTimeout(restTimerId);
    restTimerId = null;
  }
}

export async function sendRestFinishedNotification(exerciseName?: string): Promise<void> {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([200, 100, 200, 100, 300]);
    }
  } catch {
    // Ignore vibration errors
  }

  const body = exerciseName
    ? `Descanso terminado. Siguiente serie de ${exerciseName}.`
    : "Descanso terminado. ¡A por la siguiente serie!";

  await showLocalNotification("FORMA · Descanso finalizado", body, "forma-rest-timer");
}

export function scheduleRestNotification(restEndsAt: number, exerciseName?: string): void {
  cancelScheduledRestNotification();
  const delay = restEndsAt - Date.now();
  if (delay <= 0) return;
  restTimerId = window.setTimeout(() => {
    restTimerId = null;
    void sendRestFinishedNotification(exerciseName);
  }, delay);
}

export async function sendTestNotification(): Promise<void> {
  await showLocalNotification(
    "FORMA · Recordatorios activos",
    "Te avisaremos cada 2 días si no has entrenado y cada semana el mismo día para tu peso y foto.",
    "forma-test",
  );
}

/**
 * Evaluates reminder conditions locally when the app opens or returns to foreground:
 * 1. Workout reminder: every 2 days if the user hasn't trained (daysSince >= 2).
 * 2. Weekly measurements & photo reminder: every 7 days on the same weekday.
 *
 * NOTE: A pure client-side PWA cannot wake up the device when completely closed
 * without a backend Web Push server (VAPID). These checks run on app open / foreground resume.
 */
export async function checkAndSendReminders(
  workouts: WorkoutSession[],
  progressEntries: ProgressEntry[],
): Promise<void> {
  if (!areNotificationsEnabled()) return;

  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const ONE_DAY = 86400000;

  // 1. Workout reminder every 2 days if no training occurred
  try {
    const lastSentDate = window.localStorage.getItem(LAST_WORKOUT_REMINDER_KEY);
    if (lastSentDate !== todayKey && workouts.length > 0) {
      const newestWorkoutTs = Math.max(
        ...workouts.map((w) => new Date(w.completedAt).getTime()).filter((t) => !Number.isNaN(t)),
      );
      if (Number.isFinite(newestWorkoutTs)) {
        const wd = new Date(newestWorkoutTs);
        const workoutDayStart = new Date(wd.getFullYear(), wd.getMonth(), wd.getDate()).getTime();
        const daysSince = Math.round((startOfToday - workoutDayStart) / ONE_DAY);
        if (daysSince >= 2) {
          await showLocalNotification(
            "Hora de entrenar",
            `Llevas ${daysSince} días sin entrenar. ¿Vamos a por la sesión de hoy?`,
            "forma-workout-reminder",
          );
          window.localStorage.setItem(LAST_WORKOUT_REMINDER_KEY, todayKey);
        }
      }
    }
  } catch {
    // Ignore
  }

  // 2. Weekly reminder on the same weekday for weight & progress photo
  try {
    let targetWeekdayRaw = window.localStorage.getItem(MEASURE_WEEKDAY_KEY);
    if (targetWeekdayRaw === null) {
      const fallbackDay =
        progressEntries.length > 0
          ? new Date(progressEntries[0].date).getDay()
          : now.getDay();
      targetWeekdayRaw = String(Number.isNaN(fallbackDay) ? now.getDay() : fallbackDay);
      window.localStorage.setItem(MEASURE_WEEKDAY_KEY, targetWeekdayRaw);
    }
    const targetWeekday = Number(targetWeekdayRaw);
    const isTargetDay = now.getDay() === targetWeekday;

    const lastMeasureRemTs = Number(window.localStorage.getItem(LAST_MEASURE_REMINDER_KEY) || "0");
    const elapsedSinceLastRem = Date.now() - lastMeasureRemTs;

    if ((isTargetDay && elapsedSinceLastRem >= 6 * ONE_DAY) || elapsedSinceLastRem >= 8 * ONE_DAY) {
      const newestEntryTs =
        progressEntries.length > 0
          ? Math.max(
              ...progressEntries
                .map((p) => new Date(p.date).getTime())
                .filter((t) => !Number.isNaN(t)),
            )
          : 0;
      const daysSinceMeasure =
        newestEntryTs > 0 ? Math.floor((Date.now() - newestEntryTs) / ONE_DAY) : 999;

      if (daysSinceMeasure >= 7) {
        await showLocalNotification(
          "Revisión semanal",
          "Actualiza tu peso y sube una foto en Medidas para seguir tu progreso.",
          "forma-measure-reminder",
        );
        window.localStorage.setItem(LAST_MEASURE_REMINDER_KEY, String(Date.now()));
      }
    }
  } catch {
    // Ignore
  }
}
