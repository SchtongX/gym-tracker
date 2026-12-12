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
  WorkoutPlanDay,
  WorkoutSession,
} from '../types';
import {
  buildInitialDraftSets,
  findLastExerciseRecord,
  findLastSessionForDay,
  getSyncedPartners,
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
      state.plan,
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

/**
 * Cleans up any orphan syncGroupId that only appears on a single exercise across the entire plan.
 */
function cleanupOrphanSyncGroups(
  plan: Record<WorkoutDayId, WorkoutPlanDay>
): Record<WorkoutDayId, WorkoutPlanDay> {
  const counts: Record<string, number> = {};
  for (const dId of WORKOUT_ORDER) {
    for (const ex of plan[dId].exercises) {
      if (ex.syncGroupId) {
        counts[ex.syncGroupId] = (counts[ex.syncGroupId] ?? 0) + 1;
      }
    }
  }

  const nextPlan = { ...plan };
  for (const dId of WORKOUT_ORDER) {
    nextPlan[dId] = {
      ...nextPlan[dId],
      exercises: nextPlan[dId].exercises.map((ex) => {
        if (ex.syncGroupId && (counts[ex.syncGroupId] ?? 0) < 2) {
          const { syncGroupId: _, ...rest } = ex;
          return rest;
        }
        return ex;
      }),
    };
  }
  return nextPlan;
}

export function useGymStore() {
  const [state, setState] = useState<AppState>(() => loadState());

  useEffect(() => {
    saveState(state);
  }, [state]);

  const dayOrder = state.dayOrder;
  const scheduledDayId: WorkoutDayId =
    dayOrder[state.nextDayIndex] ?? dayOrder[0];
  const activeDayId: WorkoutDayId = state.activeDraft?.dayId ?? scheduledDayId;
  const currentDayPlan = state.plan[activeDayId];

  const lastSessionForActiveDay = useMemo(
    () => findLastSessionForDay(state.history, activeDayId),
    [state.history, activeDayId]
  );

  // Ensure every exercise in currentDayPlan has draft sets aligned with its set count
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
        state.plan,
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
  }, [
    state.activeDraft,
    state.history,
    state.plan,
    state.archive,
    activeDayId,
    currentDayPlan,
  ]);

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

  const reorderDays = useCallback((newOrder: WorkoutDayId[]) => {
    setState((prev) => {
      const prevScheduledDayId =
        prev.dayOrder[prev.nextDayIndex] ?? prev.dayOrder[0];
      const nextIdx = newOrder.indexOf(prevScheduledDayId);
      return {
        ...prev,
        dayOrder: newOrder,
        nextDayIndex:
          prev.history.length === 0 ? 0 : nextIdx >= 0 ? nextIdx : 0,
      };
    });
  }, []);

  const updateDraftSet = useCallback(
    (exerciseId: string, setIndex: number, patch: Partial<DraftSet>) => {
      setState((prev) => {
        const dayId =
          prev.activeDraft?.dayId ??
          prev.dayOrder[prev.nextDayIndex] ??
          prev.dayOrder[0];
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
          prev.plan,
          dayId,
          prev.archive
        );
        const existingSets = baseDraft.setsByExercise[exerciseId] ?? defaults;
        const len = Math.max(defaults.length, existingSets.length, setIndex + 1);
        const alignedSets = Array.from(
          { length: len },
          (_, i) =>
            existingSets[i] ??
            defaults[i] ??
            existingSets[existingSets.length - 1] ??
            defaults[defaults.length - 1]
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
        const dayId =
          prev.activeDraft?.dayId ??
          prev.dayOrder[prev.nextDayIndex] ??
          prev.dayOrder[0];
        const baseDraft =
          prev.activeDraft?.dayId === dayId
            ? prev.activeDraft
            : buildDraftForDay(prev, dayId);

        const ex = prev.plan[dayId].exercises.find((e) => e.id === exerciseId);
        if (!ex) return prev;

        const currentVisible =
          baseDraft.visibleSetCountByExercise?.[exerciseId] ?? ex.sets.length;
        const maxSets = ex.sets.length + 3;
        const nextVisible = Math.max(
          1,
          Math.min(maxSets, currentVisible + delta)
        );

        const defaults = buildInitialDraftSets(
          ex,
          prev.history,
          prev.plan,
          dayId,
          prev.archive
        );
        const existingSets = baseDraft.setsByExercise[exerciseId] ?? defaults;
        let nextSets = existingSets;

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
      const dayId =
        prev.activeDraft?.dayId ??
        prev.dayOrder[prev.nextDayIndex] ??
        prev.dayOrder[0];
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
          prev.plan,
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
              weight: s.weight ?? 0,
              reps: s.reps ?? 0,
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

      const completedIdx = prev.dayOrder.indexOf(dayId);
      const nextDayIndex =
        completedIdx >= 0 ? (completedIdx + 1) % prev.dayOrder.length : 0;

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

        const partners = getSyncedPartners(prev.plan, dayId, targetEx);
        const idsToUpdate = new Set<string>([
          exerciseId,
          ...partners.map((p) => p.exercise.id),
        ]);

        const nextPlan = { ...prev.plan };
        for (const dId of WORKOUT_ORDER) {
          nextPlan[dId] = {
            ...nextPlan[dId],
            exercises: nextPlan[dId].exercises.map((ex) =>
              idsToUpdate.has(ex.id) ? { ...ex, note } : ex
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

  /**
   * Saves an exercise and optionally links/unlinks it with a partner exercise in another day.
   * partnerTarget: null = disable sync for this exercise; { dayId, exerciseId } = sync with partner.
   */
  const upsertExercise = useCallback(
    (
      dayId: WorkoutDayId,
      exercise: ExerciseTemplate,
      partnerTarget?: { dayId: WorkoutDayId; exerciseId: string } | null
    ) => {
      setState((prev) => {
        let nextPlan = { ...prev.plan };

        // Clone day arrays so we can mutate cleanly
        for (const dId of WORKOUT_ORDER) {
          nextPlan[dId] = {
            ...nextPlan[dId],
            exercises: [...nextPlan[dId].exercises],
          };
        }

        let updatedExercise = { ...exercise };

        if (partnerTarget === null) {
          // Explicitly disable sync on this exercise
          const { syncGroupId: _, ...rest } = updatedExercise;
          updatedExercise = rest;
        } else if (partnerTarget) {
          // Find partner exercise
          const partnerList = nextPlan[partnerTarget.dayId].exercises;
          const partnerIdx = partnerList.findIndex(
            (e) => e.id === partnerTarget.exerciseId
          );
          if (partnerIdx !== -1) {
            const partnerEx = partnerList[partnerIdx];
            const sharedGroupId =
              partnerEx.syncGroupId ??
              updatedExercise.syncGroupId ??
              `sync-${Date.now()}`;
            updatedExercise = { ...updatedExercise, syncGroupId: sharedGroupId };
            partnerList[partnerIdx] = {
              ...partnerEx,
              syncGroupId: sharedGroupId,
            };
          }
        }

        const exercises = nextPlan[dayId].exercises;
        const exists = exercises.some((e) => e.id === updatedExercise.id);
        nextPlan[dayId] = {
          ...nextPlan[dayId],
          exercises: exists
            ? exercises.map((e) =>
                e.id === updatedExercise.id ? updatedExercise : e
              )
            : [...exercises, updatedExercise],
        };

        nextPlan = cleanupOrphanSyncGroups(nextPlan);

        return {
          ...prev,
          plan: nextPlan,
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
          prev.plan,
          dayId,
          ex,
          prev.archive
        );

        const { syncGroupId: _, ...exWithoutSync } = ex;

        const newEntry: ArchivedExercise = {
          exercise: exWithoutSync,
          archivedAt: new Date().toISOString(),
          lastLoggedSets: record?.sets,
          lastLoggedAt: record?.completedAt,
        };

        const filteredArchive = prev.archive.filter(
          (a) =>
            a.exercise.id !== ex.id &&
            a.exercise.name.trim().toLowerCase() !== ex.name.trim().toLowerCase()
        );

        const nextPlan = cleanupOrphanSyncGroups({
          ...prev.plan,
          [dayId]: {
            ...prev.plan[dayId],
            exercises: prev.plan[dayId].exercises.filter(
              (e) => e.id !== exerciseId
            ),
          },
        });

        return {
          ...prev,
          plan: nextPlan,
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
              prev.plan,
              dayId,
              toArchive,
              prev.archive
            );
            const { syncGroupId: _, ...toArchiveClean } = toArchive;
            nextArchive = [
              {
                exercise: toArchiveClean,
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

        const nextPlan = cleanupOrphanSyncGroups({
          ...prev.plan,
          [dayId]: {
            ...prev.plan[dayId],
            exercises: nextExercises,
          },
        });

        return {
          ...prev,
          plan: nextPlan,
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
      plan: cleanupOrphanSyncGroups({
        ...prev.plan,
        [dayId]: {
          ...prev.plan[dayId],
          exercises: prev.plan[dayId].exercises.filter((e) => e.id !== exerciseId),
        },
      }),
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
      dayOrder: [...WORKOUT_ORDER],
      plan: createInitialPlan(),
      nextDayIndex: 0,
      activeDraft: null,
    }));
  }, []);

  return {
    state,
    dayOrder,
    scheduledDayId,
    activeDayId,
    currentDayPlan,
    lastSessionForActiveDay,
    currentDraftSets,
    currentVisibleSetCounts,
    selectDay,
    reorderDays,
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
