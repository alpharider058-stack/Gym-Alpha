import type {
  ActiveWorkout,
  GymStoreState,
  ProgressEntry,
  Routine,
  UserProfile,
  WorkoutSession,
} from "@/types/gym";

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || "https://lapcrfeghhjuyhmatvnr.supabase.co";
const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_iQFK9uqU_TsTPTbjXkWwLg_Kp8bJ-93";

const SYNC_META_KEY = "forma.sync.meta.v1";

export interface SyncMeta {
  syncToken: string;
  lastSyncedAt: string | null;
  lastVersion: number;
  profileUpdatedAt: number;
  activeWorkoutUpdatedAt: number;
  deletedRoutineIds: string[];
  deletedWorkoutIds: string[];
  deletedProgressIds: string[];
  pendingPush: boolean;
}

export interface SyncPayload {
  profile: UserProfile;
  profileUpdatedAt: number;
  routines: Routine[];
  workouts: WorkoutSession[];
  activeWorkout: ActiveWorkout | null;
  activeWorkoutUpdatedAt: number;
  progressEntries: ProgressEntry[];
  deletedRoutineIds: string[];
  deletedWorkoutIds: string[];
  deletedProgressIds: string[];
  clientUpdatedAt: number;
}

export function loadSyncMeta(): SyncMeta | null {
  try {
    const raw = window.localStorage.getItem(SYNC_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SyncMeta>;
    if (!parsed.syncToken || typeof parsed.syncToken !== "string") return null;
    return {
      syncToken: parsed.syncToken,
      lastSyncedAt: parsed.lastSyncedAt ?? null,
      lastVersion: typeof parsed.lastVersion === "number" ? parsed.lastVersion : 0,
      profileUpdatedAt:
        typeof parsed.profileUpdatedAt === "number" ? parsed.profileUpdatedAt : 0,
      activeWorkoutUpdatedAt:
        typeof parsed.activeWorkoutUpdatedAt === "number"
          ? parsed.activeWorkoutUpdatedAt
          : 0,
      deletedRoutineIds: Array.isArray(parsed.deletedRoutineIds)
        ? parsed.deletedRoutineIds
        : [],
      deletedWorkoutIds: Array.isArray(parsed.deletedWorkoutIds)
        ? parsed.deletedWorkoutIds
        : [],
      deletedProgressIds: Array.isArray(parsed.deletedProgressIds)
        ? parsed.deletedProgressIds
        : [],
      pendingPush: Boolean(parsed.pendingPush),
    };
  } catch {
    return null;
  }
}

export function saveSyncMeta(meta: SyncMeta | null): void {
  try {
    if (!meta) {
      window.localStorage.removeItem(SYNC_META_KEY);
    } else {
      window.localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
    }
  } catch {
    // ignore storage quota errors
  }
}

async function callRpc<T>(fnName: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Error de red (${res.status})`);
  }
  return (await res.json()) as T;
}

/** Strips large base64 progress photos & API key before uploading to Supabase */
export function buildSyncPayload(state: GymStoreState, meta: SyncMeta): SyncPayload {
  return {
    profile: state.profile,
    profileUpdatedAt: meta.profileUpdatedAt,
    routines: state.routines,
    workouts: state.workouts,
    activeWorkout: state.activeWorkout,
    activeWorkoutUpdatedAt: meta.activeWorkoutUpdatedAt,
    progressEntries: state.progressEntries.map((p) => ({
      id: p.id,
      date: p.date,
      weightKg: p.weightKg,
      note: p.note,
    })),
    deletedRoutineIds: meta.deletedRoutineIds.slice(-100),
    deletedWorkoutIds: meta.deletedWorkoutIds.slice(-100),
    deletedProgressIds: meta.deletedProgressIds.slice(-100),
    clientUpdatedAt: Date.now(),
  };
}

/** Merges remote Supabase state into local state without losing offline changes */
export function mergeGymStates(
  local: GymStoreState,
  localMeta: SyncMeta,
  remoteRaw: Partial<SyncPayload> | null | undefined,
): { merged: GymStoreState; nextMeta: SyncMeta } {
  if (!remoteRaw || typeof remoteRaw !== "object" || !remoteRaw.profile) {
    return { merged: local, nextMeta: localMeta };
  }

  const deletedRoutines = new Set([
    ...localMeta.deletedRoutineIds,
    ...(Array.isArray(remoteRaw.deletedRoutineIds) ? remoteRaw.deletedRoutineIds : []),
  ]);
  const deletedWorkouts = new Set([
    ...localMeta.deletedWorkoutIds,
    ...(Array.isArray(remoteRaw.deletedWorkoutIds) ? remoteRaw.deletedWorkoutIds : []),
  ]);
  const deletedProgress = new Set([
    ...localMeta.deletedProgressIds,
    ...(Array.isArray(remoteRaw.deletedProgressIds) ? remoteRaw.deletedProgressIds : []),
  ]);

  // Routines: union by id, latest updatedAt wins
  const routineMap = new Map<string, Routine>();
  for (const r of local.routines) {
    if (!deletedRoutines.has(r.id)) routineMap.set(r.id, r);
  }
  for (const r of Array.isArray(remoteRaw.routines) ? remoteRaw.routines : []) {
    if (deletedRoutines.has(r.id)) continue;
    const prev = routineMap.get(r.id);
    if (!prev) {
      routineMap.set(r.id, r);
    } else {
      const prevTime = Date.parse(prev.updatedAt) || 0;
      const nextTime = Date.parse(r.updatedAt) || 0;
      if (nextTime >= prevTime) routineMap.set(r.id, r);
    }
  }

  // Workouts: union by id, newest completedAt first
  const workoutMap = new Map<string, WorkoutSession>();
  for (const w of local.workouts) {
    if (!deletedWorkouts.has(w.id)) workoutMap.set(w.id, w);
  }
  for (const w of Array.isArray(remoteRaw.workouts) ? remoteRaw.workouts : []) {
    if (!deletedWorkouts.has(w.id) && !workoutMap.has(w.id)) {
      workoutMap.set(w.id, w);
    }
  }
  const mergedWorkouts = Array.from(workoutMap.values()).sort(
    (a, b) => (Date.parse(b.completedAt) || 0) - (Date.parse(a.completedAt) || 0),
  );

  // Progress entries: union by id, preserve local photoDataUrl
  const progressMap = new Map<string, ProgressEntry>();
  for (const p of local.progressEntries) {
    if (!deletedProgress.has(p.id)) progressMap.set(p.id, p);
  }
  for (const p of Array.isArray(remoteRaw.progressEntries)
    ? remoteRaw.progressEntries
    : []) {
    if (deletedProgress.has(p.id)) continue;
    const prev = progressMap.get(p.id);
    if (!prev) {
      progressMap.set(p.id, p);
    } else if (!prev.photoDataUrl && p.photoDataUrl) {
      progressMap.set(p.id, { ...prev, photoDataUrl: p.photoDataUrl });
    }
  }
  const mergedProgress = Array.from(progressMap.values()).sort(
    (a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0),
  );

  // Profile: latest timestamp wins
  const remoteProfileAt =
    typeof remoteRaw.profileUpdatedAt === "number" ? remoteRaw.profileUpdatedAt : 0;
  const useRemoteProfile = remoteProfileAt > localMeta.profileUpdatedAt;
  const mergedProfile = useRemoteProfile
    ? { ...local.profile, ...remoteRaw.profile }
    : local.profile;
  const profileUpdatedAt = Math.max(localMeta.profileUpdatedAt, remoteProfileAt);

  // Active workout: latest timestamp wins
  const remoteActiveAt =
    typeof remoteRaw.activeWorkoutUpdatedAt === "number"
      ? remoteRaw.activeWorkoutUpdatedAt
      : 0;
  const useRemoteActive = remoteActiveAt > localMeta.activeWorkoutUpdatedAt;
  const mergedActive = useRemoteActive
    ? (remoteRaw.activeWorkout ?? null)
    : local.activeWorkout;
  const activeWorkoutUpdatedAt = Math.max(
    localMeta.activeWorkoutUpdatedAt,
    remoteActiveAt,
  );

  return {
    merged: {
      ...local,
      profile: mergedProfile,
      routines: Array.from(routineMap.values()),
      workouts: mergedWorkouts,
      activeWorkout: mergedActive,
      progressEntries: mergedProgress,
    },
    nextMeta: {
      ...localMeta,
      profileUpdatedAt,
      activeWorkoutUpdatedAt,
      deletedRoutineIds: Array.from(deletedRoutines).slice(-100),
      deletedWorkoutIds: Array.from(deletedWorkouts).slice(-100),
      deletedProgressIds: Array.from(deletedProgress).slice(-100),
    },
  };
}

export async function createPairingCode(
  state: GymStoreState,
  existingMeta: SyncMeta | null,
): Promise<{ code: string; expiresAt: string; meta: SyncMeta }> {
  const baseMeta: SyncMeta = existingMeta ?? {
    syncToken: "",
    lastSyncedAt: null,
    lastVersion: 0,
    profileUpdatedAt: Date.now(),
    activeWorkoutUpdatedAt: state.activeWorkout ? Date.now() : 0,
    deletedRoutineIds: [],
    deletedWorkoutIds: [],
    deletedProgressIds: [],
    pendingPush: false,
  };

  const payload = buildSyncPayload(state, baseMeta);
  const res = await callRpc<{
    sync_token: string;
    code: string;
    expires_at: string;
  }>("forma_create_pair", {
    p_sync_token: baseMeta.syncToken || null,
    p_state: payload,
  });

  const nextMeta: SyncMeta = {
    ...baseMeta,
    syncToken: res.sync_token,
    lastSyncedAt: new Date().toISOString(),
    pendingPush: false,
  };
  saveSyncMeta(nextMeta);
  return { code: res.code, expiresAt: res.expires_at, meta: nextMeta };
}

export async function claimPairingCode(
  code: string,
): Promise<
  | { ok: true; meta: SyncMeta; remoteState: Partial<SyncPayload> }
  | { ok: false; error: string }
> {
  const res = await callRpc<
    | {
        ok: true;
        sync_token: string;
        state: Partial<SyncPayload>;
        version: number;
        updated_at: string;
      }
    | { ok: false; error: string }
  >("forma_claim_pair", { p_code: code });

  if (!res.ok) {
    return { ok: false, error: res.error || "Código inválido" };
  }

  const meta: SyncMeta = {
    syncToken: res.sync_token,
    lastSyncedAt: res.updated_at || new Date().toISOString(),
    lastVersion: Number(res.version) || 1,
    profileUpdatedAt: res.state?.profileUpdatedAt ?? 0,
    activeWorkoutUpdatedAt: res.state?.activeWorkoutUpdatedAt ?? 0,
    deletedRoutineIds: res.state?.deletedRoutineIds ?? [],
    deletedWorkoutIds: res.state?.deletedWorkoutIds ?? [],
    deletedProgressIds: res.state?.deletedProgressIds ?? [],
    pendingPush: false,
  };
  saveSyncMeta(meta);
  return { ok: true, meta, remoteState: res.state ?? {} };
}

export async function pullRemoteState(
  syncToken: string,
): Promise<
  | { ok: true; version: number; updatedAt: string; state: Partial<SyncPayload> }
  | { ok: false; error: string }
> {
  const res = await callRpc<
    | {
        ok: true;
        version: number;
        updated_at: string;
        state: Partial<SyncPayload>;
      }
    | { ok: false; error: string }
  >("forma_get_state", { p_sync_token: syncToken });

  if (!res.ok) {
    return { ok: false, error: res.error || "Error al sincronizar" };
  }
  return {
    ok: true,
    version: Number(res.version) || 0,
    updatedAt: res.updated_at,
    state: res.state ?? {},
  };
}

export async function pushRemoteState(
  state: GymStoreState,
  meta: SyncMeta,
): Promise<{ ok: true; version: number; updatedAt: string } | { ok: false; error: string }> {
  const payload = buildSyncPayload(state, meta);
  const res = await callRpc<
    | { ok: true; version: number; updated_at: string }
    | { ok: false; error: string }
  >("forma_upsert_state", {
    p_sync_token: meta.syncToken,
    p_state: payload,
  });

  if (!res.ok) {
    return { ok: false, error: res.error || "Error al subir cambios" };
  }
  return {
    ok: true,
    version: Number(res.version) || meta.lastVersion,
    updatedAt: res.updated_at,
  };
}

/**
 * Bidirectional real-time event channel for Wear OS companion sync
 * (rest state, completed sets, live heart rate).
 * Works across tabs/WebViews via BroadcastChannel and native Wear bridge hooks.
 */
export type WearSyncEvent =
  | { type: "REST_STATE"; restEndsAt: number | null; restTotalSeconds: number }
  | { type: "SET_COMPLETED"; exerciseId: string; setId: string; completed: boolean; weightKg?: number; reps?: number }
  | { type: "HEART_RATE"; bpm: number; timestamp: number };

const WEAR_CHANNEL_NAME = "forma.wear.bridge.v1";

export function broadcastWearEvent(event: WearSyncEvent): void {
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(WEAR_CHANNEL_NAME);
      ch.postMessage(event);
      ch.close();
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("forma-wear-event", { detail: event }));
      const bridge = (window as unknown as { FormaWearBridge?: { postMessage?: (msg: string) => void } })
        .FormaWearBridge;
      bridge?.postMessage?.(JSON.stringify(event));
    }
  } catch {
    // Ignore channel errors on unsupported platforms
  }
}

export function subscribeWearEvents(handler: (event: WearSyncEvent) => void): () => void {
  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      ch = new BroadcastChannel(WEAR_CHANNEL_NAME);
      ch.onmessage = (e: MessageEvent<WearSyncEvent>) => {
        if (e.data && typeof e.data === "object" && "type" in e.data) {
          handler(e.data);
        }
      };
    }
  } catch {
    ch = null;
  }

  const onCustom = (e: Event) => {
    const detail = (e as CustomEvent<WearSyncEvent>).detail;
    if (detail && typeof detail === "object" && "type" in detail) {
      handler(detail);
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("forma-wear-event", onCustom);
  }

  return () => {
    ch?.close();
    if (typeof window !== "undefined") {
      window.removeEventListener("forma-wear-event", onCustom);
    }
  };
}
