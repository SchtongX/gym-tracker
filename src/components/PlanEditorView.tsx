import { useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Database,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  ArchivedExercise,
  ExerciseTemplate,
  SetTemplate,
  WORKOUT_ORDER,
  WorkoutDayId,
  WorkoutPlanDay,
} from '../types';
import { formatRir, formatWeight } from '../utils/progression';

interface PlanEditorViewProps {
  plan: Record<WorkoutDayId, WorkoutPlanDay>;
  archive: ArchivedExercise[];
  initialDayId: WorkoutDayId;
  onUpsertExercise: (dayId: WorkoutDayId, exercise: ExerciseTemplate) => void;
  onArchiveExercise: (dayId: WorkoutDayId, exerciseId: string) => void;
  onRestoreArchivedExercise: (
    dayId: WorkoutDayId,
    archivedId: string,
    replaceExerciseId?: string
  ) => void;
  onDeleteArchivedExercise: (archivedId: string) => void;
  onDeleteExercise: (dayId: WorkoutDayId, exerciseId: string) => void;
  onMoveExercise: (
    dayId: WorkoutDayId,
    exerciseId: string,
    direction: 'up' | 'down'
  ) => void;
}

export function PlanEditorView({
  plan,
  archive,
  initialDayId,
  onUpsertExercise,
  onArchiveExercise,
  onRestoreArchivedExercise,
  onDeleteArchivedExercise,
  onDeleteExercise,
  onMoveExercise,
}: PlanEditorViewProps) {
  const [selectedDay, setSelectedDay] = useState<WorkoutDayId>(initialDayId);
  const [editingExercise, setEditingExercise] = useState<ExerciseTemplate | null>(
    null
  );
  const [swapTargetId, setSwapTargetId] = useState<string | null>(null);

  const dayPlan = plan[selectedDay];

  const handleAddNew = () => {
    setEditingExercise({
      id: `ex-${Date.now()}`,
      name: '',
      floor: '4.OG',
      note: '',
      sets: [
        { targetRepsMin: 8, targetRepsMax: 12, targetRir: 0, startWeight: 20 },
        { targetRepsMin: 8, targetRepsMax: 12, targetRir: 0, startWeight: 20 },
      ],
    });
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Day Selector */}
      <div className="grid grid-cols-4 gap-1.5">
        {WORKOUT_ORDER.map((dayId) => (
          <button
            key={dayId}
            type="button"
            onClick={() => setSelectedDay(dayId)}
            className={`rounded-xl py-2 text-xs font-bold transition-colors ${
              selectedDay === dayId
                ? 'bg-zinc-100 text-zinc-950'
                : 'bg-zinc-900 text-zinc-400 ring-1 ring-zinc-800'
            }`}
          >
            {plan[dayId].shortName}
          </button>
        ))}
      </div>

      {/* Exercise List */}
      <div className="space-y-2.5">
        {dayPlan.exercises.map((ex, idx) => {
          const firstSet = ex.sets[0];
          const allSameReps = ex.sets.every(
            (s) =>
              s.targetRepsMin === firstSet.targetRepsMin &&
              s.targetRepsMax === firstSet.targetRepsMax
          );
          const repsLabel = allSameReps
            ? `${firstSet.targetRepsMin}–${firstSet.targetRepsMax}`
            : ex.sets
                .map((s) => `${s.targetRepsMin}–${s.targetRepsMax}`)
                .join(' / ');

          return (
            <div
              key={ex.id}
              className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-800/90 bg-zinc-900/90 p-3.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-zinc-500">
                    {idx + 1}.
                  </span>
                  <h3 className="truncate text-sm font-bold text-zinc-100">
                    {ex.name}
                  </h3>
                  <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                    {ex.floor}
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-400">
                  {ex.sets.length} {ex.sets.length === 1 ? 'Satz' : 'Sätze'} ·
                  Ziel {repsLabel} Wdh · RIR {firstSet?.targetRir ?? 0} · Start{' '}
                  {formatWeight(firstSet?.startWeight ?? 0)} kg
                </p>
                {ex.note && (
                  <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                    Notiz: {ex.note}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => onMoveExercise(selectedDay, ex.id, 'up')}
                  aria-label="Nach oben"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-zinc-400 ring-1 ring-zinc-800 disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === dayPlan.exercises.length - 1}
                  onClick={() => onMoveExercise(selectedDay, ex.id, 'down')}
                  aria-label="Nach unten"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-zinc-400 ring-1 ring-zinc-800 disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                {archive.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSwapTargetId(ex.id)}
                    aria-label="Gegen Übung aus Archiv tauschen"
                    title="Gegen Übung aus Archiv tauschen"
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-emerald-400 ring-1 ring-zinc-800 active:scale-95"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditingExercise(structuredClone(ex))}
                  aria-label="Bearbeiten"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800 text-zinc-200 active:scale-95"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Exercise CTA */}
      <button
        type="button"
        onClick={handleAddNew}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/50 text-sm font-bold text-emerald-400 active:scale-[0.99]"
      >
        <Plus className="h-4 w-4" />
        Übung zu {dayPlan.name} hinzufügen
      </button>

      {/* Exercise Archive / Database */}
      <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-zinc-100">
              Übungs-Datenbank / Archiv ({archive.length})
            </h2>
          </div>
        </div>

        {archive.length === 0 ? (
          <p className="text-xs leading-relaxed text-zinc-400">
            Wenn du eine Übung über das Stift-Symbol{' '}
            <strong className="text-zinc-200">„Archivierst“</strong>, landet sie
            hier inklusive letztem Gewicht & Reps. Später kannst du sie jederzeit
            wieder einfügen oder eintauschen und direkt mit dem alten Gewicht
            weitertrainieren.
          </p>
        ) : (
          <div className="space-y-2">
            {archive.map((entry) => {
              const lastSet = entry.lastLoggedSets?.[0];
              return (
                <div
                  key={entry.exercise.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold text-zinc-100">
                        {entry.exercise.name}
                      </span>
                      <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                        {entry.exercise.floor}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {lastSet ? (
                        <>
                          Letzter Stand:{' '}
                          <strong className="text-emerald-400">
                            {formatWeight(lastSet.weight)} kg × {lastSet.reps}
                          </strong>{' '}
                          (RIR {formatRir(lastSet.actualRir)})
                        </>
                      ) : (
                        <>
                          Startvorgabe:{' '}
                          <strong className="text-zinc-200">
                            {formatWeight(
                              entry.exercise.sets[0]?.startWeight ?? 0
                            )}{' '}
                            kg
                          </strong>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onRestoreArchivedExercise(selectedDay, entry.exercise.id)
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/30 active:scale-95"
                    >
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      In {dayPlan.shortName}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `"${entry.exercise.name}" endgültig aus dem Archiv löschen?`
                          )
                        ) {
                          onDeleteArchivedExercise(entry.exercise.id);
                        }
                      }}
                      aria-label="Aus Archiv löschen"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Swap Modal */}
      {swapTargetId && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center">
          <div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-zinc-50">
                  Übung eintauschen
                </h3>
                <p className="text-xs text-zinc-400">
                  Aktuelle Übung wird archiviert, gewählte Übung wird eingefügt.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSwapTargetId(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800 text-zinc-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              {archive.map((entry) => {
                const lastSet = entry.lastLoggedSets?.[0];
                return (
                  <button
                    key={entry.exercise.id}
                    type="button"
                    onClick={() => {
                      onRestoreArchivedExercise(
                        selectedDay,
                        entry.exercise.id,
                        swapTargetId
                      );
                      setSwapTargetId(null);
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-left active:scale-[0.99] hover:border-emerald-500/50"
                  >
                    <div>
                      <p className="text-sm font-bold text-zinc-100">
                        {entry.exercise.name}{' '}
                        <span className="text-xs font-normal text-zinc-400">
                          ({entry.exercise.floor})
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {lastSet
                          ? `Letztes Gewicht: ${formatWeight(lastSet.weight)} kg × ${lastSet.reps}`
                          : `Startgewicht: ${formatWeight(
                              entry.exercise.sets[0]?.startWeight ?? 0
                            )} kg`}
                      </p>
                    </div>
                    <ArrowLeftRight className="h-4 w-4 text-emerald-400" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Exercise Editor Modal */}
      {editingExercise && (
        <ExerciseEditModal
          exercise={editingExercise}
          isExisting={dayPlan.exercises.some((e) => e.id === editingExercise.id)}
          onClose={() => setEditingExercise(null)}
          onSave={(updated) => {
            onUpsertExercise(selectedDay, updated);
            setEditingExercise(null);
          }}
          onArchive={() => {
            onArchiveExercise(selectedDay, editingExercise.id);
            setEditingExercise(null);
          }}
          onDelete={() => {
            onDeleteExercise(selectedDay, editingExercise.id);
            setEditingExercise(null);
          }}
        />
      )}
    </div>
  );
}

function ExerciseEditModal({
  exercise,
  isExisting,
  onClose,
  onSave,
  onArchive,
  onDelete,
}: {
  exercise: ExerciseTemplate;
  isExisting: boolean;
  onClose: () => void;
  onSave: (exercise: ExerciseTemplate) => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(exercise.name);
  const [floor, setFloor] = useState(exercise.floor);
  const [note, setNote] = useState(exercise.note ?? '');
  const [sets, setSets] = useState<SetTemplate[]>(exercise.sets);

  const updateSet = (idx: number, patch: Partial<SetTemplate>) => {
    setSets((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const addSet = () => {
    const last = sets[sets.length - 1] ?? {
      targetRepsMin: 8,
      targetRepsMax: 12,
      targetRir: 0,
      startWeight: 20,
    };
    setSets((prev) => [...prev, { ...last }]);
  };

  const removeSet = (idx: number) => {
    if (sets.length <= 1) return;
    setSets((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      ...exercise,
      name: name.trim(),
      floor: floor.trim() || '4.OG',
      note: note.trim(),
      sets,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center">
      <form
        onSubmit={handleSubmit}
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-4 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-zinc-50">
            {isExisting ? 'Übung bearbeiten' : 'Neue Übung'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800 text-zinc-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-[1fr_92px] gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Übungsname
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="z. B. Brustpresse"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Stockwerk
              </label>
              <input
                type="text"
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                placeholder="4.OG"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Notiz (optional, z. B. Sitzeinstellung)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Sitz 4, Griff eng..."
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Sets Configuration */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Sätze ({sets.length})
              </span>
              <button
                type="button"
                onClick={addSet}
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1 text-xs font-semibold text-emerald-400"
              >
                <Plus className="h-3.5 w-3.5" />
                Satz
              </button>
            </div>

            <div className="space-y-2">
              {sets.map((s, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 p-2.5"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-300">
                      Satz {idx + 1}
                    </span>
                    {sets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSet(idx)}
                        className="text-xs text-red-400"
                      >
                        Entfernen
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    <div>
                      <label className="block text-[10px] text-zinc-500">
                        Min Wdh
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={s.targetRepsMin}
                        onChange={(e) =>
                          updateSet(idx, {
                            targetRepsMin: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-center text-sm font-bold text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-zinc-500">
                        Max Wdh
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={s.targetRepsMax}
                        onChange={(e) =>
                          updateSet(idx, {
                            targetRepsMax: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-center text-sm font-bold text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-zinc-500">
                        Soll-RIR
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={5}
                        step={0.5}
                        value={s.targetRir}
                        onChange={(e) =>
                          updateSet(idx, {
                            targetRir: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-center text-sm font-bold text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-zinc-500">
                        Start kg
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={s.startWeight}
                        onChange={(e) =>
                          updateSet(idx, {
                            startWeight: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-center text-sm font-bold text-zinc-100"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          {isExisting ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onArchive}
                className="flex h-10 items-center gap-1 rounded-xl bg-zinc-800 px-2.5 text-xs font-semibold text-amber-300 active:scale-95"
              >
                <Archive className="h-3.5 w-3.5" />
                Archivieren
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`"${exercise.name}" wirklich löschen?`)) {
                    onDelete();
                  }
                }}
                aria-label="Löschen"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-red-400 hover:bg-red-500/10"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl bg-zinc-800 px-3.5 text-sm font-semibold text-zinc-200"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              className="h-10 rounded-xl bg-emerald-500 px-4 text-sm font-bold text-zinc-950"
            >
              Speichern
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
