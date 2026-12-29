import { EXERCISES } from "@/data/exercises";

export const EXERCISE_GIF_VERSION = "hd5";
const LOCAL_GIF_CACHE_NAME = `forma-exercise-media-${EXERCISE_GIF_VERSION}`;
const OLD_CACHE_PREFIX = "forma-exercise-";
const MAX_WARM_BLOBS = 72;

export function getExerciseGifNetworkUrl(exerciseId: string): string {
  return `/exercises/${exerciseId}.webp?v=${EXERCISE_GIF_VERSION}`;
}

interface BlobEntry {
  blobUrl: string;
  refs: number;
  lastUsed: number;
}

const blobCache = new Map<string, BlobEntry>();
const inflightMap = new Map<string, Promise<string>>();
let backgroundSyncStarted = false;

function pruneWarmBlobs() {
  if (blobCache.size <= MAX_WARM_BLOBS) return;
  const evictable: Array<[string, BlobEntry]> = [];
  for (const [id, entry] of blobCache.entries()) {
    if (entry.refs <= 0) {
      evictable.push([id, entry]);
    }
  }
  evictable.sort((a, b) => a[1].lastUsed - b[1].lastUsed);
  while (blobCache.size > MAX_WARM_BLOBS && evictable.length > 0) {
    const popped = evictable.shift();
    if (!popped) break;
    const [id, entry] = popped;
    URL.revokeObjectURL(entry.blobUrl);
    blobCache.delete(id);
  }
}

export function peekWarmExerciseGifUrl(exerciseId: string): string | null {
  const entry = blobCache.get(exerciseId);
  if (!entry) return null;
  entry.lastUsed = Date.now();
  return entry.blobUrl;
}

export function retainExerciseGifUrl(exerciseId: string): void {
  const entry = blobCache.get(exerciseId);
  if (entry) {
    entry.refs += 1;
    entry.lastUsed = Date.now();
  }
}

export function releaseExerciseGifUrl(exerciseId: string): void {
  const entry = blobCache.get(exerciseId);
  if (!entry) return;
  entry.refs = Math.max(0, entry.refs - 1);
  entry.lastUsed = Date.now();
  pruneWarmBlobs();
}

async function fetchAndCacheBlob(exerciseId: string): Promise<Blob | null> {
  const url = getExerciseGifNetworkUrl(exerciseId);
  const canUseCacheApi = typeof window !== "undefined" && "caches" in window;

  if (canUseCacheApi) {
    try {
      const cache = await window.caches.open(LOCAL_GIF_CACHE_NAME);
      const cachedResp = await cache.match(url);
      if (cachedResp && cachedResp.ok) {
        const blob = await cachedResp.blob();
        if (blob.size > 200) return blob;
      }

      const netResp = await fetch(url, { credentials: "same-origin" });
      if (!netResp.ok) return null;
      await cache.put(url, netResp.clone());
      return await netResp.blob();
    } catch {
      // Fallback to direct fetch below if CacheStorage quota/context fails
    }
  }

  try {
    const resp = await fetch(url, { credentials: "same-origin" });
    if (!resp.ok) return null;
    return await resp.blob();
  } catch {
    return null;
  }
}

/**
 * Resolves a local `blob:` URL from CacheStorage (downloading & persisting locally if needed),
 * falling back to the direct static URL if blobs are unavailable.
 */
export async function resolveLocalExerciseGifUrl(exerciseId: string): Promise<string> {
  const existing = blobCache.get(exerciseId);
  if (existing) {
    existing.lastUsed = Date.now();
    return existing.blobUrl;
  }

  const inflight = inflightMap.get(exerciseId);
  if (inflight) return inflight;

  const task = (async () => {
    try {
      const blob = await fetchAndCacheBlob(exerciseId);
      if (!blob || blob.size === 0) {
        return getExerciseGifNetworkUrl(exerciseId);
      }
      const already = blobCache.get(exerciseId);
      if (already) return already.blobUrl;

      const blobUrl = URL.createObjectURL(blob);
      blobCache.set(exerciseId, {
        blobUrl,
        refs: 0,
        lastUsed: Date.now(),
      });
      pruneWarmBlobs();
      return blobUrl;
    } finally {
      inflightMap.delete(exerciseId);
    }
  })();

  inflightMap.set(exerciseId, task);
  return task;
}

/**
 * Preloads a specific set of exercises (e.g. when opening a muscle bottom sheet or routine)
 * immediately into memory + local CacheStorage.
 */
export function preloadExerciseGifs(exerciseIds: string[]): void {
  for (const id of exerciseIds) {
    void resolveLocalExerciseGifUrl(id);
  }
}

/**
 * Silently downloads all 277 exercise animations into the device's local CacheStorage
 * in small background batches so offline & instant playback works everywhere.
 */
export function startBackgroundExerciseGifSync(): void {
  if (backgroundSyncStarted || typeof window === "undefined" || !("caches" in window)) {
    return;
  }
  backgroundSyncStarted = true;

  const runSync = async () => {
    try {
      // Force Service Worker update check so mobile PWA & Wear OS WebView pick up hd2 immediately
      if ("serviceWorker" in navigator) {
        void navigator.serviceWorker
          .getRegistrations()
          .then((regs) => regs.forEach((r) => void r.update()))
          .catch(() => undefined);
      }

      // Clean outdated GIF/media caches
      const names = await window.caches.keys();
      await Promise.all(
        names
          .filter((n) => n.startsWith(OLD_CACHE_PREFIX) && n !== LOCAL_GIF_CACHE_NAME)
          .map((n) => window.caches.delete(n)),
      );

      const cache = await window.caches.open(LOCAL_GIF_CACHE_NAME);
      const existingRequests = await cache.keys();
      const cachedUrls = new Set(existingRequests.map((req) => new URL(req.url).pathname + new URL(req.url).search));

      const missingIds = EXERCISES.map((e) => e.id).filter(
        (id) => !cachedUrls.has(getExerciseGifNetworkUrl(id)),
      );

      // Download in gentle batches of 4 so UI & network stay responsive
      const BATCH_SIZE = 4;
      for (let i = 0; i < missingIds.length; i += BATCH_SIZE) {
        const slice = missingIds.slice(i, i + BATCH_SIZE);
        await Promise.allSettled(
          slice.map(async (id) => {
            const url = getExerciseGifNetworkUrl(id);
            const hit = await cache.match(url);
            if (hit) return;
            const resp = await fetch(url, { credentials: "same-origin" });
            if (resp.ok) {
              await cache.put(url, resp);
            }
          }),
        );
      }
    } catch {
      // Ignore background sync errors when completely offline
    }
  };

  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(() => void runSync(), { timeout: 2200 });
  } else {
    globalThis.setTimeout(() => void runSync(), 1200);
  }
}
