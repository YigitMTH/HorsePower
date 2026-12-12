export type Gender = 'male' | 'female';
export type WeightUnit = 'kg' | 'lb';

export type RankTierId =
    | 'foal'
    | 'colt'
    | 'mustang'
    | 'destrier'
    | 'clydesdale'
    | 'bucephalus'
    | 'sleipnir';

export type MuscleGroup =
    | 'chest'
    | 'back'
    | 'legs'
    | 'shoulders'
    | 'arms'
    | 'core'
    | 'full_body';

export interface RankTier {
    id: RankTierId;
    level: number; // 1 to 7
    name: string;
    color: string;
}

/** 7 bodyweight-multiplier thresholds matching Foal -> Sleipnir */
export type RankThresholds = [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
];

export interface ExerciseStandard {
    slug: string;
    male: RankThresholds;
    female: RankThresholds;
}

export interface UserProfile {
    id: number;
    bodyweightKg: number;
    gender: Gender;
    unit: WeightUnit;
    updatedAt: string;
}

export interface Exercise {
    id: number;
    slug: string;
    name: string;
    muscleGroup: MuscleGroup;
    isCustom: boolean;
}

export interface WorkoutSet {
    id: number;
    exerciseId: number;
    weightKg: number;
    reps: number;
    estimated1RmKg: number;
    performedAt: string;
    notes?: string | null;
}

export interface RankResult {
    tier: RankTier;
    nextTier: RankTier | null;
    estimated1RmKg: number;
    bodyweightRatio: number;
    /** 0 to 1 progress toward the next tier (1 if max tier reached) */
    progressToNext: number;
    /** Remaining 1RM kg needed for next tier (0 if max tier reached) */
    kgToNextTier: number;
}