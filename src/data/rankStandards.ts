import {
    ExerciseStandard,
    ExerciseTag,
    LoadType,
    MuscleGroup,
    RankSlot,
    RankTier,
    TrackingMode,
} from '../types';

/** Reps above this ceiling are capped in Epley 1RM math to avoid inflated estimates */
export const MAX_EPLEY_RANK_REPS = 12;

/**
 * Maximum continuous score per movement slot (7.0 = Sleipnir floor, +0.25 headroom).
 * Allows 4 strong Sleipnir patterns + 1 Bucephalus pattern to average >= 7.0
 * without letting a single outlier lift mask weak patterns.
 */
export const MAX_SLOT_SCORE = 7.25;

export const ALL_RANK_SLOTS: RankSlot[] = [
    'horizontal_push',
    'vertical_push',
    'squat',
    'hinge',
    'pull',
];

export const RANK_SLOT_LABELS: Record<RankSlot, string> = {
    horizontal_push: 'Horizontal Push',
    vertical_push: 'Vertical Push',
    squat: 'Squat',
    hinge: 'Hinge',
    pull: 'Pull',
};

export const ALL_MUSCLE_GROUPS: MuscleGroup[] = [
    'chest',
    'back',
    'legs',
    'shoulders',
    'arms',
    'core',
    'full_body',
];

export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
    chest: 'Chest',
    back: 'Back',
    legs: 'Legs',
    shoulders: 'Shoulders',
    arms: 'Arms',
    core: 'Core',
    full_body: 'Full Body',
};

export const ALL_EXERCISE_TAGS: ExerciseTag[] = [
    'push',
    'pull',
    'compound',
    'isolation',
    'barbell',
    'dumbbell',
    'bodyweight',
    'machine',
    'cable',
    'cardio',
    'recovery',
];

export const EXERCISE_TAG_LABELS: Record<ExerciseTag, string> = {
    push: 'Push',
    pull: 'Pull',
    compound: 'Compound',
    isolation: 'Isolation',
    barbell: 'Barbell',
    dumbbell: 'Dumbbell',
    bodyweight: 'Bodyweight',
    machine: 'Machine',
    cable: 'Cable',
    cardio: 'Cardio',
    recovery: 'Recovery',
};

export const LOAD_TYPE_LABELS: Record<LoadType, string> = {
    barbell: 'Barbell',
    dumbbell_single: 'Dumbbell (per hand)',
    bodyweight_plus: 'Bodyweight + Added',
    machine: 'Machine',
};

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
    loadType: LoadType;
    trackingMode: TrackingMode;
    rankSlot: RankSlot | null;
    tags: ExerciseTag[];
}

export const DEFAULT_EXERCISES: SeedExercise[] = [
    // --- CHEST (7) ---
    {
        slug: 'bench-press',
        name: 'Barbell Bench Press',
        muscleGroup: 'chest',
        loadType: 'barbell',
        trackingMode: 'weight_reps',
        rankSlot: 'horizontal_push',
        tags: ['push', 'compound', 'barbell'],
    },
    {
        slug: 'incline-bench-press',
        name: 'Incline Barbell Bench Press',
        muscleGroup: 'chest',
        loadType: 'barbell',
        trackingMode: 'weight_reps',
        rankSlot: 'horizontal_push',
        tags: ['push', 'compound', 'barbell'],
    },
    {
        slug: 'db-bench-press',
        name: 'Dumbbell Bench Press',
        muscleGroup: 'chest',
        loadType: 'dumbbell_single',
        trackingMode: 'weight_reps',
        rankSlot: 'horizontal_push',
        tags: ['push', 'compound', 'dumbbell'],
    },
    {
        slug: 'incline-db-press',
        name: 'Incline Dumbbell Press',
        muscleGroup: 'chest',
        loadType: 'dumbbell_single',
        trackingMode: 'weight_reps',
        rankSlot: 'horizontal_push',
        tags: ['push', 'compound', 'dumbbell'],
    },
    {
        slug: 'chest-dips',
        name: 'Chest Dips',
        muscleGroup: 'chest',
        loadType: 'bodyweight_plus',
        trackingMode: 'weight_reps',
        rankSlot: 'horizontal_push',
        tags: ['push', 'compound', 'bodyweight'],
    },
    {
        slug: 'push-up',
        name: 'Push-Up',
        muscleGroup: 'chest',
        loadType: 'bodyweight_plus',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['push', 'compound', 'bodyweight'],
    },
    {
        slug: 'cable-fly',
        name: 'Cable Chest Fly',
        muscleGroup: 'chest',
        loadType: 'machine',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['push', 'isolation', 'cable'],
    },

    // --- BACK (7) ---
    {
        slug: 'deadlift',
        name: 'Deadlift',
        muscleGroup: 'back',
        loadType: 'barbell',
        trackingMode: 'weight_reps',
        rankSlot: 'hinge',
        tags: ['pull', 'compound', 'barbell'],
    },
    {
        slug: 'barbell-row',
        name: 'Barbell Row',
        muscleGroup: 'back',
        loadType: 'barbell',
        trackingMode: 'weight_reps',
        rankSlot: 'pull',
        tags: ['pull', 'compound', 'barbell'],
    },
    {
        slug: 'pull-up',
        name: 'Pull-Up',
        muscleGroup: 'back',
        loadType: 'bodyweight_plus',
        trackingMode: 'weight_reps',
        rankSlot: 'pull',
        tags: ['pull', 'compound', 'bodyweight'],
    },
    {
        slug: 'chin-up',
        name: 'Chin-Up',
        muscleGroup: 'back',
        loadType: 'bodyweight_plus',
        trackingMode: 'weight_reps',
        rankSlot: 'pull',
        tags: ['pull', 'compound', 'bodyweight'],
    },
    {
        slug: 'lat-pulldown',
        name: 'Lat Pulldown',
        muscleGroup: 'back',
        loadType: 'machine',
        trackingMode: 'weight_reps',
        rankSlot: 'pull',
        tags: ['pull', 'compound', 'cable', 'machine'],
    },
    {
        slug: 'seated-cable-row',
        name: 'Seated Cable Row',
        muscleGroup: 'back',
        loadType: 'machine',
        trackingMode: 'weight_reps',
        rankSlot: 'pull',
        tags: ['pull', 'compound', 'cable', 'machine'],
    },
    {
        slug: 'db-row',
        name: 'Dumbbell Row',
        muscleGroup: 'back',
        loadType: 'dumbbell_single',
        trackingMode: 'weight_reps',
        rankSlot: 'pull',
        tags: ['pull', 'compound', 'dumbbell'],
    },

    // --- LEGS (9) ---
    {
        slug: 'back-squat',
        name: 'Barbell Back Squat',
        muscleGroup: 'legs',
        loadType: 'barbell',
        trackingMode: 'weight_reps',
        rankSlot: 'squat',
        tags: ['compound', 'barbell'],
    },
    {
        slug: 'front-squat',
        name: 'Barbell Front Squat',
        muscleGroup: 'legs',
        loadType: 'barbell',
        trackingMode: 'weight_reps',
        rankSlot: 'squat',
        tags: ['compound', 'barbell'],
    },
    {
        slug: 'leg-press',
        name: 'Leg Press',
        muscleGroup: 'legs',
        loadType: 'machine',
        trackingMode: 'weight_reps',
        rankSlot: 'squat',
        tags: ['compound', 'machine'],
    },
    {
        slug: 'romanian-deadlift',
        name: 'Romanian Deadlift',
        muscleGroup: 'legs',
        loadType: 'barbell',
        trackingMode: 'weight_reps',
        rankSlot: 'hinge',
        tags: ['pull', 'compound', 'barbell'],
    },
    {
        slug: 'hip-thrust',
        name: 'Barbell Hip Thrust',
        muscleGroup: 'legs',
        loadType: 'barbell',
        trackingMode: 'weight_reps',
        rankSlot: 'hinge',
        tags: ['compound', 'barbell'],
    },
    {
        slug: 'bulgarian-split-squat',
        name: 'Bulgarian Split Squat',
        muscleGroup: 'legs',
        loadType: 'dumbbell_single',
        trackingMode: 'weight_reps',
        rankSlot: 'squat',
        tags: ['compound', 'dumbbell'],
    },
    {
        slug: 'leg-extension',
        name: 'Leg Extension',
        muscleGroup: 'legs',
        loadType: 'machine',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['isolation', 'machine'],
    },
    {
        slug: 'leg-curl',
        name: 'Leg Curl',
        muscleGroup: 'legs',
        loadType: 'machine',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['isolation', 'machine'],
    },
    {
        slug: 'standing-calf-raise',
        name: 'Standing Calf Raise',
        muscleGroup: 'legs',
        loadType: 'machine',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['isolation', 'machine'],
    },

    // --- SHOULDERS (5) ---
    {
        slug: 'overhead-press',
        name: 'Overhead Press',
        muscleGroup: 'shoulders',
        loadType: 'barbell',
        trackingMode: 'weight_reps',
        rankSlot: 'vertical_push',
        tags: ['push', 'compound', 'barbell'],
    },
    {
        slug: 'db-shoulder-press',
        name: 'Dumbbell Shoulder Press',
        muscleGroup: 'shoulders',
        loadType: 'dumbbell_single',
        trackingMode: 'weight_reps',
        rankSlot: 'vertical_push',
        tags: ['push', 'compound', 'dumbbell'],
    },
    {
        slug: 'arnold-press',
        name: 'Arnold Press',
        muscleGroup: 'shoulders',
        loadType: 'dumbbell_single',
        trackingMode: 'weight_reps',
        rankSlot: 'vertical_push',
        tags: ['push', 'compound', 'dumbbell'],
    },
    {
        slug: 'lateral-raise',
        name: 'Dumbbell Lateral Raise',
        muscleGroup: 'shoulders',
        loadType: 'dumbbell_single',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['push', 'isolation', 'dumbbell'],
    },
    {
        slug: 'face-pull',
        name: 'Cable Face Pull',
        muscleGroup: 'shoulders',
        loadType: 'machine',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['pull', 'isolation', 'cable'],
    },

    // --- ARMS (6) ---
    {
        slug: 'barbell-curl',
        name: 'Barbell Curl',
        muscleGroup: 'arms',
        loadType: 'barbell',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['pull', 'isolation', 'barbell'],
    },
    {
        slug: 'db-curl',
        name: 'Dumbbell Curl',
        muscleGroup: 'arms',
        loadType: 'dumbbell_single',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['pull', 'isolation', 'dumbbell'],
    },
    {
        slug: 'hammer-curl',
        name: 'Hammer Curl',
        muscleGroup: 'arms',
        loadType: 'dumbbell_single',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['pull', 'isolation', 'dumbbell'],
    },
    {
        slug: 'tricep-pushdown',
        name: 'Cable Tricep Pushdown',
        muscleGroup: 'arms',
        loadType: 'machine',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['push', 'isolation', 'cable'],
    },
    {
        slug: 'skull-crusher',
        name: 'Skull Crusher',
        muscleGroup: 'arms',
        loadType: 'barbell',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['push', 'isolation', 'barbell'],
    },
    {
        slug: 'overhead-tricep-ext',
        name: 'Overhead Tricep Extension',
        muscleGroup: 'arms',
        loadType: 'machine',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['push', 'isolation', 'cable'],
    },

    // --- CORE (3) ---
    {
        slug: 'plank',
        name: 'Plank',
        muscleGroup: 'core',
        loadType: 'bodyweight_plus',
        trackingMode: 'duration',
        rankSlot: null,
        tags: ['bodyweight', 'isolation'],
    },
    {
        slug: 'hanging-leg-raise',
        name: 'Hanging Leg Raise',
        muscleGroup: 'core',
        loadType: 'bodyweight_plus',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['bodyweight', 'isolation'],
    },
    {
        slug: 'cable-crunch',
        name: 'Cable Crunch',
        muscleGroup: 'core',
        loadType: 'machine',
        trackingMode: 'weight_reps',
        rankSlot: null,
        tags: ['isolation', 'cable'],
    },

    // --- FULL BODY / CARDIO / RECOVERY (3) ---
    {
        slug: 'dead-hang',
        name: 'Dead Hang',
        muscleGroup: 'full_body',
        loadType: 'bodyweight_plus',
        trackingMode: 'duration',
        rankSlot: null,
        tags: ['pull', 'bodyweight', 'recovery'],
    },
    {
        slug: 'incline-walk',
        name: 'Incline Treadmill Walk',
        muscleGroup: 'full_body',
        loadType: 'bodyweight_plus',
        trackingMode: 'duration',
        rankSlot: null,
        tags: ['cardio', 'bodyweight'],
    },
    {
        slug: 'running',
        name: 'Running / Jogging',
        muscleGroup: 'full_body',
        loadType: 'bodyweight_plus',
        trackingMode: 'duration',
        rankSlot: null,
        tags: ['cardio', 'bodyweight'],
    },
];

/**
 * Bodyweight ratio thresholds per ranked exercise (Estimated 1RM / Bodyweight).
 * Order strictly matches RANK_TIERS:
 * [Foal, Colt, Mustang, Destrier, Clydesdale, Bucephalus, Sleipnir]
 */
export const EXERCISE_STANDARDS: Record<string, ExerciseStandard> = {
    // Horizontal Push
    'bench-press': {
        slug: 'bench-press',
        male: [0, 0.5, 0.75, 1.0, 1.25, 1.5, 1.85],
        female: [0, 0.3, 0.5, 0.7, 0.9, 1.1, 1.35],
    },
    'incline-bench-press': {
        slug: 'incline-bench-press',
        male: [0, 0.4, 0.65, 0.85, 1.1, 1.3, 1.6],
        female: [0, 0.25, 0.4, 0.6, 0.75, 0.95, 1.15],
    },
    'db-bench-press': {
        slug: 'db-bench-press',
        male: [0, 0.4, 0.65, 0.85, 1.1, 1.3, 1.6],
        female: [0, 0.25, 0.4, 0.6, 0.75, 0.95, 1.15],
    },
    'incline-db-press': {
        slug: 'incline-db-press',
        male: [0, 0.35, 0.55, 0.75, 0.95, 1.15, 1.4],
        female: [0, 0.2, 0.35, 0.5, 0.65, 0.85, 1.05],
    },
    'chest-dips': {
        slug: 'chest-dips',
        male: [0, 1.0, 1.15, 1.35, 1.55, 1.8, 2.05],
        female: [0, 0.85, 1.0, 1.15, 1.3, 1.5, 1.75],
    },

    // Vertical Push
    'overhead-press': {
        slug: 'overhead-press',
        male: [0, 0.35, 0.5, 0.65, 0.85, 1.05, 1.25],
        female: [0, 0.2, 0.35, 0.45, 0.6, 0.75, 0.95],
    },
    'db-shoulder-press': {
        slug: 'db-shoulder-press',
        male: [0, 0.35, 0.5, 0.65, 0.85, 1.05, 1.25],
        female: [0, 0.2, 0.35, 0.45, 0.6, 0.75, 0.95],
    },
    'arnold-press': {
        slug: 'arnold-press',
        male: [0, 0.3, 0.45, 0.6, 0.75, 0.95, 1.15],
        female: [0, 0.18, 0.3, 0.4, 0.55, 0.7, 0.85],
    },

    // Squat
    'back-squat': {
        slug: 'back-squat',
        male: [0, 0.75, 1.0, 1.35, 1.7, 2.05, 2.5],
        female: [0, 0.5, 0.75, 1.0, 1.3, 1.6, 1.95],
    },
    'front-squat': {
        slug: 'front-squat',
        male: [0, 0.6, 0.8, 1.1, 1.35, 1.65, 2.0],
        female: [0, 0.4, 0.6, 0.8, 1.05, 1.3, 1.6],
    },
    'leg-press': {
        slug: 'leg-press',
        male: [0, 1.25, 1.75, 2.4, 3.1, 3.9, 4.75],
        female: [0, 0.85, 1.3, 1.85, 2.45, 3.1, 3.8],
    },
    'bulgarian-split-squat': {
        slug: 'bulgarian-split-squat',
        male: [0, 0.4, 0.6, 0.85, 1.1, 1.35, 1.65],
        female: [0, 0.25, 0.45, 0.65, 0.85, 1.05, 1.3],
    },

    // Hinge
    deadlift: {
        slug: 'deadlift',
        male: [0, 1.0, 1.35, 1.75, 2.15, 2.55, 3.0],
        female: [0, 0.65, 0.95, 1.25, 1.6, 1.95, 2.35],
    },
    'romanian-deadlift': {
        slug: 'romanian-deadlift',
        male: [0, 0.75, 1.0, 1.3, 1.6, 1.9, 2.25],
        female: [0, 0.5, 0.7, 0.95, 1.2, 1.45, 1.75],
    },
    'hip-thrust': {
        slug: 'hip-thrust',
        male: [0, 0.9, 1.25, 1.65, 2.05, 2.5, 3.0],
        female: [0, 0.75, 1.1, 1.45, 1.85, 2.25, 2.75],
    },

    // Pull
    'barbell-row': {
        slug: 'barbell-row',
        male: [0, 0.5, 0.7, 0.9, 1.15, 1.4, 1.65],
        female: [0, 0.3, 0.45, 0.65, 0.8, 1.0, 1.2],
    },
    'pull-up': {
        slug: 'pull-up',
        male: [0, 1.0, 1.15, 1.3, 1.5, 1.7, 1.95],
        female: [0, 0.85, 1.0, 1.12, 1.25, 1.45, 1.65],
    },
    'chin-up': {
        slug: 'chin-up',
        male: [0, 1.0, 1.18, 1.35, 1.55, 1.75, 2.0],
        female: [0, 0.85, 1.02, 1.15, 1.3, 1.5, 1.7],
    },
    'lat-pulldown': {
        slug: 'lat-pulldown',
        male: [0, 0.5, 0.7, 0.9, 1.15, 1.35, 1.6],
        female: [0, 0.35, 0.5, 0.65, 0.85, 1.05, 1.25],
    },
    'seated-cable-row': {
        slug: 'seated-cable-row',
        male: [0, 0.5, 0.7, 0.9, 1.15, 1.4, 1.65],
        female: [0, 0.35, 0.5, 0.65, 0.85, 1.05, 1.25],
    },
    'db-row': {
        slug: 'db-row',
        male: [0, 0.5, 0.7, 0.95, 1.2, 1.45, 1.7],
        female: [0, 0.3, 0.5, 0.65, 0.85, 1.05, 1.25],
    },
};

/** Fallback ratios if a user tracks a custom external-load exercise without preset standards */
export const FALLBACK_STANDARD: ExerciseStandard = {
    slug: 'default',
    male: [0, 0.5, 0.75, 1.0, 1.25, 1.5, 1.85],
    female: [0, 0.3, 0.5, 0.7, 0.9, 1.1, 1.35],
};

/** Fallback ratios for bodyweight_plus exercises where 1 strict BW rep starts at 1.0x BW */
export const FALLBACK_BODYWEIGHT_STANDARD: ExerciseStandard = {
    slug: 'default-bodyweight',
    male: [0, 1.0, 1.15, 1.3, 1.45, 1.65, 1.85],
    female: [0, 0.85, 1.0, 1.15, 1.3, 1.45, 1.65],
};