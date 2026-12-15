import {
    BodyRegion,
    ExerciseStandard,
    TargetMuscle,
} from '../types';

export interface ExerciseAnatomy {
    primary: TargetMuscle[];
    secondary: TargetMuscle[];
}

/** Head-to-toe display order for the left ladder on the Body-to-Rank screen */
export const BODY_REGION_ORDER: BodyRegion[] = [
    'shoulders',
    'chest',
    'back',
    'arms',
    'core',
    'legs',
];

export const BODY_REGION_LABELS: Record<BodyRegion, string> = {
    shoulders: 'Shoulders',
    chest: 'Chest',
    back: 'Back',
    arms: 'Arms',
    core: 'Core',
    legs: 'Legs',
};

export const TARGET_MUSCLE_LABELS: Record<TargetMuscle, string> = {
    chest: 'Chest',
    front_delts: 'Front Delts',
    side_delts: 'Side Delts',
    rear_delts: 'Rear Delts',
    traps: 'Traps',
    lats: 'Lats',
    upper_back: 'Upper Back',
    lower_back: 'Lower Back',
    biceps: 'Biceps',
    triceps: 'Triceps',
    forearms: 'Forearms',
    abs: 'Abs',
    quads: 'Quads',
    hamstrings: 'Hamstrings',
    glutes: 'Glutes',
    calves: 'Calves',
};

export const TARGET_MUSCLE_TO_REGION: Record<TargetMuscle, BodyRegion> = {
    front_delts: 'shoulders',
    side_delts: 'shoulders',
    rear_delts: 'shoulders',
    chest: 'chest',
    traps: 'back',
    lats: 'back',
    upper_back: 'back',
    lower_back: 'back',
    biceps: 'arms',
    triceps: 'arms',
    forearms: 'arms',
    abs: 'core',
    quads: 'legs',
    hamstrings: 'legs',
    glutes: 'legs',
    calves: 'legs',
};

export const DEFAULT_EXERCISE_ANATOMY: Record<string, ExerciseAnatomy> = {
    // Chest
    'bench-press': { primary: ['chest'], secondary: ['front_delts', 'triceps'] },
    'incline-bench-press': { primary: ['chest', 'front_delts'], secondary: ['triceps'] },
    'db-bench-press': { primary: ['chest'], secondary: ['front_delts', 'triceps'] },
    'incline-db-press': { primary: ['chest', 'front_delts'], secondary: ['triceps'] },
    'chest-dips': { primary: ['chest', 'triceps'], secondary: ['front_delts'] },
    'push-up': { primary: ['chest'], secondary: ['front_delts', 'triceps', 'abs'] },
    'cable-fly': { primary: ['chest'], secondary: ['front_delts'] },

    // Back
    deadlift: { primary: ['lower_back', 'glutes', 'hamstrings'], secondary: ['traps', 'upper_back', 'forearms'] },
    'barbell-row': { primary: ['upper_back', 'lats'], secondary: ['biceps', 'rear_delts', 'lower_back'] },
    'pull-up': { primary: ['lats', 'upper_back'], secondary: ['biceps', 'forearms'] },
    'chin-up': { primary: ['lats', 'biceps'], secondary: ['upper_back', 'forearms'] },
    'lat-pulldown': { primary: ['lats'], secondary: ['biceps', 'upper_back'] },
    'seated-cable-row': { primary: ['upper_back', 'lats'], secondary: ['biceps', 'rear_delts'] },
    'db-row': { primary: ['lats', 'upper_back'], secondary: ['biceps', 'rear_delts'] },

    // Legs
    'back-squat': { primary: ['quads', 'glutes'], secondary: ['hamstrings', 'lower_back', 'abs'] },
    'front-squat': { primary: ['quads'], secondary: ['glutes', 'abs', 'upper_back'] },
    'leg-press': { primary: ['quads', 'glutes'], secondary: ['hamstrings'] },
    'romanian-deadlift': { primary: ['hamstrings', 'glutes'], secondary: ['lower_back', 'forearms'] },
    'hip-thrust': { primary: ['glutes'], secondary: ['hamstrings'] },
    'bulgarian-split-squat': { primary: ['quads', 'glutes'], secondary: ['hamstrings'] },
    'leg-extension': { primary: ['quads'], secondary: [] },
    'leg-curl': { primary: ['hamstrings'], secondary: ['calves'] },
    'standing-calf-raise': { primary: ['calves'], secondary: [] },

    // Shoulders
    'overhead-press': { primary: ['front_delts', 'side_delts'], secondary: ['triceps', 'traps', 'abs'] },
    'db-shoulder-press': { primary: ['front_delts', 'side_delts'], secondary: ['triceps'] },
    'arnold-press': { primary: ['front_delts', 'side_delts'], secondary: ['triceps'] },
    'lateral-raise': { primary: ['side_delts'], secondary: ['traps'] },
    'face-pull': { primary: ['rear_delts', 'upper_back'], secondary: ['traps'] },

    // Arms
    'barbell-curl': { primary: ['biceps'], secondary: ['forearms'] },
    'db-curl': { primary: ['biceps'], secondary: ['forearms'] },
    'hammer-curl': { primary: ['biceps', 'forearms'], secondary: [] },
    'tricep-pushdown': { primary: ['triceps'], secondary: [] },
    'skull-crusher': { primary: ['triceps'], secondary: [] },
    'overhead-tricep-ext': { primary: ['triceps'], secondary: [] },

    // Core
    plank: { primary: ['abs'], secondary: ['front_delts', 'lower_back'] },
    'hanging-leg-raise': { primary: ['abs'], secondary: ['forearms'] },
    'cable-crunch': { primary: ['abs'], secondary: [] },

    // Full Body / Cardio / Recovery
    'dead-hang': { primary: ['forearms', 'lats'], secondary: ['upper_back'] },
    'incline-walk': { primary: ['calves', 'glutes', 'hamstrings'], secondary: ['quads'] },
    running: { primary: ['quads', 'hamstrings', 'calves'], secondary: ['glutes', 'abs'] },
};

/**
 * Supplemental standards for isolation exercises (rankSlot = null).
 * These NEVER count toward the 5-pattern Overall Rank, but allow Arms & Core
 * to earn realistic tiers on the Body-to-Rank silhouette.
 */
export const SUPPLEMENTAL_EXERCISE_STANDARDS: Record<string, ExerciseStandard> = {
    'barbell-curl': {
        slug: 'barbell-curl',
        male: [0, 0.25, 0.35, 0.45, 0.6, 0.75, 0.9],
        female: [0, 0.15, 0.22, 0.3, 0.4, 0.5, 0.65],
    },
    'db-curl': {
        slug: 'db-curl',
        male: [0, 0.22, 0.32, 0.42, 0.55, 0.7, 0.85],
        female: [0, 0.14, 0.2, 0.28, 0.38, 0.48, 0.6],
    },
    'hammer-curl': {
        slug: 'hammer-curl',
        male: [0, 0.25, 0.36, 0.48, 0.62, 0.78, 0.95],
        female: [0, 0.16, 0.24, 0.32, 0.42, 0.54, 0.68],
    },
    'skull-crusher': {
        slug: 'skull-crusher',
        male: [0, 0.25, 0.38, 0.5, 0.65, 0.8, 1.0],
        female: [0, 0.15, 0.24, 0.34, 0.45, 0.58, 0.72],
    },
    'tricep-pushdown': {
        slug: 'tricep-pushdown',
        male: [0, 0.3, 0.45, 0.6, 0.78, 0.95, 1.15],
        female: [0, 0.2, 0.3, 0.42, 0.55, 0.68, 0.85],
    },
    'overhead-tricep-ext': {
        slug: 'overhead-tricep-ext',
        male: [0, 0.25, 0.38, 0.52, 0.68, 0.85, 1.05],
        female: [0, 0.16, 0.25, 0.36, 0.48, 0.62, 0.76],
    },
    'cable-crunch': {
        slug: 'cable-crunch',
        male: [0, 0.4, 0.6, 0.85, 1.1, 1.35, 1.65],
        female: [0, 0.25, 0.4, 0.6, 0.8, 1.0, 1.25],
    },
    'lateral-raise': {
        slug: 'lateral-raise',
        male: [0, 0.15, 0.22, 0.3, 0.4, 0.5, 0.62],
        female: [0, 0.1, 0.15, 0.22, 0.3, 0.38, 0.48],
    },
    'cable-fly': {
        slug: 'cable-fly',
        male: [0, 0.3, 0.45, 0.65, 0.85, 1.05, 1.3],
        female: [0, 0.2, 0.32, 0.45, 0.6, 0.75, 0.95],
    },
    'leg-extension': {
        slug: 'leg-extension',
        male: [0, 0.5, 0.75, 1.05, 1.35, 1.65, 2.0],
        female: [0, 0.35, 0.55, 0.8, 1.05, 1.3, 1.6],
    },
    'leg-curl': {
        slug: 'leg-curl',
        male: [0, 0.4, 0.6, 0.85, 1.1, 1.35, 1.65],
        female: [0, 0.28, 0.45, 0.65, 0.85, 1.05, 1.3],
    },
    'standing-calf-raise': {
        slug: 'standing-calf-raise',
        male: [0, 0.75, 1.1, 1.5, 1.9, 2.35, 2.85],
        female: [0, 0.5, 0.75, 1.05, 1.4, 1.75, 2.15],
    },
};

export function getDefaultPrimaryMuscles(slug: string): TargetMuscle[] {
    return DEFAULT_EXERCISE_ANATOMY[slug]?.primary ?? [];
}

export interface DurationStandard {
    slug: string;
    /** 7 effective-second thresholds matching Foal -> Sleipnir */
    male: [number, number, number, number, number, number, number];
    female: [number, number, number, number, number, number, number];
}

/**
 * Isometric hold standards (seconds).
 * Never affects 5-pattern Overall Rank; powers Body Map (Core) & Log hold badges.
 * Cardio exercises stay unranked on purpose.
 */
export const DURATION_STANDARDS: Record<string, DurationStandard> = {
    plank: {
        slug: 'plank',
        male: [0, 30, 60, 120, 180, 240, 300],
        female: [0, 25, 50, 95, 145, 200, 255],
    },
    'dead-hang': {
        slug: 'dead-hang',
        male: [0, 20, 45, 75, 105, 150, 210],
        female: [0, 15, 35, 60, 90, 125, 175],
    },
};

export function hasDurationStandard(slug: string): boolean {
    return slug in DURATION_STANDARDS;
}