import { AppSettings, SetTemplate, WorkoutDayId, WorkoutPlanDay } from '../types';

function uniformSets(
  count: number,
  targetRepsMin: number,
  targetRepsMax: number,
  startWeight: number,
  targetRir = 0
): SetTemplate[] {
  return Array.from({ length: count }, () => ({
    targetRepsMin,
    targetRepsMax,
    targetRir,
    startWeight,
  }));
}

export const DEFAULT_SETTINGS: AppSettings = {
  weightStep: 1.25,
  restTimerEnabled: false,
  restTimerSeconds: 150,
  restTimerSound: true,
};

export function createInitialPlan(): Record<WorkoutDayId, WorkoutPlanDay> {
  return {
    'push-1': {
      id: 'push-1',
      name: 'Push I',
      shortName: 'Push I',
      exercises: [
        {
          id: 'p1-brustpresse',
          name: 'Brustpresse',
          floor: '4.OG',
          note: '',
          sets: [
            { targetRepsMin: 6, targetRepsMax: 8, targetRir: 0, startWeight: 63 },
            { targetRepsMin: 6, targetRepsMax: 8, targetRir: 0, startWeight: 61 },
          ],
        },
        {
          id: 'p1-cable-flys',
          name: 'Cable Flys',
          floor: '4.OG',
          note: '',
          sets: uniformSets(2, 8, 15, 18, 0),
        },
        {
          id: 'p1-schulterpresse-d1',
          name: 'Schulterpresse d1',
          floor: '5.OG',
          note: '',
          sets: uniformSets(2, 6, 10, 59, 0),
        },
        {
          id: 'p1-seitheben-kabel',
          name: 'Seitheben Kabelturm',
          floor: '4.OG',
          note: '',
          sets: uniformSets(3, 8, 15, 9, 0),
        },
        {
          id: 'p1-trizepsstrecken',
          name: 'Trizepsstrecken Stange',
          floor: '4.OG',
          note: '',
          sets: uniformSets(2, 8, 15, 68, 0),
        },
        {
          id: 'p1-leg-extensions',
          name: 'Leg Extensions',
          floor: '6.OG',
          note: '',
          sets: [
            { targetRepsMin: 6, targetRepsMax: 12, targetRir: 0, startWeight: 95 },
            { targetRepsMin: 6, targetRepsMax: 10, targetRir: 0, startWeight: 95 },
            { targetRepsMin: 6, targetRepsMax: 10, targetRir: 0, startWeight: 95 },
          ],
        },
      ],
    },
    'pull-1': {
      id: 'pull-1',
      name: 'Pull I',
      shortName: 'Pull I',
      exercises: [
        {
          id: 'pl1-kabelrudern-eng',
          name: 'Kabelrudern eng',
          floor: '4.OG',
          note: '',
          sets: uniformSets(2, 5, 8, 82, 0),
        },
        {
          id: 'pl1-latzug-einarmig',
          name: 'Latzug einarmig',
          floor: '4.OG',
          note: '',
          sets: uniformSets(2, 6, 10, 36, 0),
        },
        {
          id: 'pl1-reverse-butterfly',
          name: 'Reverse Butterfly Kabelturm',
          floor: '4.OG',
          note: '',
          sets: uniformSets(2, 8, 15, 5, 0),
        },
        {
          id: 'pl1-bizeps-curls-kh',
          name: 'Bizeps Curls Kurzhantel',
          floor: '6.OG',
          note: '',
          sets: uniformSets(2, 6, 10, 17.5, 0),
        },
        {
          id: 'pl1-reverse-bizeps-curls',
          name: 'Reverse Bizeps Curls Kabelturm',
          floor: '6.OG',
          note: '',
          sets: uniformSets(1, 8, 15, 23, 0),
        },
        {
          id: 'pl1-seated-leg-curl',
          name: 'Seated Leg Curl',
          floor: '5.OG',
          note: '',
          sets: uniformSets(2, 6, 10, 55, 0),
        },
      ],
    },
    'push-2': {
      id: 'push-2',
      name: 'Push II',
      shortName: 'Push II',
      exercises: [
        {
          id: 'p2-schraegbank',
          name: 'Schrägbankdrücken',
          floor: '5.OG',
          note: '',
          sets: uniformSets(2, 6, 10, 60, 0),
        },
        {
          id: 'p2-brustpresse',
          name: 'Brustpresse',
          floor: '4.OG',
          note: '',
          sets: uniformSets(2, 6, 10, 61, 0),
        },
        {
          id: 'p2-leg-extensions',
          name: 'Leg Extensions',
          floor: '6.OG',
          note: '',
          sets: uniformSets(3, 6, 12, 95, 0),
        },
        {
          id: 'p2-seitheben',
          name: 'Seitheben',
          floor: '6.OG',
          note: '',
          sets: uniformSets(2, 8, 15, 9, 0),
        },
        {
          id: 'p2-seitheben-v2',
          name: 'Seitheben Variante 2',
          floor: '6.OG',
          note: '',
          sets: uniformSets(2, 8, 15, 9, 0),
        },
        {
          id: 'p2-katana-trizeps',
          name: 'Katana Trizeps',
          floor: '4.OG',
          note: '',
          sets: uniformSets(2, 8, 15, 20, 0),
        },
        {
          id: 'p2-trizepsdruecken',
          name: 'Trizepsdrücken',
          floor: '4.OG',
          note: '',
          sets: uniformSets(2, 8, 15, 68, 0),
        },
      ],
    },
    'pull-2': {
      id: 'pull-2',
      name: 'Pull II',
      shortName: 'Pull II',
      exercises: [
        {
          id: 'pl2-latzugmaschine',
          name: 'Latzugmaschine einarmig',
          floor: '4.OG',
          note: '',
          sets: [
            { targetRepsMin: 6, targetRepsMax: 8, targetRir: 0, startWeight: 86 },
            { targetRepsMin: 6, targetRepsMax: 8, targetRir: 0, startWeight: 81 },
          ],
        },
        {
          id: 'pl2-breites-rudern',
          name: 'Breites Rudern Maschine',
          floor: '5.OG',
          note: '',
          sets: uniformSets(2, 6, 10, 61, 0),
        },
        {
          id: 'pl2-kabelrudern-eng',
          name: 'Kabelrudern eng',
          floor: '4.OG',
          note: '',
          sets: uniformSets(2, 6, 10, 73, 0),
        },
        {
          id: 'pl2-hammer-curls',
          name: 'Hammer Curls Kabelzug',
          floor: '6.OG',
          note: '',
          sets: uniformSets(2, 6, 10, 64, 0),
        },
        {
          id: 'pl2-preacher-curls',
          name: 'Preacher Curls',
          floor: '6.OG',
          note: '',
          sets: uniformSets(2, 6, 10, 54, 0),
        },
        {
          id: 'pl2-seated-leg-curl',
          name: 'Seated Leg Curl',
          floor: '5.OG',
          note: '',
          sets: uniformSets(2, 6, 10, 52.5, 0),
        },
      ],
    },
  };
}
