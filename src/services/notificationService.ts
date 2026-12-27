import type { ProgressEntry, WorkoutSession } from "@/types/gym";

const LAST_WORKOUT_REMINDER_KEY = "forma.notif.lastWorkoutDate";
const LAST_MEASURE_REMINDER_KEY = "forma.notif.lastMeasureTs";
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

  const options: NotificationOptions = {
    body,
    icon: "/pwa-192x192.png",
    badge: "/pwa-192x192.png",
    tag,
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

export async function sendTestNotification(): Promise<void> {
  await showLocalNotification(
    "FORMA · Recordatorios activos",
    "Te avisaremos cuando toque entrenar y cada semana para registrar tu peso y foto.",
    "forma-test",
  );
}

/**
 * Evaluates reminder conditions locally when the app opens or returns to foreground:
 * 1. Daily workout reminder: if >= 1 full calendar day passed since the last workout (once per day).
 * 2. Weekly measurements & photo reminder: if >= 7 days passed since the last progress entry.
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

  // 1. Daily reminder for missed training day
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
        if (daysSince >= 1) {
          await showLocalNotification(
            "Hora de entrenar",
            daysSince === 1
              ? "Ayer descansaste. ¿Vamos a por la sesión de hoy?"
              : `Llevas ${daysSince} días sin entrenar. Mantén viva tu racha.`,
            "forma-workout-reminder",
          );
          window.localStorage.setItem(LAST_WORKOUT_REMINDER_KEY, todayKey);
        }
      }
    }
  } catch {
    // Ignore
  }

  // 2. Weekly reminder for weight & progress photo
  try {
    const lastMeasureRemTs = Number(window.localStorage.getItem(LAST_MEASURE_REMINDER_KEY) || "0");
    if (Date.now() - lastMeasureRemTs >= 7 * ONE_DAY) {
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
          "Registra tu peso actual y sube una foto en Medidas para seguir tu progreso.",
          "forma-measure-reminder",
        );
        window.localStorage.setItem(LAST_MEASURE_REMINDER_KEY, String(Date.now()));
      }
    }
  } catch {
    // Ignore
  }
}
