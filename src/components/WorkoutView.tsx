import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Flag } from 'lucide-react';
import {
  ArchivedExercise,
  DraftSet,
  WeightStep,
  WorkoutDayId,
  WorkoutPlanDay,
  WorkoutSession,
} from '../types';
import { ExerciseCard } from './ExerciseCard';

interface WorkoutViewProps {
  dayId: WorkoutDayId;
  plan: Record<WorkoutDayId, WorkoutPlanDay>;
  dayPlan: WorkoutPlanDay;
  draftSetsByExercise: Record<string, DraftSet[]>;
  visibleSetCounts: Record<string, number>;
  history: WorkoutSession[];
  archive: ArchivedExercise[];
  lastSession: WorkoutSession | undefined;
  weightStep: WeightStep;
  onUpdateSet: (exerciseId: string, setIndex: number, patch: Partial<DraftSet>) => void;
  onToggleSetComplete: (
    exerciseId: string,
    setIndex: number,
    nextCompleted: boolean
  ) => void;
  onChangeVisibleSetCount: (exerciseId: string, delta: 1 | -1) => void;
  onUpdateNote: (exerciseId: string, note: string) => void;
  onFinishWorkout: () => void;
}

export function WorkoutView({
  dayId,
  plan,
  dayPlan,
  draftSetsByExercise,
  visibleSetCounts,
  history,
  archive,
  lastSession,
  weightStep,
  onUpdateSet,
  onToggleSetComplete,
  onChangeVisibleSetCount,
  onUpdateNote,
  onFinishWorkout,
}: WorkoutViewProps) {
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const totalSets = dayPlan.exercises.reduce(
    (acc, ex) => acc + (visibleSetCounts[ex.id] ?? ex.sets.length),
    0
  );
  const completedSets = dayPlan.exercises.reduce((acc, ex) => {
    const visibleCount = visibleSetCounts[ex.id] ?? ex.sets.length;
    const sets = (draftSetsByExercise[ex.id] ?? []).slice(0, visibleCount);
    return acc + sets.filter((s) => s.completed).length;
  }, 0);

  const openSets = totalSets - completedSets;
  const progressPct = totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 0;

  const handleFinishClick = () => {
    if (completedSets === 0) return;
    if (openSets > 0) {
      setShowConfirmModal(true);
    } else {
      onFinishWorkout();
    }
  };

  return (
    <div className="space-y-3.5 pb-6">
      {/* Progress Summary */}
      <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 px-3.5 py-3">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-medium text-zinc-400">
            Fortschritt · {dayPlan.exercises.length} Übungen
          </span>
          <span className="font-bold text-zinc-100">
            {completedSets} / {totalSets} Sätze ({progressPct}%)
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        {lastSession && (
          <p className="mt-2 text-[11px] text-zinc-500">
            Letztes {dayPlan.name}:{' '}
            {new Date(lastSession.completedAt).toLocaleDateString('de-CH', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            })}
          </p>
        )}
      </div>

      {/* Exercise Cards */}
      {dayPlan.exercises.map((ex, idx) => (
        <ExerciseCard
          key={ex.id}
          index={idx}
          dayId={dayId}
          plan={plan}
          exercise={ex}
          draftSets={draftSetsByExercise[ex.id] ?? []}
          visibleSetCount={visibleSetCounts[ex.id] ?? ex.sets.length}
          history={history}
          archive={archive}
          weightStep={weightStep}
          onUpdateSet={(setIdx, patch) => onUpdateSet(ex.id, setIdx, patch)}
          onToggleSetComplete={(setIdx, nextCompleted) =>
            onToggleSetComplete(ex.id, setIdx, nextCompleted)
          }
          onChangeVisibleSetCount={(delta) => onChangeVisibleSetCount(ex.id, delta)}
          onUpdateNote={(note) => onUpdateNote(ex.id, note)}
        />
      ))}

      {/* Finish Workout Button */}
      <div className="pt-2">
        <button
          type="button"
          disabled={completedSets === 0}
          onClick={handleFinishClick}
          className={`flex h-13 w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition-all active:scale-[0.99] ${
            completedSets === 0
              ? 'cursor-not-allowed bg-zinc-900 text-zinc-500 ring-1 ring-zinc-800'
              : openSets === 0
              ? 'bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/20'
              : 'bg-zinc-100 text-zinc-950 shadow-lg'
          }`}
        >
          {openSets === 0 && completedSets > 0 ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : (
            <Flag className="h-5 w-5" />
          )}
          <span>Training beenden</span>
        </button>
        {completedSets === 0 && (
          <p className="mt-1.5 text-center text-xs text-zinc-500">
            Hake mindestens einen Satz ab, um das Training abzuschliessen.
          </p>
        )}
      </div>

      {/* Incomplete Sets Warning Dialog */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl">
            <div className="mb-3 flex items-center gap-2.5 text-amber-400">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h3 className="text-base font-bold text-zinc-50">
                Offene Sätze vorhanden
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-zinc-300">
              Es sind noch <strong>{openSets}</strong> von {totalSets} Sätzen
              nicht abgehakt. Beim Beenden werden nur die{' '}
              <strong>{completedSets} abgehakten Sätze</strong> gespeichert und
              die Rotation springt weiter zum nächsten Training.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="h-11 rounded-xl bg-zinc-800 text-sm font-semibold text-zinc-200 active:scale-95"
              >
                Zurück
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowConfirmModal(false);
                  onFinishWorkout();
                }}
                className="h-11 rounded-xl bg-emerald-500 text-sm font-bold text-zinc-950 active:scale-95"
              >
                Trotzdem beenden
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
