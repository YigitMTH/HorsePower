import { ExerciseStandard, MuscleGroup, RankTier } from '../types';

export const RANK_TIERS: RankTier[] = [
    { id: 'foal', level: 1, name: 'Foal', color: '#94A3B8' },
    { id: 'colt', level: 2, name: 'Colt', color: '#60A5FA' },
    { id: 'mustang', level: 3, name: 'Mustang', color: '#67C5AF' },
    { id: 'destrier', level: 4, name: 'Destrier', color: '#A78BFA' },
    { id: 'clydesdale', level: 5, name: 'Clydesdale', color: '#F59E0B' },
    { id: 'bucephalus', level: 6, name: 'Bucephalus', color: '#F43F5E' },
    { id: 'sleipnir', level: 7, name: 'Sleipnir', color: '#EAB308' },
];

export interface SeedExercise {
    slug: string;
    name: string;
    muscleGroup: MuscleGroup;
}

export const DEFAULT_EXERCISES: SeedExercise[] = [
    { slug: 'bench-press', name: 'Barbell Bench Press', muscleGroup: 'chest' },
    { slug: 'back-squat', name: 'Barbell Back Squat', muscleGroup: 'legs' },
    { slug: 'deadlift', name: 'Deadlift', muscleGroup: 'back' },
    { slug: 'overhead-press', name: 'Overhead Press', muscleGroup: 'shoulders' },
    { slug: 'barbell-row', name: 'Barbell Row', muscleGroup: 'back' },
    { slug: 'leg-press', name: 'Leg Press', muscleGroup: 'legs' },
];

/**
 * Bodyweight ratio thresholds per exercise (Estimated 1RM / Bodyweight).
 * Order strictly matches RANK_TIERS:
 * [Foal, Colt, Mustang, Destrier, Clydesdale, Bucephalus, Sleipnir]
 */
export const EXERCISE_STANDARDS: Record<string, ExerciseStandard> = {
    'bench-press': {
        slug: 'bench-press',
        male: [0, 0.5, 0.75, 1.0, 1.25, 1.5, 1.85],
        female: [0, 0.3, 0.5, 0.7, 0.9, 1.1, 1.35],
    },
    'back-squat': {
        slug: 'back-squat',
        male: [0, 0.75, 1.0, 1.35, 1.7, 2.05, 2.5],
        female: [0, 0.5, 0.75, 1.0, 1.3, 1.6, 1.95],
    },
    deadlift: {
        slug: 'deadlift',
        male: [0, 1.0, 1.35, 1.75, 2.15, 2.55, 3.0],
        female: [0, 0.65, 0.95, 1.25, 1.6, 1.95, 2.35],
    },
    'overhead-press': {
        slug: 'overhead-press',
        male: [0, 0.35, 0.5, 0.65, 0.85, 1.05, 1.25],
        female: [0, 0.2, 0.35, 0.45, 0.6, 0.75, 0.95],
    },
    'barbell-row': {
        slug: 'barbell-row',
        male: [0, 0.5, 0.7, 0.9, 1.15, 1.4, 1.65],
        female: [0, 0.3, 0.45, 0.65, 0.8, 1.0, 1.2],
    },
    'leg-press': {
        slug: 'leg-press',
        male: [0, 1.25, 1.75, 2.4, 3.1, 3.9, 4.75],
        female: [0, 0.85, 1.3, 1.85, 2.45, 3.1, 3.8],
    },
};

/** Fallback ratios if a user tracks a custom exercise without preset standards */
export const FALLBACK_STANDARD: ExerciseStandard = {
    slug: 'default',
    male: [0, 0.5, 0.75, 1.0, 1.25, 1.5, 1.85],
    female: [0, 0.3, 0.5, 0.7, 0.9, 1.1, 1.35],
};