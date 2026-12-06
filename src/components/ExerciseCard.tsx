import { useState } from 'react';
import { StickyNote } from 'lucide-react';
import {
  DraftSet,
  ExerciseTemplate,
  WeightStep,
  WorkoutSession,
} from '../types';
import { getSetReference } from '../utils/progression';
import { SetRow } from './SetRow';

interface ExerciseCardProps {
  index: number;
  exercise: ExerciseTemplate;
  draftSets: DraftSet[];
  lastSession: WorkoutSession | undefined;
  weightStep: WeightStep;
  onUpdateSet: (setIndex: number, patch: Partial<DraftSet>) => void;
  onToggleSetComplete: (setIndex: number, nextCompleted: boolean) => void;
  onUpdateNote: (note: string) => void;
}

function getFloorBadgeStyle(floor: string): string {
  const f = floor.toUpperCase();
  if (f.includes('4')) return 'bg-sky-500/15 text-sky-300 ring-sky-500/30';
  if (f.includes('5')) return 'bg-violet-500/15 text-violet-300 ring-violet-500/30';
  if (f.includes('6')) return 'bg-amber-500/15 text-amber-300 ring-amber-500/30';
  return 'bg-zinc-800 text-zinc-300 ring-zinc-700';
}

export function ExerciseCard({
  index,
  exercise,
  draftSets,
  lastSession,
  weightStep,
  onUpdateSet,
  onToggleSetComplete,
  onUpdateNote,
}: ExerciseCardProps) {
  const [editingNote, setEditingNote] = useState(false);
  const completedCount = draftSets.filter((s) => s.completed).length;
  const allDone = completedCount === exercise.sets.length && exercise.sets.length > 0;

  return (
    <section
      className={`rounded-2xl border p-3.5 transition-colors ${
        allDone
          ? 'border-emerald-500/35 bg-zinc-900/70'
          : 'border-zinc-800/90 bg-zinc-900/90'
      }`}
    >
      {/* Exercise Header */}
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-zinc-500">{index + 1}.</span>
            <h2 className="truncate text-base font-bold text-zinc-50">
              {exercise.name}
            </h2>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span
              className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold ring-1 ${getFloorBadgeStyle(
                exercise.floor
              )}`}
            >
              {exercise.floor}
            </span>
            <span className="text-xs text-zinc-400">
              {completedCount}/{exercise.sets.length}{' '}
              {exercise.sets.length === 1 ? 'Satz' : 'Sätze'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditingNote((v) => !v)}
          aria-label="Notiz bearbeiten"
          className={`flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors ${
            exercise.note || editingNote
              ? 'bg-zinc-800 text-zinc-200 ring-1 ring-zinc-700'
              : 'text-zinc-500 hover:bg-zinc-800/60 hover:text-zinc-300'
          }`}
        >
          <StickyNote className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Notiz</span>
        </button>
      </div>

      {/* Compact Note Display / Editor */}
      {editingNote ? (
        <div className="mb-3">
          <input
            type="text"
            value={exercise.note ?? ''}
            onChange={(e) => onUpdateNote(e.target.value)}
            onBlur={() => setEditingNote(false)}
            placeholder="z. B. Sitz 4, Griff eng, Polster Loch 2..."
            autoFocus
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      ) : exercise.note ? (
        <button
          type="button"
          onClick={() => setEditingNote(true)}
          className="mb-3 flex w-full items-center gap-1.5 rounded-lg bg-zinc-950/70 px-2.5 py-1.5 text-left text-xs text-zinc-300 ring-1 ring-zinc-800/80"
        >
          <StickyNote className="h-3 w-3 shrink-0 text-zinc-500" />
          <span className="truncate">{exercise.note}</span>
        </button>
      ) : null}

      {/* Set Rows */}
      <div className="space-y-2.5">
        {exercise.sets.map((tpl, setIdx) => {
          const draft = draftSets[setIdx] ?? {
            weight: tpl.startWeight,
            reps: tpl.targetRepsMin,
            actualRir: tpl.targetRir,
            completed: false,
          };
          const ref = getSetReference(lastSession, exercise, setIdx, tpl);

          return (
            <SetRow
              key={setIdx}
              setIndex={setIdx}
              template={tpl}
              draft={draft}
              reference={ref}
              weightStep={weightStep}
              onChange={(patch) => onUpdateSet(setIdx, patch)}
              onToggleComplete={(nextCompleted) =>
                onToggleSetComplete(setIdx, nextCompleted)
              }
            />
          );
        })}
      </div>
    </section>
  );
}
