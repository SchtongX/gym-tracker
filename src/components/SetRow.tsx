import { useEffect, useState } from 'react';
import { Check, Minus, Plus, TrendingUp } from 'lucide-react';
import { DraftSet, RIR_OPTIONS, SetTemplate, WeightStep } from '../types';
import {
  SetReference,
  formatReps,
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

function parseDecimalInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const normalized = trimmed.replace(',', '.');
  if (!/^\d*\.?\d*$/.test(normalized) || normalized === '.') return null;
  const parsed = parseFloat(normalized);
  return Number.isNaN(parsed) || parsed < 0 ? null : parsed;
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
  const [weightText, setWeightText] = useState<string>(() =>
    draft.weight === null ? '' : formatWeight(draft.weight)
  );
  const [repsText, setRepsText] = useState<string>(() =>
    draft.reps === null ? '' : formatReps(draft.reps)
  );

  // Keep local text synced when draft changes externally (e.g., switching day or +/- buttons)
  useEffect(() => {
    const parsedLocal = parseDecimalInput(weightText);
    if (draft.weight === null) {
      if (weightText !== '') setWeightText('');
    } else if (parsedLocal !== draft.weight) {
      setWeightText(formatWeight(draft.weight));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.weight]);

  useEffect(() => {
    const parsedLocal = parseDecimalInput(repsText);
    if (draft.reps === null) {
      if (repsText !== '') setRepsText('');
    } else if (parsedLocal !== draft.reps) {
      setRepsText(formatReps(draft.reps));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.reps]);

  const readyToProgress =
    draft.completed &&
    draft.reps !== null &&
    isReadyToProgress(
      draft.reps,
      draft.actualRir,
      template.targetRepsMax,
      template.targetRir
    );

  const adjustWeight = (delta: number) => {
    const base = draft.weight ?? reference.weight;
    const next = Math.max(0, Math.round((base + delta) * 100) / 100);
    setWeightText(formatWeight(next));
    onChange({ weight: next });
  };

  const adjustReps = (delta: number) => {
    const base = draft.reps ?? reference.reps ?? template.targetRepsMin;
    const next = Math.max(0, Math.round((base + delta) * 100) / 100);
    setRepsText(formatReps(next));
    onChange({ reps: next });
  };

  const handleWeightInput = (raw: string) => {
    // Allow empty string or digits with a single comma/dot
    if (raw === '') {
      setWeightText('');
      onChange({ weight: null });
      return;
    }
    if (!/^\d*[.,]?\d*$/.test(raw)) return;
    setWeightText(raw);
    const parsed = parseDecimalInput(raw);
    if (parsed !== null) {
      onChange({ weight: parsed });
    }
  };

  const handleRepsInput = (raw: string) => {
    if (raw === '') {
      setRepsText('');
      onChange({ reps: null });
      return;
    }
    if (!/^\d*[.,]?\d*$/.test(raw)) return;
    setRepsText(raw);
    const parsed = parseDecimalInput(raw);
    if (parsed !== null) {
      onChange({ reps: parsed });
    }
  };

  const weightPlaceholder = formatWeight(reference.weight);
  const repsPlaceholder = formatReps(
    reference.source === 'last' && reference.reps !== undefined
      ? reference.reps
      : template.targetRepsMin
  );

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
            Ziel:{' '}
            <strong className="text-zinc-100">
              {template.targetRepsMin}–{template.targetRepsMax}
            </strong>{' '}
            Wdh · RIR <strong className="text-zinc-100">{template.targetRir}</strong>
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
                  {formatWeight(reference.weight)} kg ×{' '}
                  {formatReps(reference.reps ?? 0)}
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
              type="text"
              inputMode="decimal"
              value={weightText}
              placeholder={weightPlaceholder}
              onChange={(e) => handleWeightInput(e.target.value)}
              aria-label={`Satz ${setIndex + 1} Gewicht in kg`}
              className="w-full min-w-0 bg-transparent text-center text-base font-bold text-zinc-50 placeholder:text-zinc-600 outline-none"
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
              type="text"
              inputMode="decimal"
              value={repsText}
              placeholder={repsPlaceholder}
              onChange={(e) => handleRepsInput(e.target.value)}
              aria-label={`Satz ${setIndex + 1} Wiederholungen`}
              className="w-full min-w-0 bg-transparent text-center text-base font-bold text-zinc-50 placeholder:text-zinc-600 outline-none"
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
          aria-label={
            draft.completed ? 'Satz als offen markieren' : 'Satz abhaken'
          }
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
