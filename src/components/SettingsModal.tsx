import { RotateCcw, Timer, Volume2, X } from 'lucide-react';
import { AppSettings } from '../types';

interface SettingsModalProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetPlan: () => void;
  onClose: () => void;
}

const TIMER_PRESETS = [
  { label: '1:30', seconds: 90 },
  { label: '2:00', seconds: 120 },
  { label: '2:30', seconds: 150 },
  { label: '3:00', seconds: 180 },
  { label: '3:30', seconds: 210 },
];

export function SettingsModal({
  settings,
  onUpdateSettings,
  onResetPlan,
  onClose,
}: SettingsModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-zinc-50">Einstellungen</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schliessen"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800 text-zinc-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Rest Timer Toggle */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Timer className="h-5 w-5 text-emerald-400" />
                <div>
                  <p className="text-sm font-bold text-zinc-100">
                    Automatischer Pausentimer
                  </p>
                  <p className="text-xs text-zinc-400">
                    Startet beim Abhaken eines Satzes
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.restTimerEnabled}
                onClick={() =>
                  onUpdateSettings({
                    restTimerEnabled: !settings.restTimerEnabled,
                  })
                }
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  settings.restTimerEnabled ? 'bg-emerald-500' : 'bg-zinc-700'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white transition-transform ${
                    settings.restTimerEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {settings.restTimerEnabled && (
              <div className="mt-4 space-y-3 border-t border-zinc-800 pt-3">
                <div>
                  <p className="mb-2 text-xs font-medium text-zinc-400">
                    Standard-Pausenzeit
                  </p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {TIMER_PRESETS.map((preset) => (
                      <button
                        key={preset.seconds}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ restTimerSeconds: preset.seconds })
                        }
                        className={`h-9 rounded-lg text-xs font-bold transition-colors ${
                          settings.restTimerSeconds === preset.seconds
                            ? 'bg-emerald-500 text-zinc-950'
                            : 'bg-zinc-900 text-zinc-300 ring-1 ring-zinc-800'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2 text-xs text-zinc-300">
                    <Volume2 className="h-4 w-4 text-zinc-400" />
                    <span>Signalton & Vibration am Ende</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.restTimerSound}
                    onClick={() =>
                      onUpdateSettings({
                        restTimerSound: !settings.restTimerSound,
                      })
                    }
                    className={`relative h-6 w-10 rounded-full transition-colors ${
                      settings.restTimerSound ? 'bg-emerald-500' : 'bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                        settings.restTimerSound ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Reset Plan */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-zinc-100">
                  Startplan wiederherstellen
                </p>
                <p className="text-xs text-zinc-400">
                  Setzt nur den Plan zurück (Historie bleibt erhalten)
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      'Trainingsplan auf die ursprünglichen Startdaten zurücksetzen? Deine Historie bleibt erhalten.'
                    )
                  ) {
                    onResetPlan();
                    onClose();
                  }
                }}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-zinc-800 px-3 text-xs font-semibold text-zinc-200 active:scale-95"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 h-11 w-full rounded-xl bg-zinc-100 text-sm font-bold text-zinc-950"
        >
          Fertig
        </button>
      </div>
    </div>
  );
}
