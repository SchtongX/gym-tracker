import {
  createInitialPlan,
  DEFAULT_SETTINGS,
  inferMuscleGroup,
} from '../data/initialPlan';
import {
  AppState,
  ArchivedExercise,
  WORKOUT_ORDER,
  WorkoutDayId,
  WorkoutPlanDay,
  WorkoutSession,
} from '../types';

const STORAGE_KEY = 'gym-tracker-state-v1';
const CURRENT_VERSION = 2;

export function createDefaultState(): AppState {
  return {
    version: CURRENT_VERSION,
    dayOrder: [...WORKOUT_ORDER],
    plan: createInitialPlan(),
    nextDayIndex: 0,
    history: [],
    archive: [],
    activeDraft: null,
    settings: { ...DEFAULT_SETTINGS },
  };
}

function normalizeDayOrder(raw: unknown): WorkoutDayId[] {
  if (!Array.isArray(raw)) return [...WORKOUT_ORDER];
  const valid = raw.filter((d): d is WorkoutDayId =>
    WORKOUT_ORDER.includes(d as WorkoutDayId)
  );
  const unique = Array.from(new Set(valid));
  for (const d of WORKOUT_ORDER) {
    if (!unique.includes(d)) unique.push(d);
  }
  return unique;
}

function migratePlanAndArchive(
  plan: Record<WorkoutDayId, WorkoutPlanDay>,
  archive: ArchivedExercise[],
  sourceVersion: number
): { plan: Record<WorkoutDayId, WorkoutPlanDay>; archive: ArchivedExercise[] } {
  const nextPlan = { ...plan };

  for (const dayId of WORKOUT_ORDER) {
    nextPlan[dayId] = {
      ...nextPlan[dayId],
      exercises: nextPlan[dayId].exercises.map((ex) => {
        const muscleGroup = ex.muscleGroup ?? inferMuscleGroup(ex.name);
        let syncGroupId = ex.syncGroupId;

        // One-time v1 -> v2 migration: preserve existing leg sync defaults
        if (sourceVersion < 2 && !syncGroupId) {
          const n = ex.name.trim().toLowerCase();
          if (n === 'leg extensions' && (dayId === 'push-1' || dayId === 'push-2')) {
            syncGroupId = 'sync-leg-extensions';
          } else if (
            n === 'seated leg curl' &&
            (dayId === 'pull-1' || dayId === 'pull-2')
          ) {
            syncGroupId = 'sync-seated-leg-curl';
          }
        }

        return {
          ...ex,
          muscleGroup,
          ...(syncGroupId ? { syncGroupId } : {}),
        };
      }),
    };
  }

  const nextArchive = archive.map((entry) => ({
    ...entry,
    exercise: {
      ...entry.exercise,
      muscleGroup:
        entry.exercise.muscleGroup ?? inferMuscleGroup(entry.exercise.name),
    },
  }));

  return { plan: nextPlan, archive: nextArchive };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const fallback = createDefaultState();

    const basePlan = { ...fallback.plan };
    if (parsed.plan) {
      for (const dayId of WORKOUT_ORDER) {
        if (parsed.plan[dayId]?.exercises) {
          basePlan[dayId] = parsed.plan[dayId];
        }
      }
    }

    const sourceVersion = typeof parsed.version === 'number' ? parsed.version : 1;
    const rawArchive = Array.isArray(parsed.archive) ? parsed.archive : [];
    const { plan, archive } = migratePlanAndArchive(
      basePlan,
      rawArchive,
      sourceVersion
    );
    const dayOrder = normalizeDayOrder(parsed.dayOrder);

    return {
      version: CURRENT_VERSION,
      dayOrder,
      plan,
      nextDayIndex:
        typeof parsed.nextDayIndex === 'number' &&
        parsed.nextDayIndex >= 0 &&
        parsed.nextDayIndex < dayOrder.length
          ? parsed.nextDayIndex
          : 0,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      archive,
      activeDraft: parsed.activeDraft ?? null,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Speichern fehlgeschlagen:', err);
  }
}

export function exportStateAsJson(state: AppState): void {
  const payload = JSON.stringify(state, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const dateStr = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `gym-tracker-backup-${dateStr}.json`);
}

export function exportHistoryAsCsv(history: WorkoutSession[]): void {
  const header = [
    'Datum',
    'Training',
    'Übung',
    'Stockwerk',
    'Satz',
    'Gewicht (kg)',
    'Wdh. eff.',
    'Ist-RIR',
    'Ziel-Wdh',
    'Soll-RIR',
  ];

  const rows: string[][] = [header];

  for (const session of history) {
    const dateFormatted = new Date(session.completedAt).toLocaleString('de-CH');
    for (const ex of session.exercises) {
      for (const s of ex.sets) {
        rows.push([
          dateFormatted,
          session.dayName,
          ex.exerciseName,
          ex.floor,
          String(s.setIndex + 1),
          String(s.weight),
          String(s.reps),
          s.actualRir >= 3 ? '3+' : String(s.actualRir),
          `${s.targetRepsMin}-${s.targetRepsMax}`,
          String(s.targetRir),
        ]);
      }
    }
  }

  const csvContent =
    '\uFEFF' +
    rows
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';')
      )
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const dateStr = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `gym-tracker-historie-${dateStr}.csv`);
}

export function parseBackupJson(jsonText: string): AppState {
  const parsed = JSON.parse(jsonText) as Partial<AppState>;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !parsed.plan ||
    !Array.isArray(parsed.history)
  ) {
    throw new Error(
      'Ungültige Backup-Datei. Erwartet wird ein Gym-Tracker JSON-Export.'
    );
  }
  const fallback = createDefaultState();
  const basePlan = { ...fallback.plan };
  for (const dayId of WORKOUT_ORDER) {
    if (parsed.plan[dayId]?.exercises) {
      basePlan[dayId] = parsed.plan[dayId];
    }
  }
  const sourceVersion = typeof parsed.version === 'number' ? parsed.version : 1;
  const rawArchive = Array.isArray(parsed.archive) ? parsed.archive : [];
  const { plan, archive } = migratePlanAndArchive(
    basePlan,
    rawArchive,
    sourceVersion
  );
  const dayOrder = normalizeDayOrder(parsed.dayOrder);

  return {
    version: CURRENT_VERSION,
    dayOrder,
    plan,
    nextDayIndex:
      typeof parsed.nextDayIndex === 'number' &&
      parsed.nextDayIndex >= 0 &&
      parsed.nextDayIndex < dayOrder.length
        ? parsed.nextDayIndex
        : 0,
    history: parsed.history,
    archive,
    activeDraft: parsed.activeDraft ?? null,
    settings: {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings ?? {}),
    },
  };
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
