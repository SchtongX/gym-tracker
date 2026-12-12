import { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Database,
  GripVertical,
  Link2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { inferMuscleGroup } from '../data/initialPlan';
import {
  ArchivedExercise,
  ExerciseTemplate,
  MUSCLE_GROUPS,
  MuscleGroup,
  SetTemplate,
  WorkoutDayId,
  WorkoutPlanDay,
} from '../types';
import {
  formatReps,
  formatRir,
  formatWeight,
  getSyncedPartners,
} from '../utils/progression';

interface PlanEditorViewProps {
  plan: Record<WorkoutDayId, WorkoutPlanDay>;
  dayOrder: WorkoutDayId[];
  archive: ArchivedExercise[];
  initialDayId: WorkoutDayId;
  onReorderDays: (newOrder: WorkoutDayId[]) => void;
  onUpsertExercise: (
    dayId: WorkoutDayId,
    exercise: ExerciseTemplate,
    partnerTarget?: { dayId: WorkoutDayId; exerciseId: string } | null
  ) => void;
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

function getMuscleBadgeStyle(group?: MuscleGroup): string {
  switch (group) {
    case 'Brust':
      return 'bg-rose-500/15 text-rose-300 ring-rose-500/25';
    case 'Rücken':
      return 'bg-sky-500/15 text-sky-300 ring-sky-500/25';
    case 'Schultern':
      return 'bg-amber-500/15 text-amber-300 ring-amber-500/25';
    case 'Bizeps':
      return 'bg-indigo-500/15 text-indigo-300 ring-indigo-500/25';
    case 'Trizeps':
      return 'bg-fuchsia-500/15 text-fuchsia-300 ring-fuchsia-500/25';
    case 'Beine':
      return 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/25';
    case 'Core':
      return 'bg-teal-500/15 text-teal-300 ring-teal-500/25';
    default:
      return 'bg-zinc-800 text-zinc-300 ring-zinc-700';
  }
}

export function PlanEditorView({
  plan,
  dayOrder,
  archive,
  initialDayId,
  onReorderDays,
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
  const [archiveFilter, setArchiveFilter] = useState<MuscleGroup | 'Alle'>('Alle');

  // Pointer-based touch & mouse Drag & Drop for dayOrder
  const [draggingDayId, setDraggingDayId] = useState<WorkoutDayId | null>(null);
  const dayRowRefs = useRef<Partial<Record<WorkoutDayId, HTMLDivElement | null>>>(
    {}
  );

  const dayPlan = plan[selectedDay];

  const handleDayPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    dayId: WorkoutDayId
  ) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingDayId(dayId);
  };

  const handleDayPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingDayId) return;
    const currentIdx = dayOrder.indexOf(draggingDayId);
    if (currentIdx === -1) return;

    const pointerY = e.clientY;

    // Check neighbor above
    if (currentIdx > 0) {
      const prevId = dayOrder[currentIdx - 1];
      const prevEl = dayRowRefs.current[prevId];
      if (prevEl) {
        const rect = prevEl.getBoundingClientRect();
        if (pointerY < rect.top + rect.height * 0.55) {
          const next = [...dayOrder];
          [next[currentIdx - 1], next[currentIdx]] = [
            next[currentIdx],
            next[currentIdx - 1],
          ];
          onReorderDays(next);
          return;
        }
      }
    }

    // Check neighbor below
    if (currentIdx < dayOrder.length - 1) {
      const nextId = dayOrder[currentIdx + 1];
      const nextEl = dayRowRefs.current[nextId];
      if (nextEl) {
        const rect = nextEl.getBoundingClientRect();
        if (pointerY > rect.top + rect.height * 0.45) {
          const next = [...dayOrder];
          [next[currentIdx], next[currentIdx + 1]] = [
            next[currentIdx + 1],
            next[currentIdx],
          ];
          onReorderDays(next);
        }
      }
    }
  };

  const handleDayPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDraggingDayId(null);
  };

  const handleAddNew = () => {
    setEditingExercise({
      id: `ex-${Date.now()}`,
      name: '',
      floor: '4.OG',
      muscleGroup: selectedDay.startsWith('push') ? 'Brust' : 'Rücken',
      note: '',
      sets: [
        { targetRepsMin: 8, targetRepsMax: 12, targetRir: 0, startWeight: 20 },
        { targetRepsMin: 8, targetRepsMax: 12, targetRir: 0, startWeight: 20 },
      ],
    });
  };

  const swapTargetExercise = swapTargetId
    ? dayPlan.exercises.find((e) => e.id === swapTargetId) ?? null
    : null;

  const swapTargetGroup: MuscleGroup | null = swapTargetExercise
    ? swapTargetExercise.muscleGroup ?? inferMuscleGroup(swapTargetExercise.name)
    : null;

  const { matchingArchive, otherArchive } = useMemo(() => {
    if (!swapTargetGroup) {
      return { matchingArchive: archive, otherArchive: [] as ArchivedExercise[] };
    }
    const matching: ArchivedExercise[] = [];
    const others: ArchivedExercise[] = [];
    for (const entry of archive) {
      const g = entry.exercise.muscleGroup ?? inferMuscleGroup(entry.exercise.name);
      if (g === swapTargetGroup) {
        matching.push(entry);
      } else {
        others.push(entry);
      }
    }
    return { matchingArchive: matching, otherArchive: others };
  }, [archive, swapTargetGroup]);

  const archiveGroupsPresent = useMemo(() => {
    const present = new Set<MuscleGroup>();
    for (const entry of archive) {
      present.add(
        entry.exercise.muscleGroup ?? inferMuscleGroup(entry.exercise.name)
      );
    }
    return MUSCLE_GROUPS.filter((g) => present.has(g));
  }, [archive]);

  const filteredArchive = useMemo(() => {
    if (archiveFilter === 'Alle') return archive;
    return archive.filter(
      (entry) =>
        (entry.exercise.muscleGroup ?? inferMuscleGroup(entry.exercise.name)) ===
        archiveFilter
    );
  }, [archive, archiveFilter]);

  return (
    <div className="space-y-4 pb-6">
      {/* Draggable Day Order + Day Selector */}
      <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/80 p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            Reihenfolge der Tage (ziehen zum Sortieren)
          </h2>
          <span className="text-[11px] text-zinc-500">Tippen zum Bearbeiten</span>
        </div>

        <div className="space-y-1.5">
          {dayOrder.map((dayId, idx) => {
            const isSelected = selectedDay === dayId;
            const isDragging = draggingDayId === dayId;
            return (
              <div
                key={dayId}
                ref={(el) => {
                  dayRowRefs.current[dayId] = el;
                }}
                className={`flex items-center gap-2 rounded-xl px-2.5 py-2 transition-all ${
                  isDragging
                    ? 'scale-[1.02] bg-emerald-500/20 ring-2 ring-emerald-400 shadow-lg z-10'
                    : isSelected
                    ? 'bg-zinc-100 text-zinc-950 shadow-sm'
                    : 'bg-zinc-950/90 text-zinc-200 ring-1 ring-zinc-800/90'
                }`}
              >
                <button
                  type="button"
                  onPointerDown={(e) => handleDayPointerDown(e, dayId)}
                  onPointerMove={handleDayPointerMove}
                  onPointerUp={handleDayPointerUp}
                  onPointerCancel={handleDayPointerUp}
                  aria-label={`${plan[dayId].name} verschieben`}
                  className={`flex h-8 w-8 shrink-0 cursor-grab items-center justify-center rounded-lg touch-none active:cursor-grabbing ${
                    isSelected && !isDragging
                      ? 'text-zinc-600 hover:bg-zinc-200'
                      : 'text-zinc-400 hover:bg-zinc-800'
                  }`}
                >
                  <GripVertical className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedDay(dayId)}
                  className="flex flex-1 items-center justify-between text-left"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-bold ${
                        isSelected && !isDragging
                          ? 'bg-zinc-950 text-zinc-100'
                          : 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="text-sm font-bold">{plan[dayId].name}</span>
                  </div>
                  <span
                    className={`text-xs ${
                      isSelected && !isDragging
                        ? 'text-zinc-600 font-medium'
                        : 'text-zinc-500'
                    }`}
                  >
                    {plan[dayId].exercises.length} Übungen
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Exercise List for Selected Day */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            Übungen in {dayPlan.name}
          </h3>
        </div>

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
          const group = ex.muscleGroup ?? inferMuscleGroup(ex.name);
          const partners = getSyncedPartners(plan, selectedDay, ex);

          return (
            <div
              key={ex.id}
              className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-800/90 bg-zinc-900/90 p-3.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-zinc-500">
                    {idx + 1}.
                  </span>
                  <h3 className="truncate text-sm font-bold text-zinc-100">
                    {ex.name}
                  </h3>
                  <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                    {ex.floor}
                  </span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ring-1 ${getMuscleBadgeStyle(
                      group
                    )}`}
                  >
                    {group}
                  </span>
                  {partners.length > 0 && (
                    <span
                      title={`Sync mit ${partners
                        .map((p) => `${p.exercise.name} (${p.dayName})`)
                        .join(', ')}`}
                      className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-500/25"
                    >
                      <Link2 className="h-2.5 w-2.5" />
                      Sync
                    </span>
                  )}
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
            hier inklusive Muskelgruppe, letztem Gewicht & Reps. Beim späteren
            Tauschen werden dir direkt passende Übungen derselben Klasse
            vorgeschlagen.
          </p>
        ) : (
          <>
            {archiveGroupsPresent.length > 1 && (
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setArchiveFilter('Alle')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    archiveFilter === 'Alle'
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'bg-zinc-950 text-zinc-400 ring-1 ring-zinc-800'
                  }`}
                >
                  Alle
                </button>
                {archiveGroupsPresent.map((group) => (
                  <button
                    key={group}
                    type="button"
                    onClick={() => setArchiveFilter(group)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      archiveFilter === group
                        ? 'bg-zinc-100 text-zinc-950'
                        : 'bg-zinc-950 text-zinc-400 ring-1 ring-zinc-800'
                    }`}
                  >
                    {group}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-2">
              {filteredArchive.map((entry) => {
                const lastSet = entry.lastLoggedSets?.[0];
                const group =
                  entry.exercise.muscleGroup ??
                  inferMuscleGroup(entry.exercise.name);
                return (
                  <div
                    key={entry.exercise.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-zinc-100">
                          {entry.exercise.name}
                        </span>
                        <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                          {entry.exercise.floor}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ring-1 ${getMuscleBadgeStyle(
                            group
                          )}`}
                        >
                          {group}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {lastSet ? (
                          <>
                            Letzter Stand:{' '}
                            <strong className="text-emerald-400">
                              {formatWeight(lastSet.weight)} kg ×{' '}
                              {formatReps(lastSet.reps)}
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
                          onRestoreArchivedExercise(
                            selectedDay,
                            entry.exercise.id
                          )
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
          </>
        )}
      </section>

      {/* Class-Aware Swap Modal */}
      {swapTargetId && swapTargetExercise && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center">
          <div className="max-h-[82vh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-zinc-50">
                  „{swapTargetExercise.name}“ tauschen
                </h3>
                <p className="text-xs text-zinc-400">
                  Klasse:{' '}
                  <strong className="text-zinc-200">{swapTargetGroup}</strong> ·
                  Aktuelle Übung wird archiviert.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSwapTargetId(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              {/* Same-Class Suggestions */}
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  Passend für {swapTargetGroup} ({matchingArchive.length})
                </p>
                {matchingArchive.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/60 p-3 text-xs text-zinc-400">
                    Noch keine archivierten Übungen in der Klasse „
                    {swapTargetGroup}“.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {matchingArchive.map((entry) => {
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
                          className="flex w-full items-center justify-between rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-3 text-left active:scale-[0.99] hover:border-emerald-400"
                        >
                          <div>
                            <p className="text-sm font-bold text-zinc-100">
                              {entry.exercise.name}{' '}
                              <span className="text-xs font-normal text-zinc-400">
                                ({entry.exercise.floor})
                              </span>
                            </p>
                            <p className="mt-0.5 text-xs text-zinc-300">
                              {lastSet
                                ? `Letztes Gewicht: ${formatWeight(
                                    lastSet.weight
                                  )} kg × ${formatReps(lastSet.reps)}`
                                : `Startgewicht: ${formatWeight(
                                    entry.exercise.sets[0]?.startWeight ?? 0
                                  )} kg`}
                            </p>
                          </div>
                          <ArrowLeftRight className="h-4 w-4 shrink-0 text-emerald-400" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Other Classes from User's Archive */}
              {otherArchive.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Weitere aus deinem Archiv ({otherArchive.length})
                  </p>
                  <div className="space-y-2">
                    {otherArchive.map((entry) => {
                      const lastSet = entry.lastLoggedSets?.[0];
                      const group =
                        entry.exercise.muscleGroup ??
                        inferMuscleGroup(entry.exercise.name);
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
                          className="flex w-full items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-left active:scale-[0.99] hover:border-zinc-600"
                        >
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold text-zinc-100">
                                {entry.exercise.name}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ring-1 ${getMuscleBadgeStyle(
                                  group
                                )}`}
                              >
                                {group}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-zinc-400">
                              {lastSet
                                ? `Letztes Gewicht: ${formatWeight(
                                    lastSet.weight
                                  )} kg × ${formatReps(lastSet.reps)}`
                                : `Startgewicht: ${formatWeight(
                                    entry.exercise.sets[0]?.startWeight ?? 0
                                  )} kg`}
                            </p>
                          </div>
                          <ArrowLeftRight className="h-4 w-4 shrink-0 text-zinc-400" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Exercise Editor Modal */}
      {editingExercise && (
        <ExerciseEditModal
          plan={plan}
          dayOrder={dayOrder}
          currentDayId={selectedDay}
          exercise={editingExercise}
          isExisting={dayPlan.exercises.some((e) => e.id === editingExercise.id)}
          onClose={() => setEditingExercise(null)}
          onSave={(updated, partnerTarget) => {
            onUpsertExercise(selectedDay, updated, partnerTarget);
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
  plan,
  dayOrder,
  currentDayId,
  exercise,
  isExisting,
  onClose,
  onSave,
  onArchive,
  onDelete,
}: {
  plan: Record<WorkoutDayId, WorkoutPlanDay>;
  dayOrder: WorkoutDayId[];
  currentDayId: WorkoutDayId;
  exercise: ExerciseTemplate;
  isExisting: boolean;
  onClose: () => void;
  onSave: (
    exercise: ExerciseTemplate,
    partnerTarget: { dayId: WorkoutDayId; exerciseId: string } | null
  ) => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(exercise.name);
  const [floor, setFloor] = useState(exercise.floor);
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>(
    exercise.muscleGroup ?? inferMuscleGroup(exercise.name)
  );
  const [note, setNote] = useState(exercise.note ?? '');
  const [sets, setSets] = useState<SetTemplate[]>(exercise.sets);

  // All candidate partner exercises from other days
  const candidatePartners = useMemo(() => {
    const list: {
      key: string;
      dayId: WorkoutDayId;
      dayName: string;
      exerciseId: string;
      exerciseName: string;
    }[] = [];
    for (const dId of dayOrder) {
      if (dId === currentDayId) continue;
      for (const ex of plan[dId].exercises) {
        list.push({
          key: `${dId}::${ex.id}`,
          dayId: dId,
          dayName: plan[dId].name,
          exerciseId: ex.id,
          exerciseName: ex.name,
        });
      }
    }
    return list;
  }, [plan, dayOrder, currentDayId]);

  const existingPartners = useMemo(
    () => getSyncedPartners(plan, currentDayId, exercise),
    [plan, currentDayId, exercise]
  );

  // Find default partner (existing linked partner -> or exact same name -> or first candidate)
  const initialPartnerKey = useMemo(() => {
    if (existingPartners.length > 0) {
      return `${existingPartners[0].dayId}::${existingPartners[0].exercise.id}`;
    }
    const nameMatch = candidatePartners.find(
      (c) =>
        c.exerciseName.trim().toLowerCase() ===
        exercise.name.trim().toLowerCase()
    );
    return nameMatch?.key ?? candidatePartners[0]?.key ?? '';
  }, [existingPartners, candidatePartners, exercise.name]);

  const [syncEnabled, setSyncEnabled] = useState<boolean>(
    existingPartners.length > 0
  );
  const [selectedPartnerKey, setSelectedPartnerKey] =
    useState<string>(initialPartnerKey);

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

    let partnerTarget: { dayId: WorkoutDayId; exerciseId: string } | null = null;
    if (syncEnabled && selectedPartnerKey) {
      const [pDayId, pExId] = selectedPartnerKey.split('::');
      if (pDayId && pExId) {
        partnerTarget = {
          dayId: pDayId as WorkoutDayId,
          exerciseId: pExId,
        };
      }
    }

    onSave(
      {
        ...exercise,
        name: name.trim(),
        floor: floor.trim() || '4.OG',
        muscleGroup,
        note: note.trim(),
        sets,
      },
      partnerTarget
    );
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

          {/* Muscle Group / Class Selector */}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Klasse / Muskelgruppe
            </label>
            <select
              value={muscleGroup}
              onChange={(e) => setMuscleGroup(e.target.value as MuscleGroup)}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm font-medium text-zinc-100 focus:border-emerald-500 focus:outline-none"
            >
              {MUSCLE_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          {/* Sync Configuration */}
          {candidatePartners.length > 0 && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-emerald-400" />
                  <div>
                    <p className="text-xs font-bold text-zinc-100">
                      Mit anderem Tag synchronisieren
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Teilt letztes Gewicht, Reps, RIR & Notiz
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={syncEnabled}
                  onClick={() => setSyncEnabled((v) => !v)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                    syncEnabled ? 'bg-emerald-500' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                      syncEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {syncEnabled && (
                <div className="mt-2.5">
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                    Partner-Übung auswählen
                  </label>
                  <select
                    value={selectedPartnerKey}
                    onChange={(e) => setSelectedPartnerKey(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-zinc-100 focus:border-emerald-500 focus:outline-none"
                  >
                    {candidatePartners.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.dayName}: {c.exerciseName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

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
                        step="any"
                        value={s.targetRepsMin}
                        onChange={(e) =>
                          updateSet(idx, {
                            targetRepsMin: Math.max(
                              1,
                              Number(e.target.value) || 1
                            ),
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
                        step="any"
                        value={s.targetRepsMax}
                        onChange={(e) =>
                          updateSet(idx, {
                            targetRepsMax: Math.max(
                              1,
                              Number(e.target.value) || 1
                            ),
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
                            startWeight: Math.max(
                              0,
                              Number(e.target.value) || 0
                            ),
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
