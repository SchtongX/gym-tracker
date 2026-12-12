import { Settings, Timer } from 'lucide-react';
import { WeightStep, WorkoutDayId, WorkoutPlanDay } from '../types';

interface TopBarProps {
  plan: Record<WorkoutDayId, WorkoutPlanDay>;
  dayOrder: WorkoutDayId[];
  scheduledDayId: WorkoutDayId;
  activeDayId: WorkoutDayId;
  weightStep: WeightStep;
  restTimerEnabled: boolean;
  onSelectDay: (dayId: WorkoutDayId) => void;
  onChangeWeightStep: (step: WeightStep) => void;
  onOpenSettings: () => void;
  showWorkoutControls: boolean;
}

const WEIGHT_STEPS: WeightStep[] = [0.5, 1.25, 2.5];

export function TopBar({
  plan,
  dayOrder,
  scheduledDayId,
  activeDayId,
  weightStep,
  restTimerEnabled,
  onSelectDay,
  onChangeWeightStep,
  onOpenSettings,
  showWorkoutControls,
}: TopBarProps) {
  const isManualOverride = activeDayId !== scheduledDayId;

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/95 backdrop-blur-md pt-safe">
      <div className="mx-auto max-w-lg px-3.5 py-2.5">
        {/* Top Row: Title + Quick Controls */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-zinc-50">
                {showWorkoutControls ? plan[activeDayId].name : 'Gym Tracker'}
              </h1>
              {showWorkoutControls && !isManualOverride && (
                <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-400 ring-1 ring-emerald-500/30">
                  Dran
                </span>
              )}
              {showWorkoutControls && isManualOverride && (
                <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300 ring-1 ring-amber-500/30">
                  Manuell
                </span>
              )}
            </div>
            {showWorkoutControls && isManualOverride && (
              <p className="text-[11px] text-zinc-400">
                Eigentlich dran: {plan[scheduledDayId].name}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {showWorkoutControls && (
              <div
                className="flex items-center rounded-lg bg-zinc-900 p-0.5 ring-1 ring-zinc-800"
                role="group"
                aria-label="Gewichtsschrittweite"
              >
                {WEIGHT_STEPS.map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => onChangeWeightStep(step)}
                    className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                      weightStep === step
                        ? 'bg-zinc-100 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    ±{step}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Einstellungen"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-zinc-300 ring-1 ring-zinc-800 active:scale-95 hover:text-white"
            >
              <Settings className="h-4 w-4" />
              {restTimerEnabled && (
                <span
                  title="Pausentimer aktiv"
                  className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-500 text-zinc-950"
                >
                  <Timer className="h-2.5 w-2.5" />
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Subtle Manual Day Switcher in configured dayOrder */}
        {showWorkoutControls && (
          <div className="mt-2.5 grid grid-cols-4 gap-1.5">
            {dayOrder.map((dayId) => {
              const isSelected = dayId === activeDayId;
              const isScheduled = dayId === scheduledDayId;
              return (
                <button
                  key={dayId}
                  type="button"
                  onClick={() => onSelectDay(dayId)}
                  className={`relative flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition-all active:scale-[0.98] ${
                    isSelected
                      ? 'bg-zinc-100 text-zinc-950 shadow-sm'
                      : 'bg-zinc-900/90 text-zinc-400 ring-1 ring-zinc-800/80 hover:text-zinc-200'
                  }`}
                >
                  <span>{plan[dayId].shortName}</span>
                  {isScheduled && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? 'bg-emerald-600' : 'bg-emerald-400'
                      }`}
                      title="Nächstes geplantes Training"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
}
