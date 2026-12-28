import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { preloadAnatomyLabels } from "@/components/body/AnatomyFigure";
import { CoachView } from "@/components/coach/CoachView";
import { IntroSplash } from "@/components/layout/IntroSplash";
import { TabBar } from "@/components/layout/TabBar";
import { ProfileView } from "@/components/profile/ProfileView";
import { RangesView } from "@/components/ranges/RangesView";
import { WearApp } from "@/components/wear/WearApp";
import { ActiveWorkoutView } from "@/components/workout/ActiveWorkoutView";
import { WorkoutSummaryModal } from "@/components/workout/WorkoutSummaryModal";
import { WorkoutView } from "@/components/workout/WorkoutView";
import { useVisualViewport } from "@/hooks/useVisualViewport";
import { startBackgroundExerciseGifSync } from "@/services/exerciseMediaCache";
import { checkAndSendReminders } from "@/services/notificationService";
import { useGymStore } from "@/store/useGymStore";
import type { TabId, WorkoutFinishSummary } from "@/types/gym";

export function App() {
  const {
    state,
    muscleStatuses,
    sync,
    updateProfile,
    saveRoutine,
    deleteRoutine,
    saveProposedRoutine,
    startRoutine,
    startEphemeralWorkout,
    addExerciseToActiveWorkout,
    setActiveExerciseIndex,
    updateActiveSet,
    toggleActiveSetComplete,
    applyProgressiveOverload,
    restoreActiveExerciseSets,
    extendRestTimer,
    clearRestTimer,
    addSetToActiveExercise,
    removeSetFromActiveExercise,
    finishActiveWorkout,
    cancelActiveWorkout,
    deleteWorkout,
    addProgressEntry,
    deleteProgressEntry,
    appendChatMessage,
    clearChat,
  } = useGymStore();

  const [activeTab, setActiveTab] = useState<TabId>("ranges");
  const [visitedTabs, setVisitedTabs] = useState<Set<TabId>>(
    () => new Set<TabId>(["ranges"]),
  );
  const [workoutOverlayOpen, setWorkoutOverlayOpen] = useState<boolean>(
    () => state.activeWorkout !== null,
  );
  const [finishSummary, setFinishSummary] = useState<WorkoutFinishSummary | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Preserve independent scroll position per tab & prevent iOS Coach IA keyboard from shifting window scroll
  const tabScrollMapRef = useRef<Record<TabId, number>>({
    ranges: 0,
    workout: 0,
    coach: 0,
    profile: 0,
  });

  const viewport = useVisualViewport(activeTab === "coach");

  const switchTab = useCallback((nextTab: TabId) => {
    setActiveTab((prevTab) => {
      if (prevTab !== "coach" && typeof window !== "undefined") {
        tabScrollMapRef.current[prevTab] = window.scrollY;
      }
      return nextTab;
    });
    setVisitedTabs((prev) => {
      if (prev.has(nextTab)) return prev;
      const next = new Set(prev);
      next.add(nextTab);
      return next;
    });
  }, []);

  // Lock root window scroll to 0 on Coach IA (since Coach IA manages its own inner messages scroller)
  // and restore exact saved scroll position when returning to scrollable tabs
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (activeTab === "coach") {
      window.scrollTo(0, 0);
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
      return () => {
        document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
      };
    }

    const targetY = tabScrollMapRef.current[activeTab] ?? 0;
    window.scrollTo(0, targetY);
  }, [activeTab]);

  // Preload anatomy label maps AND download all 157 dark exercise GIFs locally in the background
  useEffect(() => {
    preloadAnatomyLabels();
    startBackgroundExerciseGifSync();
  }, []);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Check local reminders (daily workout + weekly weight/photo) on open and resume
  useEffect(() => {
    void checkAndSendReminders(state.workouts, state.progressEntries);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void checkAndSendReminders(state.workouts, state.progressEntries);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [state.workouts, state.progressEntries]);

  const handleStartRoutine = useCallback(
    (routine: Parameters<typeof startRoutine>[0]) => {
      startRoutine(routine);
      setWorkoutOverlayOpen(true);
    },
    [startRoutine],
  );

  const handleStartFreeWorkout = useCallback(() => {
    startEphemeralWorkout();
    setWorkoutOverlayOpen(true);
  }, [startEphemeralWorkout]);

  const handleFinishWorkout = useCallback(() => {
    const summary = finishActiveWorkout();
    setWorkoutOverlayOpen(false);
    if (summary) {
      setFinishSummary(summary);
    } else {
      notify("Sesión cerrada sin series completadas");
    }
  }, [finishActiveWorkout, notify]);

  const handleCancelWorkout = useCallback(() => {
    cancelActiveWorkout();
    setWorkoutOverlayOpen(false);
    notify("Entreno descartado");
  }, [cancelActiveWorkout, notify]);

  const isWearRoute =
    typeof window !== "undefined" && window.location.pathname.startsWith("/wear");

  if (isWearRoute) {
    return (
      <WearApp
        profile={state.profile}
        routines={state.routines}
        workouts={state.workouts}
        progressEntries={state.progressEntries}
        activeWorkout={state.activeWorkout}
        muscleStatuses={muscleStatuses}
        sync={sync}
        onUpdateProfile={updateProfile}
        onSaveRoutine={saveRoutine}
        onDeleteRoutine={deleteRoutine}
        onStartRoutine={startRoutine}
        onChangeExercise={setActiveExerciseIndex}
        onUpdateSet={updateActiveSet}
        onToggleSet={toggleActiveSetComplete}
        onApplyOverload={applyProgressiveOverload}
        onRestoreSets={restoreActiveExerciseSets}
        onAddSet={addSetToActiveExercise}
        onRemoveSet={removeSetFromActiveExercise}
        onExtendRest={extendRestTimer}
        onClearRest={clearRestTimer}
        onFinishWorkout={finishActiveWorkout}
        onCancelWorkout={cancelActiveWorkout}
        onDeleteWorkout={deleteWorkout}
        onAddProgressEntry={addProgressEntry}
        onDeleteProgressEntry={deleteProgressEntry}
      />
    );
  }

  return (
    <div className="min-h-[100dvh] bg-black text-[#f5f5f7]">
      <div className="relative mx-auto min-h-[100dvh] w-full max-w-[440px] bg-black md:border-x md:border-white/[0.06]">
        {/* Persistent tabs — zero transform/will-change on tab root so fixed descendants & viewport coords stay 100% pure */}
        <div
          className={activeTab === "ranges" ? "block min-h-[100dvh]" : "hidden"}
          aria-hidden={activeTab !== "ranges"}
        >
          <RangesView
            muscleStatuses={muscleStatuses}
            workouts={state.workouts}
            bodyWeightKg={state.profile.bodyWeightKg}
            onNotify={notify}
          />
        </div>

        {(visitedTabs.has("workout") || activeTab === "workout") && (
          <div
            className={activeTab === "workout" ? "block min-h-[100dvh]" : "hidden"}
            aria-hidden={activeTab !== "workout"}
          >
            <WorkoutView
              routines={state.routines}
              workouts={state.workouts}
              activeWorkout={state.activeWorkout}
              bodyWeightKg={state.profile.bodyWeightKg}
              defaultRestSeconds={state.profile.defaultRestSeconds ?? 90}
              progressEntries={state.progressEntries}
              onStartRoutine={handleStartRoutine}
              onStartFreeWorkout={handleStartFreeWorkout}
              onResumeActive={() => setWorkoutOverlayOpen(true)}
              onOpenCoach={() => switchTab("coach")}
              onOpenProfile={() => switchTab("profile")}
              onSaveRoutine={(r) => {
                saveRoutine(r);
                notify(r.id ? "Rutina actualizada" : "Rutina creada");
              }}
              onDeleteRoutine={(id) => {
                deleteRoutine(id);
                notify("Rutina eliminada");
              }}
            />
          </div>
        )}

        {(visitedTabs.has("coach") || activeTab === "coach") && (
          <div
            className={activeTab === "coach" ? "block min-h-[100dvh]" : "hidden"}
            aria-hidden={activeTab !== "coach"}
          >
            <CoachView
              messages={state.chatMessages}
              context={{
                profile: state.profile,
                routines: state.routines,
                recentWorkouts: state.workouts,
                muscleStatuses,
              }}
              customApiKey={state.customApiKey}
              isActive={activeTab === "coach"}
              viewport={viewport}
              onAppendMessage={appendChatMessage}
              onSaveProposedRoutine={(messageId, proposed) => {
                saveProposedRoutine(messageId, proposed);
                notify(`Guardada «${proposed.name}»`);
              }}
              onClearChat={clearChat}
            />
          </div>
        )}

        {(visitedTabs.has("profile") || activeTab === "profile") && (
          <div
            className={activeTab === "profile" ? "block min-h-[100dvh]" : "hidden"}
            aria-hidden={activeTab !== "profile"}
          >
            <ProfileView
              profile={state.profile}
              workouts={state.workouts}
              progressEntries={state.progressEntries}
              muscleStatuses={muscleStatuses}
              customApiKey={state.customApiKey}
              sync={sync}
              onUpdateProfile={updateProfile}
              onDeleteWorkout={deleteWorkout}
              onAddProgressEntry={addProgressEntry}
              onDeleteProgressEntry={deleteProgressEntry}
              onNotify={notify}
            />
          </div>
        )}

        {/* Floating iOS Tab Bar — stays pinned to true bottom, hides cleanly while virtual keyboard is open */}
        {!workoutOverlayOpen && !finishSummary && (
          <TabBar
            activeTab={activeTab}
            onChange={switchTab}
            hasActiveWorkout={state.activeWorkout !== null}
            hiddenByKeyboard={viewport.isKeyboardOpen}
          />
        )}

        {/* Focused Distraction-Free Active Workout Overlay */}
        <AnimatePresence>
          {workoutOverlayOpen && state.activeWorkout && (
            <ActiveWorkoutView
              workout={state.activeWorkout}
              onChangeExercise={setActiveExerciseIndex}
              onUpdateSet={updateActiveSet}
              onToggleSet={toggleActiveSetComplete}
              onApplyOverload={applyProgressiveOverload}
              onRestoreSets={restoreActiveExerciseSets}
              onExtendRest={extendRestTimer}
              onClearRest={clearRestTimer}
              onAddSet={addSetToActiveExercise}
              onRemoveSet={removeSetFromActiveExercise}
              onAddExercise={addExerciseToActiveWorkout}
              onFinish={handleFinishWorkout}
              onCancel={handleCancelWorkout}
              onMinimize={() => setWorkoutOverlayOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Animated End-of-Session Summary & Rank-Up Celebration */}
        <WorkoutSummaryModal
          summary={finishSummary}
          onViewRanks={() => {
            setFinishSummary(null);
            switchTab("ranges");
          }}
          onClose={() => setFinishSummary(null)}
        />

        {/* Quiet feedback toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 260, damping: 28, mass: 0.9 }}
              className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-[80] flex justify-center px-4"
            >
              <div className="glass-chrome rounded-full px-4 py-2 text-[13px] font-medium text-[#f5f5f7] shadow-lg">
                {toast}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <IntroSplash />
    </div>
  );
}
