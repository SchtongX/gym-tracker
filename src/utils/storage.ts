import { createInitialPlan, DEFAULT_SETTINGS } from '../data/initialPlan';
import { AppState, WORKOUT_ORDER, WorkoutSession } from '../types';

const STORAGE_KEY = 'gym-tracker-state-v1';

export function createDefaultState(): AppState {
  return {
    version: 1,
    plan: createInitialPlan(),
    nextDayIndex: 0,
    history: [],
    archive: [],
    activeDraft: null,
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const fallback = createDefaultState();

    // Ensure all 4 workout days exist
    const plan = { ...fallback.plan };
    if (parsed.plan) {
      for (const dayId of WORKOUT_ORDER) {
        if (parsed.plan[dayId]?.exercises) {
          plan[dayId] = parsed.plan[dayId];
        }
      }
    }

    return {
      version: 1,
      plan,
      nextDayIndex:
        typeof parsed.nextDayIndex === 'number' &&
        parsed.nextDayIndex >= 0 &&
        parsed.nextDayIndex < WORKOUT_ORDER.length
          ? parsed.nextDayIndex
          : 0,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      archive: Array.isArray(parsed.archive) ? parsed.archive : [],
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
  if (!parsed || typeof parsed !== 'object' || !parsed.plan || !Array.isArray(parsed.history)) {
    throw new Error('Ungültige Backup-Datei. Erwartet wird ein Gym-Tracker JSON-Export.');
  }
  const fallback = createDefaultState();
  const plan = { ...fallback.plan };
  for (const dayId of WORKOUT_ORDER) {
    if (parsed.plan[dayId]?.exercises) {
      plan[dayId] = parsed.plan[dayId];
    }
  }
  return {
    version: 1,
    plan,
    nextDayIndex:
      typeof parsed.nextDayIndex === 'number' &&
      parsed.nextDayIndex >= 0 &&
      parsed.nextDayIndex < WORKOUT_ORDER.length
        ? parsed.nextDayIndex
        : 0,
    history: parsed.history,
    archive: Array.isArray(parsed.archive) ? parsed.archive : [],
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
