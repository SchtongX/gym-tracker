import {
  DraftSet,
  ExerciseTemplate,
  LoggedSet,
  SetTemplate,
  WorkoutDayId,
  WorkoutSession,
} from '../types';

export interface SetReference {
  source: 'last' | 'start';
  weight: number;
  reps?: number;
  actualRir?: number;
  completedAt?: string;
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
 * Resolves the reference for a given exercise & set index from the last identical workout day,
 * falling back to the configured startWeight if no prior session exists.
 */
export function getSetReference(
  lastSession: WorkoutSession | undefined,
  exercise: ExerciseTemplate,
  setIndex: number,
  template: SetTemplate
): SetReference {
  if (lastSession) {
    const prevExercise =
      lastSession.exercises.find((e) => e.exerciseId === exercise.id) ??
      lastSession.exercises.find(
        (e) => e.exerciseName.toLowerCase() === exercise.name.toLowerCase()
      );
    const prevSet: LoggedSet | undefined = prevExercise?.sets[setIndex];
    if (prevSet) {
      return {
        source: 'last',
        weight: prevSet.weight,
        reps: prevSet.reps,
        actualRir: prevSet.actualRir,
        completedAt: lastSession.completedAt,
      };
    }
  }

  return {
    source: 'start',
    weight: template.startWeight,
  };
}

/**
 * Builds pre-filled draft sets for an exercise using last identical session's weight & reps
 * (or startWeight + targetRepsMin on first run).
 */
export function buildInitialDraftSets(
  exercise: ExerciseTemplate,
  lastSession: WorkoutSession | undefined
): DraftSet[] {
  return exercise.sets.map((tpl, idx) => {
    const ref = getSetReference(lastSession, exercise, idx, tpl);
    return {
      weight: ref.weight,
      reps: ref.source === 'last' && ref.reps !== undefined ? ref.reps : tpl.targetRepsMin,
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
  return Number.isInteger(weight) ? String(weight) : weight.toFixed(2).replace(/\.?0+$/, '');
}

export function formatRir(rir: number): string {
  return rir >= 3 ? '3+' : String(rir);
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
      if (s.weight > bestSet.weight || (s.weight === bestSet.weight && s.reps > bestSet.reps)) {
        bestSet = s;
      }
    }

    points.push({
      date: session.completedAt,
      dayName: session.dayName,
      maxWeight,
      totalVolume: Math.round(totalVolume),
      topSetLabel: `${formatWeight(bestSet.weight)} kg × ${bestSet.reps}`,
    });
  }

  return points;
}
