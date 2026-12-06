import { Dumbbell, History, SlidersHorizontal } from 'lucide-react';
import { ActiveTab } from '../types';

interface BottomNavProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  historyCount: number;
}

export function BottomNav({
  activeTab,
  onChangeTab,
  historyCount,
}: BottomNavProps) {
  const items: {
    id: ActiveTab;
    label: string;
    icon: typeof Dumbbell;
    badge?: number;
  }[] = [
    { id: 'workout', label: 'Training', icon: Dumbbell },
    {
      id: 'history',
      label: 'Historie',
      icon: History,
      badge: historyCount > 0 ? historyCount : undefined,
    },
    { id: 'plan', label: 'Plan', icon: SlidersHorizontal },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800/90 bg-zinc-950/95 backdrop-blur-md pb-safe">
      <div className="mx-auto grid max-w-lg grid-cols-3 px-2 pt-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-semibold transition-colors ${
                active ? 'text-emerald-400' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {item.badge !== undefined && (
                  <span className="absolute -right-3 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-800 px-1 text-[10px] font-bold text-zinc-200">
                    {item.badge}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
