import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { BottomNav } from './components/BottomNav';
import { HistoryView } from './components/HistoryView';
import { PlanEditorView } from './components/PlanEditorView';
import { RestTimerBar } from './components/RestTimerBar';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import { WorkoutView } from './components/WorkoutView';
import { useGymStore } from './hooks/useGymStore';
import { ActiveTab } from './types';

function playTimerDoneSignal() {
  try {
    if ('vibrate' in navigator) {
      navigator.vibrate([180, 90, 180]);
    }
  } catch {
    // ignore
  }

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // ignore autoplay restriction
  }
}

export function App() {
  const store = useGymStore();
  const [activeTab, setActiveTab] = useState<ActiveTab>('workout');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Wall-clock rest timer state
  const [timerEndMs, setTimerEndMs] = useState<number | null>(null);
  const [timerTotalSec, setTimerTotalSec] = useState<number>(150);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const soundEnabledRef = useRef(store.state.settings.restTimerSound);
  soundEnabledRef.current = store.state.settings.restTimerSound;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Tick wall-clock timer
  useEffect(() => {
    if (!timerEndMs) {
      setRemainingSec(0);
      return;
    }

    const tick = () => {
      const left = Math.max(0, Math.ceil((timerEndMs - Date.now()) / 1000));
      setRemainingSec(left);
      if (left <= 0) {
        setTimerEndMs(null);
        if (soundEnabledRef.current) {
          playTimerDoneSignal();
        }
      }
    };

    tick();
    const interval = window.setInterval(tick, 500);
    return () => window.clearInterval(interval);
  }, [timerEndMs]);

  const startRestTimer = useCallback((seconds: number) => {
    setTimerTotalSec(seconds);
    setTimerEndMs(Date.now() + seconds * 1000);
    setRemainingSec(seconds);
  }, []);

  const handleAddTimerSeconds = useCallback((delta: number) => {
    setTimerEndMs((prev) => {
      if (!prev) return null;
      return prev + delta * 1000;
    });
    setTimerTotalSec((prev) => prev + delta);
  }, []);

  const handleToggleSetComplete = useCallback(
    (exerciseId: string, setIndex: number, nextCompleted: boolean) => {
      store.updateDraftSet(exerciseId, setIndex, { completed: nextCompleted });
      if (nextCompleted && store.state.settings.restTimerEnabled) {
        startRestTimer(store.state.settings.restTimerSeconds);
      }
    },
    [store, startRestTimer]
  );

  const handleFinishWorkout = useCallback(() => {
    const finishedDayName = store.currentDayPlan.name;
    const finishedDayIdx = store.dayOrder.indexOf(store.activeDayId);
    const nextDayId =
      store.dayOrder[(finishedDayIdx + 1) % store.dayOrder.length] ??
      store.dayOrder[0];
    const nextDayName = store.state.plan[nextDayId].name;

    const session = store.finishWorkout();
    if (session) {
      setTimerEndMs(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(`${finishedDayName} gespeichert! Als Nächstes: ${nextDayName}`);
    }
  }, [store, showToast]);

  return (
    <div className="min-h-dvh bg-zinc-950 text-zinc-100">
      <TopBar
        plan={store.state.plan}
        dayOrder={store.dayOrder}
        scheduledDayId={store.scheduledDayId}
        activeDayId={store.activeDayId}
        weightStep={store.state.settings.weightStep}
        restTimerEnabled={store.state.settings.restTimerEnabled}
        onSelectDay={store.selectDay}
        onChangeWeightStep={(weightStep) => store.updateSettings({ weightStep })}
        onOpenSettings={() => setSettingsOpen(true)}
        showWorkoutControls={activeTab === 'workout'}
      />

      {/* Toast Banner */}
      {toast && (
        <div className="fixed inset-x-0 top-16 z-50 flex justify-center px-4 pointer-events-none">
          <div className="flex items-center gap-2 rounded-full border border-emerald-500/40 bg-zinc-900/95 px-4 py-2 text-xs font-semibold text-emerald-300 shadow-xl backdrop-blur-md">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      <main
        className={`mx-auto max-w-lg px-3.5 pt-3.5 ${
          timerEndMs ? 'pb-40' : 'pb-24'
        }`}
      >
        {activeTab === 'workout' && (
          <WorkoutView
            dayId={store.activeDayId}
            plan={store.state.plan}
            dayPlan={store.currentDayPlan}
            draftSetsByExercise={store.currentDraftSets}
            visibleSetCounts={store.currentVisibleSetCounts}
            history={store.state.history}
            archive={store.state.archive}
            lastSession={store.lastSessionForActiveDay}
            weightStep={store.state.settings.weightStep}
            onUpdateSet={store.updateDraftSet}
            onToggleSetComplete={handleToggleSetComplete}
            onChangeVisibleSetCount={store.changeVisibleSetCount}
            onUpdateNote={(exId, note) =>
              store.updateExerciseNote(store.activeDayId, exId, note)
            }
            onFinishWorkout={handleFinishWorkout}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            state={store.state}
            onDeleteSession={store.deleteSession}
            onImportState={(imported) => {
              store.importFullState(imported);
              showToast('Backup erfolgreich importiert!');
            }}
          />
        )}

        {activeTab === 'plan' && (
          <PlanEditorView
            plan={store.state.plan}
            dayOrder={store.dayOrder}
            archive={store.state.archive}
            initialDayId={store.activeDayId}
            onReorderDays={store.reorderDays}
            onUpsertExercise={store.upsertExercise}
            onArchiveExercise={(dayId, exId) => {
              store.archiveExercise(dayId, exId);
              showToast('Übung in Datenbank archiviert.');
            }}
            onRestoreArchivedExercise={(dayId, archId, replaceId) => {
              store.restoreArchivedExercise(dayId, archId, replaceId);
              showToast(
                replaceId
                  ? 'Übung getauscht & alte archiviert!'
                  : 'Übung aus Archiv eingefügt!'
              );
            }}
            onDeleteArchivedExercise={store.deleteArchivedExercise}
            onDeleteExercise={store.deleteExercise}
            onMoveExercise={store.moveExercise}
          />
        )}
      </main>

      {timerEndMs && remainingSec > 0 && (
        <RestTimerBar
          remainingSeconds={remainingSec}
          totalSeconds={timerTotalSec}
          onAddSeconds={handleAddTimerSeconds}
          onSkip={() => setTimerEndMs(null)}
        />
      )}

      <BottomNav
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        historyCount={store.state.history.length}
      />

      {settingsOpen && (
        <SettingsModal
          settings={store.state.settings}
          onUpdateSettings={(patch) => {
            store.updateSettings(patch);
            if (patch.restTimerEnabled === false) {
              setTimerEndMs(null);
            }
          }}
          onResetPlan={() => {
            store.resetPlanToDefault();
            showToast('Startplan wiederhergestellt.');
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
