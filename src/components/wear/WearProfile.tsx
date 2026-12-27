import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  BellOff,
  ChevronLeft,
  Flame,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  Timer,
  Trash2,
  Unlink,
  Watch,
} from "lucide-react";
import {
  SessionBodyMap,
  getSessionMuscles,
} from "@/components/profile/SessionBodyMap";
import {
  areNotificationsEnabled,
  getNotificationPermission,
  requestNotificationPermission,
  sendTestNotification,
  setNotificationsEnabled,
} from "@/services/notificationService";
import type {
  BodyView,
  ProgressEntry,
  UserProfile,
  WorkoutSession,
} from "@/types/gym";
import {
  computeTrainingDayStreak,
  formatVolumeExact,
  formatWeight,
  triggerHaptic,
} from "@/utils/format";

interface WearProfileProps {
  profile: UserProfile;
  workouts: WorkoutSession[];
  progressEntries: ProgressEntry[];
  sync: {
    status: "unpaired" | "idle" | "syncing" | "error";
    isPaired: boolean;
    lastSyncedAt: string | null;
    disconnect: () => void;
    syncNow: () => Promise<boolean>;
  };
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onDeleteWorkout: (sessionId: string) => void;
  onAddProgressEntry: (entry: { weightKg: number; note?: string }) => void;
  onDeleteProgressEntry: (id: string) => void;
  onOpenPairing: () => void;
  onNotify: (msg: string) => void;
}

const APPLE_SPRING = { type: "spring" as const, stiffness: 380, damping: 30, mass: 0.8 };

function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--/--";
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Apple Watch-style concentric weekly + streak activity ring with ambient breathing */
function StreakActivityRing({
  streakDays,
  thisWeekCount,
  weeklyGoal,
}: {
  streakDays: number;
  thisWeekCount: number;
  weeklyGoal: number;
}) {
  const outerR = 31;
  const innerR = 23.5;
  const outerC = 2 * Math.PI * outerR;
  const innerC = 2 * Math.PI * innerR;
  const weekPct = Math.min(1, thisWeekCount / Math.max(1, weeklyGoal));
  const streakPct = Math.min(
    1,
    Math.max(0.14, ((streakDays % 7) || (streakDays > 0 ? 7 : 0)) / 7),
  );

  return (
    <div className="relative flex h-[78px] w-[78px] items-center justify-center">
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-1 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(245,158,11,0.14) 0%, rgba(225,29,72,0.06) 58%, transparent 100%)",
        }}
      />

      <svg className="relative h-full w-full -rotate-90" viewBox="0 0 78 78" aria-hidden="true">
        <circle
          cx="39"
          cy="39"
          r={outerR}
          fill="none"
          stroke="rgba(245,158,11,0.18)"
          strokeWidth="5.5"
        />
        <motion.circle
          cx="39"
          cy="39"
          r={outerR}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeDasharray={outerC}
          initial={{ strokeDashoffset: outerC }}
          animate={{ strokeDashoffset: outerC * (1 - streakPct) }}
          transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
        />

        <circle
          cx="39"
          cy="39"
          r={innerR}
          fill="none"
          stroke="rgba(48,209,88,0.16)"
          strokeWidth="5"
        />
        <motion.circle
          cx="39"
          cy="39"
          r={innerR}
          fill="none"
          stroke="#30d158"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={innerC}
          initial={{ strokeDashoffset: innerC }}
          animate={{ strokeDashoffset: innerC * (1 - weekPct) }}
          transition={{ duration: 1.0, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.div
          animate={{ scale: [1, 1.12, 1] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
        >
          <Flame className="h-3 w-3 text-[#f59e0b]" fill="#f59e0b" />
        </motion.div>
        <span className="mt-0.5 tabular-nums text-[15px] font-black leading-none text-[#f5f5f7]">
          {streakDays}
        </span>
        <span className="text-[7px] font-semibold uppercase tracking-[0.08em] text-[#8e8e93]">
          {streakDays === 1 ? "día" : "días"}
        </span>
      </div>
    </div>
  );
}

/** Crisp animated SVG sparkline with live pulsing endpoint dot */
function WeightSparkline({ entries }: { entries: ProgressEntry[] }) {
  const data = useMemo(() => {
    const ordered = [...entries].slice(0, 12).reverse();
    if (ordered.length < 2) return null;
    const weights = ordered.map((e) => e.weightKg);
    const minW = Math.min(...weights);
    const maxW = Math.max(...weights);
    const span = Math.max(0.5, maxW - minW);
    const w = 180;
    const h = 38;
    const pts = ordered.map((e, i) => ({
      x: (i / (ordered.length - 1)) * (w - 14) + 7,
      y: h - 6 - ((e.weightKg - minW) / span) * (h - 12),
    }));
    const last = pts[pts.length - 1];
    return {
      polyline: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "),
      last,
      delta: Math.round((weights[weights.length - 1] - weights[0]) * 10) / 10,
    };
  }, [entries]);

  if (!data) return null;

  return (
    <div className="rounded-[18px] bg-[#141414] px-3 py-2">
      <div className="mb-1 flex items-center justify-between text-[9.5px]">
        <span className="font-semibold uppercase tracking-[0.08em] text-[#8e8e93]">
          Tendencia
        </span>
        <span
          className={`tabular-nums font-bold ${
            data.delta === 0
              ? "text-[#a1a1aa]"
              : data.delta > 0
                ? "text-[#f59e0b]"
                : "text-[#30d158]"
          }`}
        >
          {data.delta > 0 ? `+${data.delta}` : data.delta} kg
        </span>
      </div>
      <svg viewBox="0 0 180 38" className="h-[36px] w-full overflow-visible">
        <motion.polyline
          fill="none"
          stroke="#30d158"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={data.polyline}
          initial={{ pathLength: 0, opacity: 0.35 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
        <motion.circle
          cx={data.last.x}
          cy={data.last.y}
          r={6}
          fill="#30d158"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: [0.8, 1.5, 0.8], opacity: [0.35, 0.08, 0.35] }}
          transition={{ delay: 0.65, duration: 2, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.circle
          cx={data.last.x}
          cy={data.last.y}
          r={2.8}
          fill="#f5f5f7"
          stroke="#30d158"
          strokeWidth="1.5"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.6, ...APPLE_SPRING }}
        />
      </svg>
    </div>
  );
}

export function WearProfile({
  profile,
  workouts,
  progressEntries,
  sync,
  onUpdateProfile,
  onDeleteWorkout,
  onAddProgressEntry,
  onDeleteProgressEntry,
  onOpenPairing,
  onNotify,
}: WearProfileProps) {
  const [subTab, setSubTab] = useState<"history" | "measures">("history");
  const [selectedSession, setSelectedSession] = useState<WorkoutSession | null>(null);
  const [detailView, setDetailView] = useState<BodyView>("front");
  const [addingWeight, setAddingWeight] = useState(false);
  const [weightDraft, setWeightDraft] = useState(profile.bodyWeightKg);
  const [noteDraft, setNoteDraft] = useState("");
  const [editingRest, setEditingRest] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.name);
  const [notifEnabled, setNotifEnabled] = useState(() => areNotificationsEnabled());

  const { streakDays, thisWeekCount } = useMemo(
    () => computeTrainingDayStreak(workouts),
    [workouts],
  );
  const defaultRest = profile.defaultRestSeconds ?? 90;

  const toggleNotif = async () => {
    triggerHaptic(8);
    const perm = getNotificationPermission();
    if (perm === "unsupported") {
      onNotify("No disponible en este reloj");
      return;
    }
    if (perm === "denied") {
      onNotify("Bloqueado en ajustes");
      return;
    }
    if (notifEnabled) {
      setNotificationsEnabled(false);
      setNotifEnabled(false);
      onNotify("Avisos desactivados");
      return;
    }
    const granted = perm === "granted" ? "granted" : await requestNotificationPermission();
    if (granted === "granted") {
      setNotificationsEnabled(true);
      setNotifEnabled(true);
      void sendTestNotification();
      onNotify("Avisos activados");
    } else {
      onNotify("Permiso no concedido");
    }
  };

  // Workout detail
  if (selectedSession) {
    const info = getSessionMuscles(selectedSession);
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.93, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={APPLE_SPRING}
        className="no-scrollbar h-full overflow-y-auto px-[11%] pt-[12%] pb-[22%]"
      >
        <div className="mx-auto flex max-w-[224px] items-center justify-between pb-1.5">
          <motion.button
            whileTap={{ scale: 0.88 }}
            type="button"
            onClick={() => setSelectedSession(null)}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.1] text-[#f5f5f7]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </motion.button>
          <span className="truncate px-2 text-[11.5px] font-bold text-[#f5f5f7]">
            {shortDate(selectedSession.completedAt)}
          </span>
          <motion.button
            whileTap={{ scale: 0.88 }}
            type="button"
            onClick={() => {
              onDeleteWorkout(selectedSession.id);
              setSelectedSession(null);
              onNotify("Sesión eliminada");
            }}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#ff453a]/15 text-[#ff453a]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </motion.button>
        </div>

        <p className="text-center text-[13px] font-extrabold text-[#f5f5f7]">
          {selectedSession.routineName}
        </p>

        <div className="mt-2 grid grid-cols-3 gap-1 text-center">
          <div className="rounded-xl bg-[#141419] py-1.5">
            <p className="tabular-nums text-[11.5px] font-bold text-[#f5f5f7]">
              {selectedSession.durationMinutes}m
            </p>
            <p className="text-[8.5px] text-[#8e8e93]">Tiempo</p>
          </div>
          <div className="rounded-xl bg-[#141419] py-1.5">
            <p className="tabular-nums text-[11.5px] font-bold text-[#f5f5f7]">
              {selectedSession.totalSets}
            </p>
            <p className="text-[8.5px] text-[#8e8e93]">Series</p>
          </div>
          <div className="rounded-xl bg-[#141419] py-1.5">
            <p className="tabular-nums text-[10px] font-bold text-[#f5f5f7]">
              {formatVolumeExact(selectedSession.totalVolumeKg)}
            </p>
            <p className="text-[8.5px] text-[#8e8e93]">Vol.</p>
          </div>
        </div>

        <div className="mt-2 flex flex-col items-center">
          <motion.button
            whileTap={{ scale: 0.9 }}
            type="button"
            onClick={() => setDetailView((v) => (v === "front" ? "back" : "front"))}
            className="mb-1 inline-flex items-center gap-1 rounded-full bg-[#17171d] px-2.5 py-0.5 text-[9.5px] font-semibold text-[#d4d4d8]"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            {detailView === "front" ? "Frente" : "Espalda"}
          </motion.button>
          <div className="h-[112px] w-[88px]">
            <SessionBodyMap
              primaryMuscles={info.primary}
              secondaryMuscles={info.secondary}
              view={detailView}
              className="h-full w-full"
            />
          </div>
        </div>

        <div className="mt-2 space-y-1.5">
          {selectedSession.exercises.map((ex, i) => (
            <motion.div
              key={`${ex.exerciseId}-${i}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className="rounded-[18px] border border-white/[0.07] bg-[#121216] px-2.5 py-1.5"
            >
              <p className="truncate text-[11px] font-semibold text-[#f5f5f7]">
                {ex.exerciseName}
              </p>
              <p className="mt-0.5 tabular-nums text-[9.5px] text-[#a1a1aa]">
                {ex.sets.map((s) => `${formatWeight(s.weightKg)}×${s.reps}`).join(" · ")}
              </p>
            </motion.div>
          ))}
        </div>
      </motion.div>
    );
  }

  // Rest timer circular dial screen
  if (editingRest) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={APPLE_SPRING}
        className="flex h-full flex-col items-center justify-center gap-2.5 px-[14%] text-center"
      >
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8e8e93]">
          Descanso entre series
        </p>
        <div className="flex w-full items-center justify-between rounded-full border border-white/[0.1] bg-[#141419] p-1">
          <motion.button
            whileTap={{ scale: 0.85 }}
            type="button"
            onClick={() => {
              triggerHaptic(7);
              onUpdateProfile({ defaultRestSeconds: Math.max(15, defaultRest - 15) });
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#24242d] text-[#f5f5f7]"
          >
            <Minus className="h-4 w-4" />
          </motion.button>
          <motion.span
            key={defaultRest}
            initial={{ scale: 0.8, y: -3, opacity: 0.5 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 520, damping: 24 }}
            className="tabular-nums text-[26px] font-black text-[#f5f5f7]"
          >
            {defaultRest}s
          </motion.span>
          <motion.button
            whileTap={{ scale: 0.85 }}
            type="button"
            onClick={() => {
              triggerHaptic(7);
              onUpdateProfile({ defaultRestSeconds: Math.min(300, defaultRest + 15) });
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#24242d] text-[#f5f5f7]"
          >
            <Plus className="h-4 w-4" />
          </motion.button>
        </div>

        <div className="grid w-full grid-cols-3 gap-1.5">
          {[60, 90, 120].map((s) => (
            <motion.button
              whileTap={{ scale: 0.9 }}
              key={s}
              type="button"
              onClick={() => {
                triggerHaptic(7);
                onUpdateProfile({ defaultRestSeconds: s });
              }}
              className={`rounded-full py-1.5 text-[11px] font-bold ${
                defaultRest === s
                  ? "bg-[#30d158] text-black"
                  : "bg-[#1a1a21] text-[#d4d4d8]"
              }`}
            >
              {s}s
            </motion.button>
          ))}
        </div>

        <motion.button
          whileTap={{ scale: 0.94 }}
          type="button"
          onClick={() => {
            setEditingRest(false);
            onNotify(`Descanso: ${defaultRest}s`);
          }}
          className="mt-1 w-full max-w-[144px] rounded-full bg-[#f5f5f7] py-2 text-[12px] font-bold text-black"
        >
          Listo
        </motion.button>
      </motion.div>
    );
  }

  // Weight logger dial (sin fotos)
  if (addingWeight) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={APPLE_SPRING}
        className="flex h-full flex-col items-center justify-center gap-2.5 px-[14%] text-center"
      >
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8e8e93]">
          Registrar peso
        </p>
        <div className="flex w-full items-center justify-between rounded-full border border-white/[0.1] bg-[#141419] p-1">
          <motion.button
            whileTap={{ scale: 0.85 }}
            type="button"
            onClick={() => {
              triggerHaptic(6);
              setWeightDraft((w) => Math.max(25, Math.round((w - 0.1) * 10) / 10));
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#24242d] text-[#f5f5f7]"
          >
            <Minus className="h-4 w-4" />
          </motion.button>
          <motion.span
            key={weightDraft}
            initial={{ scale: 0.84, opacity: 0.55 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 520, damping: 24 }}
            className="tabular-nums text-[20px] font-black text-[#f5f5f7]"
          >
            {weightDraft.toFixed(1)} kg
          </motion.span>
          <motion.button
            whileTap={{ scale: 0.85 }}
            type="button"
            onClick={() => {
              triggerHaptic(6);
              setWeightDraft((w) => Math.min(300, Math.round((w + 0.1) * 10) / 10));
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#24242d] text-[#f5f5f7]"
          >
            <Plus className="h-4 w-4" />
          </motion.button>
        </div>

        <input
          type="text"
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          placeholder="Nota opcional…"
          className="w-full rounded-full border border-white/[0.1] bg-[#141419] px-3 py-1.5 text-center text-[11px] text-[#f5f5f7] outline-none placeholder:text-[#6e6e73]"
        />

        <div className="flex w-full gap-1.5">
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={() => setAddingWeight(false)}
            className="flex-1 rounded-full bg-[#1a1a21] py-1.5 text-[11.5px] font-semibold text-[#a1a1aa]"
          >
            Cancelar
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={() => {
              onAddProgressEntry({ weightKg: weightDraft, note: noteDraft });
              setNoteDraft("");
              setAddingWeight(false);
              onNotify("Peso guardado");
            }}
            className="flex-1 rounded-full bg-[#30d158] py-1.5 text-[11.5px] font-bold text-black"
          >
            Guardar
          </motion.button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-[12%] pt-[12%] pb-[22%]">
      {/* Compact Concentric Activity Ring + Identity Hero */}
      <div className="flex flex-col items-center text-center">
        <StreakActivityRing
          streakDays={streakDays}
          thisWeekCount={thisWeekCount}
          weeklyGoal={profile.weeklyGoalDays || 4}
        />

        {editingProfile ? (
          <div className="mt-1.5 flex w-full max-w-[190px] gap-1">
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              className="min-w-0 flex-1 rounded-full bg-[#18181f] px-2.5 py-1 text-center text-[11.5px] font-semibold text-[#f5f5f7] outline-none"
            />
            <button
              type="button"
              onClick={() => {
                onUpdateProfile({ name: nameDraft.trim() || "Atleta" });
                setEditingProfile(false);
                onNotify("Guardado");
              }}
              className="rounded-full bg-[#f5f5f7] px-2.5 py-1 text-[10.5px] font-bold text-black"
            >
              OK
            </button>
          </div>
        ) : (
          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => {
              setNameDraft(profile.name);
              setEditingProfile(true);
            }}
            className="mt-1 text-[14.5px] font-extrabold tracking-tight text-[#f5f5f7]"
          >
            {profile.name}
          </motion.button>
        )}

        <p className="tabular-nums text-[10px] font-medium text-[#8e8e93]">
          {profile.bodyWeightKg} kg · {workouts.length} entrenos · {thisWeekCount}/
          {profile.weeklyGoalDays || 4} sem.
        </p>
      </div>

      {/* Balanced 2×2 Native Watch Control Tiles — borderless #141414 */}
      <div className="mx-auto mt-2.5 grid max-w-[242px] grid-cols-2 gap-1.5">
        <motion.button
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.03, ...APPLE_SPRING }}
          whileTap={{ scale: 0.92 }}
          type="button"
          onClick={() => {
            triggerHaptic(7);
            setEditingRest(true);
          }}
          className="flex flex-col items-start justify-between rounded-[18px] bg-[#141414] p-2.5 text-left"
        >
          <Timer className="h-3.5 w-3.5 text-[#94a3b8]" strokeWidth={2.2} />
          <div className="mt-1">
            <p className="tabular-nums text-[13px] font-bold leading-none text-white">
              {defaultRest}s
            </p>
            <p className="mt-0.5 text-[9px] font-medium text-[#8e8e93]">Descanso</p>
          </div>
        </motion.button>

        <motion.button
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.06, ...APPLE_SPRING }}
          whileTap={{ scale: 0.92 }}
          type="button"
          onClick={() => {
            triggerHaptic(7);
            setWeightDraft(profile.bodyWeightKg);
            setAddingWeight(true);
          }}
          className="flex flex-col items-start justify-between rounded-[18px] bg-[#141414] p-2.5 text-left"
        >
          <Scale className="h-3.5 w-3.5 text-[#f59e0b]" strokeWidth={2.2} />
          <div className="mt-1">
            <p className="tabular-nums text-[13px] font-bold leading-none text-white">
              {profile.bodyWeightKg}
            </p>
            <p className="mt-0.5 text-[9px] font-medium text-[#8e8e93]">Pesar (kg)</p>
          </div>
        </motion.button>

        <motion.button
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.09, ...APPLE_SPRING }}
          whileTap={{ scale: 0.92 }}
          type="button"
          onClick={() => void toggleNotif()}
          className={`flex flex-col items-start justify-between rounded-[18px] p-2.5 text-left ${
            notifEnabled ? "bg-[#111c14]" : "bg-[#141414]"
          }`}
        >
          {notifEnabled ? (
            <Bell className="h-3.5 w-3.5 text-[#30d158]" strokeWidth={2.2} />
          ) : (
            <BellOff className="h-3.5 w-3.5 text-[#8e8e93]" strokeWidth={2.2} />
          )}
          <div className="mt-1">
            <p className="text-[11.5px] font-bold leading-none text-white">
              {notifEnabled ? "Activos" : "Inactivos"}
            </p>
            <p className="mt-0.5 text-[9px] font-medium text-[#8e8e93]">Avisos</p>
          </div>
        </motion.button>

        {sync.isPaired ? (
          <motion.button
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12, ...APPLE_SPRING }}
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={() =>
              void sync.syncNow().then((ok) => onNotify(ok ? "Sincronizado" : "Offline"))
            }
            className="flex flex-col items-start justify-between rounded-[18px] bg-[#111c14] p-2.5 text-left"
          >
            <div className="flex w-full items-center justify-between">
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#30d158] ${
                  sync.status === "syncing" ? "animate-spin" : ""
                }`}
              />
              <span className="h-1.5 w-1.5 rounded-full bg-[#30d158]" />
            </div>
            <div className="mt-1">
              <p className="text-[11.5px] font-bold leading-none text-[#30d158]">
                Conectado
              </p>
              <p className="mt-0.5 text-[9px] font-medium text-[#8e8e93]">Toca sync</p>
            </div>
          </motion.button>
        ) : (
          <motion.button
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12, ...APPLE_SPRING }}
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={() => {
              triggerHaptic(7);
              onOpenPairing();
            }}
            className="flex flex-col items-start justify-between rounded-[18px] bg-[#1c1c1e] p-2.5 text-left"
          >
            <Watch className="h-3.5 w-3.5 text-white" strokeWidth={2.2} />
            <div className="mt-1">
              <p className="text-[11.5px] font-bold leading-none text-white">
                Vincular
              </p>
              <p className="mt-0.5 text-[9px] font-medium text-[#8e8e93]">Con móvil</p>
            </div>
          </motion.button>
        )}
      </div>

      {/* Sliding Sub-tabs: Historial | Medidas */}
      <div className="mx-auto mt-2.5 grid max-w-[190px] grid-cols-2 rounded-full bg-[#141414] p-0.5">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            setSubTab("history");
          }}
          className={`relative rounded-full py-1 text-[10.5px] font-bold transition-colors ${
            subTab === "history" ? "text-black" : "text-[#8e8e93]"
          }`}
        >
          {subTab === "history" && (
            <motion.span
              layoutId="wearProfilePill"
              transition={{ type: "spring", stiffness: 480, damping: 32 }}
              className="absolute inset-0 rounded-full bg-white"
            />
          )}
          <span className="relative z-10">Historial</span>
        </button>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            setSubTab("measures");
          }}
          className={`relative rounded-full py-1 text-[10.5px] font-bold transition-colors ${
            subTab === "measures" ? "text-black" : "text-[#8e8e93]"
          }`}
        >
          {subTab === "measures" && (
            <motion.span
              layoutId="wearProfilePill"
              transition={{ type: "spring", stiffness: 480, damping: 32 }}
              className="absolute inset-0 rounded-full bg-white"
            />
          )}
          <span className="relative z-10">Medidas</span>
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {subTab === "history" ? (
          <motion.div
            key="history"
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="mt-2 space-y-1.5"
          >
            {workouts.length === 0 ? (
              <p className="py-3 text-center text-[10.5px] text-[#8e8e93]">
                Sin sesiones todavía.
              </p>
            ) : (
              workouts.slice(0, 12).map((w, idx) => {
                const info = getSessionMuscles(w);
                return (
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(idx * 0.03, 0.18), ...APPLE_SPRING }}
                    key={w.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(7);
                      setDetailView(info.defaultView);
                      setSelectedSession(w);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[18px] bg-[#141414] p-2 text-left"
                  >
                    <div className="flex h-[46px] w-[36px] shrink-0 items-center justify-center rounded-xl bg-black/50 p-0.5">
                      <SessionBodyMap
                        primaryMuscles={info.primary}
                        secondaryMuscles={info.secondary}
                        view={info.defaultView}
                        className="h-full w-full"
                        thumbnail
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[11.5px] font-bold text-[#f5f5f7]">
                          {w.routineName}
                        </p>
                        <span className="shrink-0 tabular-nums text-[9.5px] font-semibold text-[#8e8e93]">
                          {shortDate(w.completedAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 tabular-nums text-[9.5px] text-[#a1a1aa]">
                        {w.durationMinutes} min · {w.totalSets} series ·{" "}
                        {formatVolumeExact(w.totalVolumeKg)}
                      </p>
                    </div>
                  </motion.button>
                );
              })
            )}
          </motion.div>
        ) : (
          <motion.div
            key="measures"
            initial={{ opacity: 0, x: 6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="mt-2 space-y-1.5"
          >
            <WeightSparkline entries={progressEntries} />

            <motion.button
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={() => {
                triggerHaptic(7);
                setWeightDraft(profile.bodyWeightKg);
                setAddingWeight(true);
              }}
              className="mx-auto flex w-full max-w-[172px] items-center justify-center gap-1 rounded-full bg-white py-1.5 text-[11px] font-bold text-black"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
              Registrar peso
            </motion.button>

            {progressEntries.length === 0 ? (
              <p className="py-2 text-center text-[10.5px] text-[#8e8e93]">
                Sin registros de peso todavía.
              </p>
            ) : (
              progressEntries.map((entry, idx) => {
                const prev = progressEntries[idx + 1];
                const diff = prev
                  ? Math.round((entry.weightKg - prev.weightKg) * 10) / 10
                  : null;
                return (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.025 }}
                    className="flex items-center justify-between rounded-[16px] bg-[#141414] px-2.5 py-1.5"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="tabular-nums text-[12px] font-bold text-[#f5f5f7]">
                        {entry.weightKg} kg
                        {diff !== null && diff !== 0 && (
                          <span
                            className={`ml-1.5 text-[9.5px] font-bold ${
                              diff > 0 ? "text-[#ff9f0a]" : "text-[#30d158]"
                            }`}
                          >
                            {diff > 0 ? `+${diff}` : diff}
                          </span>
                        )}
                      </p>
                      <p className="truncate text-[9px] text-[#8e8e93]">
                        {shortDate(entry.date)}
                        {entry.note ? ` · ${entry.note}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteProgressEntry(entry.id)}
                      className="p-1 text-[#ff453a]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </motion.div>
                );
              })
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {sync.isPaired && (
        <button
          type="button"
          onClick={() => {
            sync.disconnect();
            onNotify("Reloj desvinculado");
          }}
          className="mx-auto mt-3 flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-semibold text-[#ff453a]/85 active:opacity-70"
        >
          <Unlink className="h-3 w-3" />
          Desvincular reloj
        </button>
      )}
    </div>
  );
}
