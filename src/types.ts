export type WorkoutDayId = 'push-1' | 'pull-1' | 'push-2' | 'pull-2';

export type WeightStep = 0.5 | 1.25 | 2.5;

export const WORKOUT_ORDER: WorkoutDayId[] = ['push-1', 'pull-1', 'push-2', 'pull-2'];

export const MUSCLE_GROUPS = [
  'Brust',
  'Rücken',
  'Schultern',
  'Bizeps',
  'Trizeps',
  'Beine',
  'Core',
  'Sonstiges',
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const RIR_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: '0' },
  { value: 0.5, label: '0.5' },
  { value: 1, label: '1' },
  { value: 2, label: '2' },
  { value: 3, label: '3+' },
];

export interface SetTemplate {
  targetRepsMin: number;
  targetRepsMax: number;
  targetRir: number;
  startWeight: number;
}

export interface ExerciseTemplate {
  id: string;
  name: string;
  floor: string;
  muscleGroup?: MuscleGroup;
  syncGroupId?: string;
  note?: string;
  sets: SetTemplate[];
}

export interface WorkoutPlanDay {
  id: WorkoutDayId;
  name: string;
  shortName: string;
  exercises: ExerciseTemplate[];
}

export interface LoggedSet {
  setIndex: number;
  weight: number;
  reps: number;
  actualRir: number;
  targetRepsMin: number;
  targetRepsMax: number;
  targetRir: number;
  completed: boolean;
}

export interface LoggedExercise {
  exerciseId: string;
  exerciseName: string;
  floor: string;
  sets: LoggedSet[];
}

export interface WorkoutSession {
  id: string;
  dayId: WorkoutDayId;
  dayName: string;
  completedAt: string; // ISO date string
  durationMinutes?: number;
  exercises: LoggedExercise[];
}

export interface DraftSet {
  weight: number | null;
  reps: number | null;
  actualRir: number;
  completed: boolean;
}

export interface ActiveDraft {
  dayId: WorkoutDayId;
  startedAt: string;
  setsByExercise: Record<string, DraftSet[]>;
  visibleSetCountByExercise?: Record<string, number>;
}

export interface ArchivedExercise {
  exercise: ExerciseTemplate;
  archivedAt: string;
  lastLoggedSets?: LoggedSet[];
  lastLoggedAt?: string;
}

export interface AppSettings {
  weightStep: WeightStep;
  restTimerEnabled: boolean; // Off by default per user preference
  restTimerSeconds: number;
  restTimerSound: boolean;
}

export interface AppState {
  version: number;
  dayOrder: WorkoutDayId[];
  plan: Record<WorkoutDayId, WorkoutPlanDay>;
  nextDayIndex: number; // 0..3 -> dayOrder
  history: WorkoutSession[];
  archive: ArchivedExercise[];
  activeDraft: ActiveDraft | null;
  settings: AppSettings;
}

export type ActiveTab = 'workout' | 'history' | 'plan';
