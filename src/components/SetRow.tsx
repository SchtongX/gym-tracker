import { Check, Minus, Plus, TrendingUp } from 'lucide-react';
import { DraftSet, RIR_OPTIONS, SetTemplate, WeightStep } from '../types';
import {
  SetReference,
  formatRir,
  formatWeight,
  isReadyToProgress,
} from '../utils/progression';

interface SetRowProps {
  setIndex: number;
  template: SetTemplate;
  draft: DraftSet;
  reference: SetReference;
  weightStep: WeightStep;
  onChange: (patch: Partial<DraftSet>) => void;
  onToggleComplete: (nextCompleted: boolean) => void;
}

export function SetRow({
  setIndex,
  template,
  draft,
  reference,
  weightStep,
  onChange,
  onToggleComplete,
}: SetRowProps) {
  const readyToProgress =
    draft.completed &&
    isReadyToProgress(
      draft.reps,
      draft.actualRir,
      template.targetRepsMax,
      template.targetRir
    );

  const adjustWeight = (delta: number) => {
    const next = Math.max(0, Math.round((draft.weight + delta) * 100) / 100);
    onChange({ weight: next });
  };

  const adjustReps = (delta: number) => {
    const next = Math.max(0, draft.reps + delta);
    onChange({ reps: next });
  };

  const handleWeightInput = (raw: string) => {
    const normalized = raw.replace(',', '.');
    const parsed = parseFloat(normalized);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onChange({ weight: parsed });
    } else if (raw === '') {
      onChange({ weight: 0 });
    }
  };

  const handleRepsInput = (raw: string) => {
    const parsed = parseInt(raw, 10);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onChange({ reps: parsed });
    } else if (raw === '') {
      onChange({ reps: 0 });
    }
  };

  return (
    <div
      className={`rounded-xl border p-3 transition-colors ${
        readyToProgress
          ? 'border-emerald-500/50 bg-emerald-950/25'
          : draft.completed
          ? 'border-zinc-700/80 bg-zinc-900/60'
          : 'border-zinc-800 bg-zinc-950/60'
      }`}
    >
      {/* Header Row: Set # + Target + Last Reference + Progression Badge */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-zinc-800 px-1.5 text-xs font-bold text-zinc-200">
            S{setIndex + 1}
          </span>
          <span className="text-xs font-medium text-zinc-300">
            Ziel: <strong className="text-zinc-100">{template.targetRepsMin}–{template.targetRepsMax}</strong> Wdh · RIR{' '}
            <strong className="text-zinc-100">{template.targetRir}</strong>
          </span>
        </div>

        {readyToProgress ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/40">
            <TrendingUp className="h-3 w-3" />
            Steigern!
          </span>
        ) : (
          <span className="text-[11px] text-zinc-400">
            {reference.source === 'last' ? (
              <>
                {reference.syncedFromDay
                  ? `Letztes (${reference.syncedFromDay}): `
                  : 'Letztes Mal: '}
                <span className="font-semibold text-zinc-200">
                  {formatWeight(reference.weight)} kg × {reference.reps}
                </span>{' '}
                (RIR {formatRir(reference.actualRir ?? 0)})
              </>
            ) : (
              <>
                Startvorgabe:{' '}
                <span className="font-semibold text-zinc-200">
                  {formatWeight(reference.weight)} kg
                </span>
              </>
            )}
          </span>
        )}
      </div>

      {/* Main Input Grid: Weight & Reps steppers + Complete Button */}
      <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
        {/* Weight Stepper */}
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Gewicht (kg)
          </label>
          <div className="flex h-11 items-center overflow-hidden rounded-lg bg-zinc-900 ring-1 ring-zinc-700/80">
            <button
              type="button"
              onClick={() => adjustWeight(-weightStep)}
              aria-label="Gewicht verringern"
              className="flex h-full w-10 shrink-0 items-center justify-center text-zinc-300 active:bg-zinc-800"
            >
              <Minus className="h-4 w-4" />
            </button>
            <input
              type="number"
              inputMode="decimal"
              step={weightStep}
              value={draft.weight}
              onChange={(e) => handleWeightInput(e.target.value)}
              aria-label={`Satz ${setIndex + 1} Gewicht in kg`}
              className="w-full min-w-0 bg-transparent text-center text-base font-bold text-zinc-50 outline-none"
            />
            <button
              type="button"
              onClick={() => adjustWeight(weightStep)}
              aria-label="Gewicht erhöhen"
              className="flex h-full w-10 shrink-0 items-center justify-center text-zinc-300 active:bg-zinc-800"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Reps Stepper */}
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Wdh. eff.
          </label>
          <div className="flex h-11 items-center overflow-hidden rounded-lg bg-zinc-900 ring-1 ring-zinc-700/80">
            <button
              type="button"
              onClick={() => adjustReps(-1)}
              aria-label="Wiederholungen verringern"
              className="flex h-full w-10 shrink-0 items-center justify-center text-zinc-300 active:bg-zinc-800"
            >
              <Minus className="h-4 w-4" />
            </button>
            <input
              type="number"
              inputMode="numeric"
              value={draft.reps}
              onChange={(e) => handleRepsInput(e.target.value)}
              aria-label={`Satz ${setIndex + 1} Wiederholungen`}
              className="w-full min-w-0 bg-transparent text-center text-base font-bold text-zinc-50 outline-none"
            />
            <button
              type="button"
              onClick={() => adjustReps(1)}
              aria-label="Wiederholungen erhöhen"
              className="flex h-full w-10 shrink-0 items-center justify-center text-zinc-300 active:bg-zinc-800"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Complete Checkbox Button */}
        <button
          type="button"
          onClick={() => onToggleComplete(!draft.completed)}
          aria-label={draft.completed ? 'Satz als offen markieren' : 'Satz abhaken'}
          aria-pressed={draft.completed}
          className={`flex h-11 w-12 items-center justify-center rounded-lg font-bold transition-all active:scale-95 ${
            readyToProgress
              ? 'bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-500/20'
              : draft.completed
              ? 'bg-zinc-100 text-zinc-950'
              : 'bg-zinc-800 text-zinc-400 ring-1 ring-zinc-700 hover:text-zinc-200'
          }`}
        >
          <Check className="h-5 w-5 stroke-[2.75]" />
        </button>
      </div>

      {/* Ist-RIR Quick Selector */}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          Ist-RIR
        </span>
        <div className="grid flex-1 max-w-[240px] grid-cols-5 gap-1">
          {RIR_OPTIONS.map((opt) => {
            const active = draft.actualRir === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ actualRir: opt.value })}
                className={`h-8 rounded-md text-xs font-bold transition-colors active:scale-95 ${
                  active
                    ? 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-500/60'
                    : 'bg-zinc-900 text-zinc-400 ring-1 ring-zinc-800 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
