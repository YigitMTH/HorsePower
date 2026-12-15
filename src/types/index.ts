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

/** Top-to-bottom anatomical regions rendered on the Body-to-Rank map */
export type BodyRegion =
    | 'shoulders'
    | 'chest'
    | 'back'
    | 'arms'
    | 'core'
    | 'legs';

/** Detailed front/back muscles for future MuscleWiki-style detailed toggle & heatmaps */
export type TargetMuscle =
    | 'chest'
    | 'front_delts'
    | 'side_delts'
    | 'rear_delts'
    | 'traps'
    | 'lats'
    | 'upper_back'
    | 'lower_back'
    | 'biceps'
    | 'triceps'
    | 'forearms'
    | 'abs'
    | 'quads'
    | 'hamstrings'
    | 'glutes'
    | 'calves';

export type LoadType =
    | 'barbell'
    | 'dumbbell_single'
    | 'bodyweight_plus'
    | 'machine';

export type TrackingMode = 'weight_reps' | 'duration';

export type ExerciseTag =
    | 'push'
    | 'pull'
    | 'compound'
    | 'isolation'
    | 'barbell'
    | 'dumbbell'
    | 'bodyweight'
    | 'machine'
    | 'cable'
    | 'cardio'
    | 'recovery';

export type RankSlot =
    | 'horizontal_push'
    | 'vertical_push'
    | 'squat'
    | 'hinge'
    | 'pull';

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
    loadType: LoadType;
    trackingMode: TrackingMode;
    /** Null for isolation / cardio / recovery / unranked exercises (PR & volume only) */
    rankSlot: RankSlot | null;
    tags: ExerciseTag[];
    /** Primary anatomical muscles targeted (powers Body Map & future detailed view) */
    targetMuscles: TargetMuscle[];
    isCustom: boolean;
    isArchived: boolean;
}

export interface WorkoutSet {
    id: number;
    exerciseId: number;
    /** Logged weight (barbell/machine total, single dumbbell, or added/assisted weight for bodyweight_plus) */
    weightKg: number;
    reps: number;
    /** Set duration in seconds for isometric holds & cardio (null for rep-based sets) */
    durationSeconds: number | null;
    /** Snapshot of user's bodyweight when this set was logged */
    bodyweightKg: number;
    estimated1RmKg: number;
    performedAt: string;
    notes?: string | null;
}

export interface BodyMetric {
    id: number;
    /** YYYY-MM-DD local calendar key (unique per day) */
    dateKey: string;
    weightKg: number;
    recordedAt: string;
    notes?: string | null;
}

export interface WorkoutTemplate {
    id: number;
    name: string;
    /** 0 = Mon .. 6 = Sun, or null for unscheduled template */
    dayOfWeek: number | null;
    isRestDay: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface TemplateExercise {
    id: number;
    templateId: number;
    exerciseId: number;
    sortOrder: number;
    targetSets: number;
    /** Supports ranges like "8-12" or durations like "60s" */
    targetReps: string;
    restSeconds: number | null;
}

export interface WorkoutTemplateWithExercises extends WorkoutTemplate {
    exercises: TemplateExercise[];
}

export type CalendarOverrideType = 'template' | 'rest' | 'cancelled';

export interface CalendarOverride {
    /** YYYY-MM-DD local calendar key */
    dateKey: string;
    overrideType: CalendarOverrideType;
    templateId: number | null;
    updatedAt: string;
}

export interface RankResult {
    tier: RankTier;
    nextTier: RankTier | null;
    estimated1RmKg: number;
    bodyweightRatio: number;
    /** Continuous tier score clamped to [1.0, 7.25] for fair slot comparison & averaging */
    continuousScore: number;
    /** 0 to 1 progress toward the next tier (1 if max tier reached) */
    progressToNext: number;
    /** Remaining 1RM kg needed for next tier at current bodyweight (0 if max tier reached) */
    kgToNextTier: number;
    /** Effective best duration in seconds for ranked isometric holds (Plank, Dead Hang) */
    effectiveDurationSeconds?: number;
    /** Remaining effective seconds needed for next tier (duration-ranked holds only) */
    secondsToNextTier?: number;
}

export interface SlotRankSummary {
    slot: RankSlot;
    exerciseId: number;
    exerciseSlug: string;
    exerciseName: string;
    rank: RankResult;
}

export interface BodyRegionRankSummary {
    region: BodyRegion;
    label: string;
    isLogged: boolean;
    exerciseId: number | null;
    exerciseSlug: string | null;
    exerciseName: string | null;
    rank: RankResult | null;
}

export interface OverallRankResult {
    /** Effective overall tier after applying the movement-pattern balance cap */
    effectiveRank: RankTier;
    /** Uncapped tier derived purely from the filled slots' average score */
    uncappedRank: RankTier;
    /** True if effectiveRank is currently held back by missing movement patterns */
    isCapped: boolean;
    /** Next tier ceiling unlocked once slotsNeededToUnlock patterns are added (null if uncapped) */
    nextCapTier: RankTier | null;
    /** Next tier above effectiveRank (null if Sleipnir) */
    nextTier: RankTier | null;
    /** 0 to 1 progress toward nextTier */
    progressToNext: number;
    /** Number of distinct movement patterns with at least one ranked set (0..5) */
    filledSlotsCount: number;
    /** Total core movement patterns (5) */
    totalSlotsCount: number;
    /** Highest tier level unlocked at current filledSlotsCount */
    maxAllowedLevel: number;
    /** Extra distinct patterns required to unlock nextCapTier (0 if uncapped) */
    slotsNeededToUnlock: number;
    /** Best ranked exercise representing each filled slot */
    slotBreakdown: SlotRankSummary[];
}

export interface RankCalculationOptions {
    /** Optional ISO timestamp; ignore sets logged earlier than this date */
    sinceDate?: string;
}