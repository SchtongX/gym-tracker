import { useCallback, useEffect, useMemo, useState } from 'react';
import { createInitialPlan } from '../data/initialPlan';
import {
  ActiveDraft,
  AppSettings,
  AppState,
  DraftSet,
  ExerciseTemplate,
  LoggedExercise,
  WORKOUT_ORDER,
  WorkoutDayId,
  WorkoutSession,
} from '../types';
import { buildInitialDraftSets, findLastSessionForDay } from '../utils/progression';
import { loadState, saveState } from '../utils/storage';

function buildDraftForDay(
  state: AppState,
  dayId: WorkoutDayId
): ActiveDraft {
  const dayPlan = state.plan[dayId];
  const lastSession = findLastSessionForDay(state.history, dayId);
  const setsByExercise: Record<string, DraftSet[]> = {};

  for (const ex of dayPlan.exercises) {
    setsByExercise[ex.id] = buildInitialDraftSets(ex, lastSession);
  }

  return {
    dayId,
    startedAt: new Date().toISOString(),
    setsByExercise,
  };
}

export function useGymStore() {
  const [state, setState] = useState<AppState>(() => loadState());

  useEffect(() => {
    saveState(state);
  }, [state]);

  const scheduledDayId: WorkoutDayId = WORKOUT_ORDER[state.nextDayIndex];
  const activeDayId: WorkoutDayId = state.activeDraft?.dayId ?? scheduledDayId;
  const currentDayPlan = state.plan[activeDayId];

  const lastSessionForActiveDay = useMemo(
    () => findLastSessionForDay(state.history, activeDayId),
    [state.history, activeDayId]
  );

  // Ensure every exercise in currentDayPlan has draft sets aligned with its set count
  const currentDraftSets: Record<string, DraftSet[]> = useMemo(() => {
    const existing = state.activeDraft?.dayId === activeDayId ? state.activeDraft.setsByExercise : {};
    const result: Record<string, DraftSet[]> = {};

    for (const ex of currentDayPlan.exercises) {
      const defaults = buildInitialDraftSets(ex, lastSessionForActiveDay);
      const saved = existing[ex.id];
      if (!saved) {
        result[ex.id] = defaults;
      } else {
        result[ex.id] = defaults.map((def, idx) => saved[idx] ?? def);
      }
    }
    return result;
  }, [state.activeDraft, activeDayId, currentDayPlan, lastSessionForActiveDay]);

  const selectDay = useCallback((dayId: WorkoutDayId) => {
    setState((prev) => {
      if (prev.activeDraft?.dayId === dayId) return prev;
      return {
        ...prev,
        activeDraft: buildDraftForDay(prev, dayId),
      };
    });
  }, []);

  const updateDraftSet = useCallback(
    (exerciseId: string, setIndex: number, patch: Partial<DraftSet>) => {
      setState((prev) => {
        const dayId = prev.activeDraft?.dayId ?? WORKOUT_ORDER[prev.nextDayIndex];
        const baseDraft =
          prev.activeDraft?.dayId === dayId
            ? prev.activeDraft
            : buildDraftForDay(prev, dayId);

        const dayPlan = prev.plan[dayId];
        const ex = dayPlan.exercises.find((e) => e.id === exerciseId);
        if (!ex) return prev;

        const lastSession = findLastSessionForDay(prev.history, dayId);
        const defaults = buildInitialDraftSets(ex, lastSession);
        const existingSets = baseDraft.setsByExercise[exerciseId] ?? defaults;
        const alignedSets = defaults.map((def, i) => existingSets[i] ?? def);

        const updatedSets = alignedSets.map((s, i) =>
          i === setIndex ? { ...s, ...patch } : s
        );

        return {
          ...prev,
          activeDraft: {
            ...baseDraft,
            setsByExercise: {
              ...baseDraft.setsByExercise,
              [exerciseId]: updatedSets,
            },
          },
        };
      });
    },
    []
  );

  const finishWorkout = useCallback((): WorkoutSession | null => {
    let createdSession: WorkoutSession | null = null;

    setState((prev) => {
      const dayId = prev.activeDraft?.dayId ?? WORKOUT_ORDER[prev.nextDayIndex];
      const dayPlan = prev.plan[dayId];
      const lastSession = findLastSessionForDay(prev.history, dayId);
      const draftSetsByEx =
        prev.activeDraft?.dayId === dayId ? prev.activeDraft.setsByExercise : {};

      const loggedExercises: LoggedExercise[] = [];

      for (const ex of dayPlan.exercises) {
        const defaults = buildInitialDraftSets(ex, lastSession);
        const exSets = defaults.map((def, i) => draftSetsByEx[ex.id]?.[i] ?? def);

        const completedSets = exSets
          .map((s, idx) => ({
            setIndex: idx,
            weight: s.weight,
            reps: s.reps,
            actualRir: s.actualRir,
            targetRepsMin: ex.sets[idx].targetRepsMin,
            targetRepsMax: ex.sets[idx].targetRepsMax,
            targetRir: ex.sets[idx].targetRir,
            completed: s.completed,
          }))
          .filter((s) => s.completed);

        if (completedSets.length > 0) {
          loggedExercises.push({
            exerciseId: ex.id,
            exerciseName: ex.name,
            floor: ex.floor,
            sets: completedSets,
          });
        }
      }

      if (loggedExercises.length === 0) {
        return prev;
      }

      const now = new Date();
      const startedAt = prev.activeDraft?.startedAt
        ? new Date(prev.activeDraft.startedAt)
        : now;
      const durationMinutes = Math.max(
        1,
        Math.round((now.getTime() - startedAt.getTime()) / 60000)
      );

      createdSession = {
        id: `session-${now.getTime()}`,
        dayId,
        dayName: dayPlan.name,
        completedAt: now.toISOString(),
        durationMinutes,
        exercises: loggedExercises,
      };

      const completedIdx = WORKOUT_ORDER.indexOf(dayId);
      const nextDayIndex = (completedIdx + 1) % WORKOUT_ORDER.length;

      return {
        ...prev,
        nextDayIndex,
        history: [createdSession, ...prev.history],
        activeDraft: null,
      };
    });

    return createdSession;
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const updateExerciseNote = useCallback(
    (dayId: WorkoutDayId, exerciseId: string, note: string) => {
      setState((prev) => ({
        ...prev,
        plan: {
          ...prev.plan,
          [dayId]: {
            ...prev.plan[dayId],
            exercises: prev.plan[dayId].exercises.map((ex) =>
              ex.id === exerciseId ? { ...ex, note } : ex
            ),
          },
        },
      }));
    },
    []
  );

  const upsertExercise = useCallback(
    (dayId: WorkoutDayId, exercise: ExerciseTemplate) => {
      setState((prev) => {
        const exercises = prev.plan[dayId].exercises;
        const exists = exercises.some((e) => e.id === exercise.id);
        const nextExercises = exists
          ? exercises.map((e) => (e.id === exercise.id ? exercise : e))
          : [...exercises, exercise];

        return {
          ...prev,
          plan: {
            ...prev.plan,
            [dayId]: {
              ...prev.plan[dayId],
              exercises: nextExercises,
            },
          },
        };
      });
    },
    []
  );

  const deleteExercise = useCallback((dayId: WorkoutDayId, exerciseId: string) => {
    setState((prev) => ({
      ...prev,
      plan: {
        ...prev.plan,
        [dayId]: {
          ...prev.plan[dayId],
          exercises: prev.plan[dayId].exercises.filter((e) => e.id !== exerciseId),
        },
      },
    }));
  }, []);

  const moveExercise = useCallback(
    (dayId: WorkoutDayId, exerciseId: string, direction: 'up' | 'down') => {
      setState((prev) => {
        const list = [...prev.plan[dayId].exercises];
        const idx = list.findIndex((e) => e.id === exerciseId);
        if (idx === -1) return prev;
        const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= list.length) return prev;
        [list[idx], list[targetIdx]] = [list[targetIdx], list[idx]];

        return {
          ...prev,
          plan: {
            ...prev.plan,
            [dayId]: {
              ...prev.plan[dayId],
              exercises: list,
            },
          },
        };
      });
    },
    []
  );

  const deleteSession = useCallback((sessionId: string) => {
    setState((prev) => ({
      ...prev,
      history: prev.history.filter((s) => s.id !== sessionId),
    }));
  }, []);

  const importFullState = useCallback((newState: AppState) => {
    setState(newState);
  }, []);

  const resetPlanToDefault = useCallback(() => {
    setState((prev) => ({
      ...prev,
      plan: createInitialPlan(),
      activeDraft: null,
    }));
  }, []);

  return {
    state,
    scheduledDayId,
    activeDayId,
    currentDayPlan,
    lastSessionForActiveDay,
    currentDraftSets,
    selectDay,
    updateDraftSet,
    finishWorkout,
    updateSettings,
    updateExerciseNote,
    upsertExercise,
    deleteExercise,
    moveExercise,
    deleteSession,
    importFullState,
    resetPlanToDefault,
  };
}
