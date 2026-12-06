import { useCallback, useEffect, useMemo, useState } from 'react';
import { createInitialPlan } from '../data/initialPlan';
import {
  ActiveDraft,
  AppSettings,
  AppState,
  ArchivedExercise,
  DraftSet,
  ExerciseTemplate,
  LoggedExercise,
  WORKOUT_ORDER,
  WorkoutDayId,
  WorkoutSession,
} from '../types';
import {
  buildInitialDraftSets,
  findLastExerciseRecord,
  findLastSessionForDay,
  getSyncedDayGroup,
} from '../utils/progression';
import { loadState, saveState } from '../utils/storage';

function buildDraftForDay(state: AppState, dayId: WorkoutDayId): ActiveDraft {
  const dayPlan = state.plan[dayId];
  const setsByExercise: Record<string, DraftSet[]> = {};
  const visibleSetCountByExercise: Record<string, number> = {};

  for (const ex of dayPlan.exercises) {
    setsByExercise[ex.id] = buildInitialDraftSets(
      ex,
      state.history,
      dayId,
      state.archive
    );
    visibleSetCountByExercise[ex.id] = ex.sets.length;
  }

  return {
    dayId,
    startedAt: new Date().toISOString(),
    setsByExercise,
    visibleSetCountByExercise,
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

  // Ensure every exercise in currentDayPlan has draft sets aligned with its set count (plus any temporary extra sets)
  const currentDraftSets: Record<string, DraftSet[]> = useMemo(() => {
    const existing =
      state.activeDraft?.dayId === activeDayId
        ? state.activeDraft.setsByExercise
        : {};
    const result: Record<string, DraftSet[]> = {};

    for (const ex of currentDayPlan.exercises) {
      const defaults = buildInitialDraftSets(
        ex,
        state.history,
        activeDayId,
        state.archive
      );
      const saved = existing[ex.id];
      if (!saved) {
        result[ex.id] = defaults;
      } else {
        const len = Math.max(defaults.length, saved.length);
        result[ex.id] = Array.from(
          { length: len },
          (_, idx) => saved[idx] ?? defaults[idx] ?? defaults[defaults.length - 1]
        );
      }
    }
    return result;
  }, [state.activeDraft, state.history, state.archive, activeDayId, currentDayPlan]);

  const currentVisibleSetCounts: Record<string, number> = useMemo(() => {
    const savedCounts =
      state.activeDraft?.dayId === activeDayId
        ? state.activeDraft.visibleSetCountByExercise ?? {}
        : {};
    const result: Record<string, number> = {};
    for (const ex of currentDayPlan.exercises) {
      const count = savedCounts[ex.id];
      result[ex.id] =
        typeof count === 'number' && count >= 1 ? count : ex.sets.length;
    }
    return result;
  }, [state.activeDraft, activeDayId, currentDayPlan]);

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

        const defaults = buildInitialDraftSets(
          ex,
          prev.history,
          dayId,
          prev.archive
        );
        const existingSets = baseDraft.setsByExercise[exerciseId] ?? defaults;
        const len = Math.max(defaults.length, existingSets.length, setIndex + 1);
        const alignedSets = Array.from(
          { length: len },
          (_, i) =>
            existingSets[i] ?? defaults[i] ?? existingSets[existingSets.length - 1] ?? defaults[defaults.length - 1]
        );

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

  const changeVisibleSetCount = useCallback(
    (exerciseId: string, delta: 1 | -1) => {
      setState((prev) => {
        const dayId = prev.activeDraft?.dayId ?? WORKOUT_ORDER[prev.nextDayIndex];
        const baseDraft =
          prev.activeDraft?.dayId === dayId
            ? prev.activeDraft
            : buildDraftForDay(prev, dayId);

        const ex = prev.plan[dayId].exercises.find((e) => e.id === exerciseId);
        if (!ex) return prev;

        const currentVisible =
          baseDraft.visibleSetCountByExercise?.[exerciseId] ?? ex.sets.length;
        const maxSets = ex.sets.length + 3;
        const nextVisible = Math.max(1, Math.min(maxSets, currentVisible + delta));

        const defaults = buildInitialDraftSets(
          ex,
          prev.history,
          dayId,
          prev.archive
        );
        const existingSets = baseDraft.setsByExercise[exerciseId] ?? defaults;
        let nextSets = existingSets;

        // If expanding beyond current array length, clone the last set without deleting anything
        if (nextVisible > existingSets.length) {
          const templateSet =
            existingSets[existingSets.length - 1] ??
            defaults[defaults.length - 1];
          nextSets = [
            ...existingSets,
            ...Array.from(
              { length: nextVisible - existingSets.length },
              () => ({ ...templateSet, completed: false })
            ),
          ];
        }

        return {
          ...prev,
          activeDraft: {
            ...baseDraft,
            setsByExercise: {
              ...baseDraft.setsByExercise,
              [exerciseId]: nextSets,
            },
            visibleSetCountByExercise: {
              ...(baseDraft.visibleSetCountByExercise ?? {}),
              [exerciseId]: nextVisible,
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
      const draftSetsByEx =
        prev.activeDraft?.dayId === dayId ? prev.activeDraft.setsByExercise : {};
      const visibleCounts =
        prev.activeDraft?.dayId === dayId
          ? prev.activeDraft.visibleSetCountByExercise ?? {}
          : {};

      const loggedExercises: LoggedExercise[] = [];

      for (const ex of dayPlan.exercises) {
        const defaults = buildInitialDraftSets(
          ex,
          prev.history,
          dayId,
          prev.archive
        );
        const existing = draftSetsByEx[ex.id] ?? defaults;
        const visibleCount = visibleCounts[ex.id] ?? ex.sets.length;

        const completedSets = existing
          .slice(0, visibleCount)
          .map((s, idx) => {
            const tpl = ex.sets[idx] ?? ex.sets[ex.sets.length - 1];
            return {
              setIndex: idx,
              weight: s.weight,
              reps: s.reps,
              actualRir: s.actualRir,
              targetRepsMin: tpl.targetRepsMin,
              targetRepsMax: tpl.targetRepsMax,
              targetRir: tpl.targetRir,
              completed: s.completed,
            };
          })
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
      setState((prev) => {
        const targetEx = prev.plan[dayId].exercises.find(
          (e) => e.id === exerciseId
        );
        if (!targetEx) return prev;

        const syncedGroup = getSyncedDayGroup(dayId, targetEx.name);
        const targetNameLower = targetEx.name.trim().toLowerCase();
        const nextPlan = { ...prev.plan };

        for (const dId of syncedGroup ?? [dayId]) {
          nextPlan[dId] = {
            ...nextPlan[dId],
            exercises: nextPlan[dId].exercises.map((ex) =>
              ex.id === exerciseId ||
              (syncedGroup && ex.name.trim().toLowerCase() === targetNameLower)
                ? { ...ex, note }
                : ex
            ),
          };
        }

        return {
          ...prev,
          plan: nextPlan,
        };
      });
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

  const archiveExercise = useCallback(
    (dayId: WorkoutDayId, exerciseId: string) => {
      setState((prev) => {
        const ex = prev.plan[dayId].exercises.find((e) => e.id === exerciseId);
        if (!ex) return prev;

        const record = findLastExerciseRecord(
          prev.history,
          dayId,
          ex,
          prev.archive
        );

        const newEntry: ArchivedExercise = {
          exercise: ex,
          archivedAt: new Date().toISOString(),
          lastLoggedSets: record?.sets,
          lastLoggedAt: record?.completedAt,
        };

        const filteredArchive = prev.archive.filter(
          (a) =>
            a.exercise.id !== ex.id &&
            a.exercise.name.trim().toLowerCase() !== ex.name.trim().toLowerCase()
        );

        return {
          ...prev,
          plan: {
            ...prev.plan,
            [dayId]: {
              ...prev.plan[dayId],
              exercises: prev.plan[dayId].exercises.filter(
                (e) => e.id !== exerciseId
              ),
            },
          },
          archive: [newEntry, ...filteredArchive],
        };
      });
    },
    []
  );

  const restoreArchivedExercise = useCallback(
    (
      dayId: WorkoutDayId,
      archivedId: string,
      replaceExerciseId?: string
    ) => {
      setState((prev) => {
        const entry = prev.archive.find((a) => a.exercise.id === archivedId);
        if (!entry) return prev;

        let nextExercises = [...prev.plan[dayId].exercises];
        let nextArchive = prev.archive.filter(
          (a) => a.exercise.id !== archivedId
        );

        if (replaceExerciseId) {
          const toArchive = nextExercises.find(
            (e) => e.id === replaceExerciseId
          );
          if (toArchive) {
            const record = findLastExerciseRecord(
              prev.history,
              dayId,
              toArchive,
              prev.archive
            );
            nextArchive = [
              {
                exercise: toArchive,
                archivedAt: new Date().toISOString(),
                lastLoggedSets: record?.sets,
                lastLoggedAt: record?.completedAt,
              },
              ...nextArchive.filter(
                (a) =>
                  a.exercise.name.trim().toLowerCase() !==
                  toArchive.name.trim().toLowerCase()
              ),
            ];
            nextExercises = nextExercises.map((e) =>
              e.id === replaceExerciseId ? entry.exercise : e
            );
          }
        } else {
          nextExercises.push(entry.exercise);
        }

        return {
          ...prev,
          plan: {
            ...prev.plan,
            [dayId]: {
              ...prev.plan[dayId],
              exercises: nextExercises,
            },
          },
          archive: nextArchive,
        };
      });
    },
    []
  );

  const deleteArchivedExercise = useCallback((archivedId: string) => {
    setState((prev) => ({
      ...prev,
      archive: prev.archive.filter((a) => a.exercise.id !== archivedId),
    }));
  }, []);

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
    currentVisibleSetCounts,
    selectDay,
    updateDraftSet,
    changeVisibleSetCount,
    finishWorkout,
    updateSettings,
    updateExerciseNote,
    upsertExercise,
    archiveExercise,
    restoreArchivedExercise,
    deleteArchivedExercise,
    deleteExercise,
    moveExercise,
    deleteSession,
    importFullState,
    resetPlanToDefault,
  };
}
