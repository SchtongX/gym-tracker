import {
  ArchivedExercise,
  DraftSet,
  ExerciseTemplate,
  LoggedSet,
  SetTemplate,
  WORKOUT_ORDER,
  WorkoutDayId,
  WorkoutPlanDay,
  WorkoutSession,
} from '../types';

export interface SetReference {
  source: 'last' | 'start';
  weight: number;
  reps?: number;
  actualRir?: number;
  completedAt?: string;
  syncedFromDay?: string;
}

export interface SyncPartner {
  dayId: WorkoutDayId;
  dayName: string;
  exercise: ExerciseTemplate;
}

/**
 * Finds all exercises in other days linked via the same syncGroupId.
 */
export function getSyncedPartners(
  plan: Record<WorkoutDayId, WorkoutPlanDay>,
  dayId: WorkoutDayId,
  exercise: ExerciseTemplate
): SyncPartner[] {
  if (!exercise.syncGroupId) return [];
  const partners: SyncPartner[] = [];
  for (const dId of WORKOUT_ORDER) {
    const day = plan[dId];
    for (const ex of day.exercises) {
      if (ex.id === exercise.id && dId === dayId) continue;
      if (ex.syncGroupId === exercise.syncGroupId) {
        partners.push({ dayId: dId, dayName: day.name, exercise: ex });
      }
    }
  }
  return partners;
}

/**
 * Finds the most recent completed session for the exact same workout day (e.g. Push I).
 */
export function findLastSessionForDay(
  history: WorkoutSession[],
  dayId: WorkoutDayId
): WorkoutSession | undefined {
  return history.find((s) => s.dayId === dayId);
}

/**
 * Finds the most recent logged sets for an exercise:
 * 1. If the exercise is synced with partner exercise(s) via syncGroupId, searches the most recent
 *    session across itself AND all its synced partners!
 * 2. Otherwise checks the latest session for the exact same dayId.
 * 3. Falls back to archived snapshot or any historical session with the same exercise name (e.g. after restoring from archive).
 */
export function findLastExerciseRecord(
  history: WorkoutSession[],
  plan: Record<WorkoutDayId, WorkoutPlanDay>,
  dayId: WorkoutDayId,
  exercise: ExerciseTemplate,
  archive: ArchivedExercise[] = []
): { sets: LoggedSet[]; completedAt?: string; syncedFromDay?: string } | undefined {
  const nameLower = exercise.name.trim().toLowerCase();
  const partners = getSyncedPartners(plan, dayId, exercise);

  // Build set of matching (dayId, exerciseId/name) targets
  const targets: { dayId: WorkoutDayId; id: string; nameLower: string }[] = [
    { dayId, id: exercise.id, nameLower },
    ...partners.map((p) => ({
      dayId: p.dayId,
      id: p.exercise.id,
      nameLower: p.exercise.name.trim().toLowerCase(),
    })),
  ];

  // 1. Check most recent session matching this exercise or any synced partner
  for (const session of history) {
    const dayTargets = targets.filter((t) => t.dayId === session.dayId);
    if (dayTargets.length === 0) continue;

    for (const t of dayTargets) {
      const match =
        session.exercises.find((e) => e.exerciseId === t.id) ??
        session.exercises.find(
          (e) => e.exerciseName.trim().toLowerCase() === t.nameLower
        );
      if (match && match.sets.length > 0) {
        return {
          sets: match.sets,
          completedAt: session.completedAt,
          syncedFromDay:
            partners.length > 0 && session.dayId !== dayId
              ? session.dayName
              : undefined,
        };
      }
    }
  }

  // 2. Fallback: any historical session with the same exercise name (useful when restored from archive)
  for (const session of history) {
    const match = session.exercises.find(
      (e) => e.exerciseName.trim().toLowerCase() === nameLower
    );
    if (match && match.sets.length > 0) {
      return {
        sets: match.sets,
        completedAt: session.completedAt,
      };
    }
  }

  // 3. Fallback: archived snapshot
  const archived = archive.find(
    (a) =>
      a.exercise.id === exercise.id ||
      a.exercise.name.trim().toLowerCase() === nameLower
  );
  if (archived?.lastLoggedSets && archived.lastLoggedSets.length > 0) {
    return {
      sets: archived.lastLoggedSets,
      completedAt: archived.lastLoggedAt,
    };
  }

  return undefined;
}

/**
 * Resolves the reference for a given exercise & set index.
 */
export function getSetReference(
  history: WorkoutSession[],
  plan: Record<WorkoutDayId, WorkoutPlanDay>,
  dayId: WorkoutDayId,
  exercise: ExerciseTemplate,
  setIndex: number,
  template: SetTemplate,
  archive: ArchivedExercise[] = []
): SetReference {
  const record = findLastExerciseRecord(history, plan, dayId, exercise, archive);
  if (record) {
    const prevSet: LoggedSet | undefined =
      record.sets[setIndex] ?? record.sets[record.sets.length - 1];
    if (prevSet) {
      return {
        source: 'last',
        weight: prevSet.weight,
        reps: prevSet.reps,
        actualRir: prevSet.actualRir,
        completedAt: record.completedAt,
        syncedFromDay: record.syncedFromDay,
      };
    }
  }

  return {
    source: 'start',
    weight: template.startWeight,
  };
}

/**
 * Builds pre-filled draft sets for an exercise using last logged weight & reps
 * (or startWeight + targetRepsMin on first run).
 */
export function buildInitialDraftSets(
  exercise: ExerciseTemplate,
  history: WorkoutSession[],
  plan: Record<WorkoutDayId, WorkoutPlanDay>,
  dayId: WorkoutDayId,
  archive: ArchivedExercise[] = []
): DraftSet[] {
  return exercise.sets.map((tpl, idx) => {
    const ref = getSetReference(history, plan, dayId, exercise, idx, tpl, archive);
    return {
      weight: ref.weight,
      reps:
        ref.source === 'last' && ref.reps !== undefined
          ? ref.reps
          : tpl.targetRepsMin,
      actualRir:
        ref.source === 'last' && ref.actualRir !== undefined
          ? ref.actualRir
          : tpl.targetRir,
      completed: false,
    };
  });
}

/**
 * Progression signal:
 * True when the user reached at least the top of the target rep range AND actualRir >= targetRir.
 */
export function isReadyToProgress(
  reps: number,
  actualRir: number,
  targetRepsMax: number,
  targetRir: number
): boolean {
  return reps >= targetRepsMax && actualRir >= targetRir;
}

export function formatWeight(weight: number): string {
  return Number.isInteger(weight)
    ? String(weight)
    : weight.toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
}

export function formatReps(reps: number): string {
  return Number.isInteger(reps)
    ? String(reps)
    : reps.toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
}

export function formatRir(rir: number): string {
  return rir >= 3 ? '3+' : String(rir).replace('.', ',');
}

export interface ExerciseProgressPoint {
  date: string;
  dayName: string;
  maxWeight: number;
  totalVolume: number;
  topSetLabel: string;
}

/**
 * Extracts chronological progress points for a given exercise name across all sessions.
 */
export function getExerciseProgress(
  history: WorkoutSession[],
  exerciseName: string
): ExerciseProgressPoint[] {
  const points: ExerciseProgressPoint[] = [];
  const chronological = [...history].reverse();

  for (const session of chronological) {
    const ex = session.exercises.find(
      (e) => e.exerciseName.toLowerCase() === exerciseName.toLowerCase()
    );
    if (!ex || ex.sets.length === 0) continue;

    let maxWeight = 0;
    let totalVolume = 0;
    let bestSet = ex.sets[0];

    for (const s of ex.sets) {
      if (s.weight > maxWeight) maxWeight = s.weight;
      totalVolume += s.weight * s.reps;
      if (
        s.weight > bestSet.weight ||
        (s.weight === bestSet.weight && s.reps > bestSet.reps)
      ) {
        bestSet = s;
      }
    }

    points.push({
      date: session.completedAt,
      dayName: session.dayName,
      maxWeight,
      totalVolume: Math.round(totalVolume),
      topSetLabel: `${formatWeight(bestSet.weight)} kg × ${formatReps(bestSet.reps)}`,
    });
  }

  return points;
}
