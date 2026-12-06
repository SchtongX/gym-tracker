import { Plus, Timer, X } from 'lucide-react';

interface RestTimerBarProps {
  remainingSeconds: number;
  totalSeconds: number;
  onAddSeconds: (delta: number) => void;
  onSkip: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function RestTimerBar({
  remainingSeconds,
  totalSeconds,
  onAddSeconds,
  onSkip,
}: RestTimerBarProps) {
  const progress =
    totalSeconds > 0
      ? Math.max(0, Math.min(100, (remainingSeconds / totalSeconds) * 100))
      : 0;

  return (
    <div className="fixed inset-x-0 bottom-[74px] z-40 px-3.5">
      <div className="mx-auto max-w-lg overflow-hidden rounded-2xl border border-emerald-500/40 bg-zinc-900/95 shadow-2xl shadow-black/70 backdrop-blur-md">
        <div className="h-1 w-full bg-zinc-800">
          <div
            className="h-full bg-emerald-400 transition-all duration-1000 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Timer className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                Pause
              </p>
              <p className="font-mono text-xl font-bold leading-none text-zinc-50">
                {formatClock(remainingSeconds)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAddSeconds(30)}
              className="flex h-9 items-center gap-1 rounded-lg bg-zinc-800 px-3 text-xs font-bold text-zinc-100 ring-1 ring-zinc-700 active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              30s
            </button>
            <button
              type="button"
              onClick={onSkip}
              className="flex h-9 items-center gap-1 rounded-lg bg-zinc-100 px-3 text-xs font-bold text-zinc-950 active:scale-95"
            >
              <X className="h-3.5 w-3.5" />
              Skip
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
