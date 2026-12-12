import { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { AppState, WorkoutSession } from '../types';
import {
  formatReps,
  formatRir,
  formatWeight,
  getExerciseProgress,
  isReadyToProgress,
} from '../utils/progression';
import {
  exportHistoryAsCsv,
  exportStateAsJson,
  parseBackupJson,
} from '../utils/storage';

interface HistoryViewProps {
  state: AppState;
  onDeleteSession: (sessionId: string) => void;
  onImportState: (newState: AppState) => void;
}

export function HistoryView({
  state,
  onDeleteSession,
  onImportState,
}: HistoryViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    state.history[0]?.id ?? null
  );
  const [selectedExercise, setSelectedExercise] = useState<string>('');
  const [importStatus, setImportStatus] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uniqueExercises = useMemo(() => {
    const names = new Set<string>();
    for (const s of state.history) {
      for (const ex of s.exercises) {
        names.add(ex.exerciseName);
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'de'));
  }, [state.history]);

  const activeChartExercise =
    selectedExercise && uniqueExercises.includes(selectedExercise)
      ? selectedExercise
      : uniqueExercises[0] ?? '';

  const chartPoints = useMemo(
    () =>
      activeChartExercise
        ? getExerciseProgress(state.history, activeChartExercise)
        : [],
    [state.history, activeChartExercise]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseBackupJson(text);
      onImportState(imported);
      setImportStatus({
        type: 'ok',
        msg: `Backup wiederhergestellt (${imported.history.length} Trainings).`,
      });
    } catch (err) {
      setImportStatus({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Import fehlgeschlagen.',
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Backup & Export Actions */}
      <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/90 p-3.5">
        <h2 className="mb-2.5 text-sm font-bold text-zinc-100">
          Backup & Export
        </h2>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => exportStateAsJson(state)}
            className="flex flex-col items-center justify-center gap-1 rounded-xl bg-zinc-950 py-2.5 text-xs font-semibold text-zinc-200 ring-1 ring-zinc-800 active:scale-95"
          >
            <Download className="h-4 w-4 text-emerald-400" />
            JSON Backup
          </button>
          <button
            type="button"
            disabled={state.history.length === 0}
            onClick={() => exportHistoryAsCsv(state.history)}
            className="flex flex-col items-center justify-center gap-1 rounded-xl bg-zinc-950 py-2.5 text-xs font-semibold text-zinc-200 ring-1 ring-zinc-800 active:scale-95 disabled:opacity-40"
          >
            <FileSpreadsheet className="h-4 w-4 text-sky-400" />
            CSV Export
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center justify-center gap-1 rounded-xl bg-zinc-950 py-2.5 text-xs font-semibold text-zinc-200 ring-1 ring-zinc-800 active:scale-95"
          >
            <Upload className="h-4 w-4 text-amber-400" />
            Importieren
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
        {importStatus && (
          <p
            className={`mt-2.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              importStatus.type === 'ok'
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-red-500/15 text-red-300'
            }`}
          >
            {importStatus.msg}
          </p>
        )}
      </section>

      {/* Exercise Progress Sparkline */}
      {uniqueExercises.length > 0 && (
        <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/90 p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-bold text-zinc-100">
                Übungs-Verlauf
              </h2>
            </div>
            <select
              value={activeChartExercise}
              onChange={(e) => setSelectedExercise(e.target.value)}
              className="max-w-[190px] truncate rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs font-semibold text-zinc-100 focus:border-emerald-500 focus:outline-none"
            >
              {uniqueExercises.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <MiniProgressChart points={chartPoints} />
        </section>
      )}

      {/* Sessions List */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-zinc-200">
            Abgeschlossene Trainings ({state.history.length})
          </h2>
        </div>

        {state.history.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center">
            <p className="text-sm font-medium text-zinc-400">
              Noch keine abgeschlossenen Trainings.
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Schliesse dein erstes Training ab, um hier Verlauf und Fortschritt
              zu sehen.
            </p>
          </div>
        ) : (
          state.history.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              expanded={expandedId === session.id}
              onToggle={() =>
                setExpandedId((prev) => (prev === session.id ? null : session.id))
              }
              onDelete={() => onDeleteSession(session.id)}
            />
          ))
        )}
      </section>
    </div>
  );
}

function SessionCard({
  session,
  expanded,
  onToggle,
  onDelete,
}: {
  session: WorkoutSession;
  expanded: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const totalSets = session.exercises.reduce((sum, e) => sum + e.sets.length, 0);
  const totalVolume = Math.round(
    session.exercises.reduce(
      (sum, e) => sum + e.sets.reduce((s, set) => s + set.weight * set.reps, 0),
      0
    )
  );

  const dateLabel = new Date(session.completedAt).toLocaleDateString('de-CH', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeLabel = new Date(session.completedAt).toLocaleTimeString('de-CH', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-900/90">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left active:bg-zinc-800/40"
      >
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-zinc-50">
              {session.dayName}
            </span>
            <span className="text-xs text-zinc-400">
              {dateLabel} · {timeLabel}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            {totalSets} Sätze · {totalVolume.toLocaleString('de-CH')} kg Volumen
            {session.durationMinutes ? ` · ${session.durationMinutes} Min` : ''}
          </p>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-zinc-400" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-zinc-800/80 px-3.5 py-3 space-y-2.5">
          {session.exercises.map((ex, idx) => (
            <div key={`${ex.exerciseId}-${idx}`} className="text-xs">
              <div className="mb-1 flex items-center justify-between">
                <span className="font-semibold text-zinc-100">
                  {ex.exerciseName}
                </span>
                <span className="text-[11px] text-zinc-500">{ex.floor}</span>
              </div>
              <div className="space-y-1 pl-2 border-l border-zinc-800">
                {ex.sets.map((s) => {
                  const prog = isReadyToProgress(
                    s.reps,
                    s.actualRir,
                    s.targetRepsMax,
                    s.targetRir
                  );
                  return (
                    <div
                      key={s.setIndex}
                      className="flex items-center justify-between text-zinc-300"
                    >
                      <span>
                        Satz {s.setIndex + 1}:{' '}
                        <strong className="text-zinc-100">
                          {formatWeight(s.weight)} kg × {formatReps(s.reps)}
                        </strong>{' '}
                        <span className="text-zinc-400">
                          (RIR {formatRir(s.actualRir)})
                        </span>
                      </span>
                      {prog && (
                        <span className="text-[10px] font-semibold text-emerald-400">
                          + Steigern
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Dieses Training aus der Historie löschen?')) {
                  onDelete();
                }
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Eintrag löschen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MiniProgressChart({
  points,
}: {
  points: {
    date: string;
    maxWeight: number;
    totalVolume: number;
    topSetLabel: string;
  }[];
}) {
  if (points.length === 0) {
    return (
      <p className="text-xs text-zinc-500">Noch keine Daten für diese Übung.</p>
    );
  }

  const latest = points[points.length - 1];
  const first = points[0];
  const diff = Math.round((latest.maxWeight - first.maxWeight) * 100) / 100;

  if (points.length === 1) {
    return (
      <div className="rounded-xl bg-zinc-950 p-3 text-xs text-zinc-300 ring-1 ring-zinc-800">
        <div className="flex items-center justify-between">
          <span>Top-Satz: <strong>{latest.topSetLabel}</strong></span>
          <span className="text-zinc-400">Volumen: {latest.totalVolume} kg</span>
        </div>
        <p className="mt-1 text-[11px] text-zinc-500">
          Ab 2 Einheiten erscheint hier die Verlaufskurve.
        </p>
      </div>
    );
  }

  const w = 320;
  const h = 88;
  const padX = 12;
  const padY = 12;
  const weights = points.map((p) => p.maxWeight);
  const minW = Math.min(...weights);
  const maxW = Math.max(...weights);
  const range = maxW - minW || 1;

  const coords = points.map((p, i) => {
    const x = padX + (i / (points.length - 1)) * (w - padX * 2);
    const y = h - padY - ((p.maxWeight - minW) / range) * (h - padY * 2);
    return { x, y, p };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');

  return (
    <div className="rounded-xl bg-zinc-950 p-3 ring-1 ring-zinc-800">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="text-zinc-400">
          Top-Satz: <strong className="text-zinc-100">{latest.topSetLabel}</strong>
        </span>
        <span
          className={`font-semibold ${
            diff > 0
              ? 'text-emerald-400'
              : diff < 0
              ? 'text-amber-400'
              : 'text-zinc-400'
          }`}
        >
          {diff > 0 ? `+${formatWeight(diff)}` : formatWeight(diff)} kg
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-22 w-full overflow-visible">
        <polyline
          fill="none"
          stroke="#10b981"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />
        {coords.map((c, idx) => (
          <circle
            key={idx}
            cx={c.x}
            cy={c.y}
            r="3.5"
            fill="#10b981"
            stroke="#09090b"
            strokeWidth="1.5"
          />
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-zinc-500">
        <span>
          {new Date(first.date).toLocaleDateString('de-CH', {
            day: '2-digit',
            month: '2-digit',
          })}{' '}
          ({formatWeight(first.maxWeight)} kg)
        </span>
        <span>
          {new Date(latest.date).toLocaleDateString('de-CH', {
            day: '2-digit',
            month: '2-digit',
          })}{' '}
          ({formatWeight(latest.maxWeight)} kg)
        </span>
      </div>
    </div>
  );
}
