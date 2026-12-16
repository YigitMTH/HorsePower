import {
    BODY_REGION_LABELS,
    BODY_REGION_ORDER,
    DURATION_STANDARDS,
    SUPPLEMENTAL_EXERCISE_STANDARDS,
    TARGET_MUSCLE_TO_REGION,
} from '../data/exerciseAnatomy';
import {
    ALL_RANK_SLOTS,
    EXERCISE_STANDARDS,
    FALLBACK_BODYWEIGHT_STANDARD,
    FALLBACK_STANDARD,
    MAX_EPLEY_RANK_REPS,
    MAX_SLOT_SCORE,
    RANK_TIERS,
} from '../data/rankStandards';
import {
    BodyRegion,
    BodyRegionRankSummary,
    Exercise,
    ExerciseStandard,
    Gender,
    LoadType,
    OverallRankResult,
    RankCalculationOptions,
    RankResult,
    RankTier,
    SlotRankSummary,
    WorkoutSet,
} from '../types';

/**
 * Biomechanical fraction of bodyweight actually lifted for partial-BW exercises.
 * Exercises omitted here default to 1.0 (e.g. pull-up, chin-up, dip).
 */
export const BODYWEIGHT_LOAD_FACTORS: Record<string, number> = {
    'push-up': 0.65,
    'hanging-leg-raise': 0.35,
};

/** Realistic BW-ratio standards calibrated to BODYWEIGHT_LOAD_FACTORS */
const BODYWEIGHT_EXERCISE_STANDARDS: Record<string, ExerciseStandard> = {
    'push-up': {
        slug: 'push-up',
        male: [0, 0.65, 0.9, 1.15, 1.4, 1.65, 1.95],
        female: [0, 0.45, 0.65, 0.85, 1.05, 1.25, 1.5],
    },
    'hanging-leg-raise': {
        slug: 'hanging-leg-raise',
        male: [0, 0.3, 0.45, 0.6, 0.78, 0.95, 1.15],
        female: [0, 0.25, 0.38, 0.5, 0.65, 0.8, 0.95],
    },
};

function roundTo(value: number, decimals = 1): number {
    const factor = Math.pow(10, decimals);
    return Math.round(value * factor) / factor;
}

function isOnOrAfter(isoDate: string, sinceDate: string): boolean {
    const targetMs = Date.parse(isoDate);
    const sinceMs = Date.parse(sinceDate);
    if (!Number.isNaN(targetMs) && !Number.isNaN(sinceMs)) {
        return targetMs >= sinceMs;
    }
    return isoDate >= sinceDate;
}

function hasExplicitBodyMapStandard(slug: string): boolean {
    return (
        slug in EXERCISE_STANDARDS ||
        slug in SUPPLEMENTAL_EXERCISE_STANDARDS ||
        slug in BODYWEIGHT_EXERCISE_STANDARDS ||
        slug in DURATION_STANDARDS
    );
}

/**
 * Converts logged input weight into effective total load based on equipment type.
 * - barbell / machine: logged total weight
 * - dumbbell_single: per-hand weight * 2
 * - bodyweight_plus: bodyweight * exercise factor + added/assisted weight
 */
export function calculateEffectiveLoadKg(
    loggedWeightKg: number,
    loadType: LoadType,
    bodyweightKg: number,
    exerciseSlug?: string,
): number {
    switch (loadType) {
        case 'dumbbell_single':
            return Math.max(0, roundTo(loggedWeightKg * 2, 1));
        case 'bodyweight_plus': {
            const bwFactor = exerciseSlug
                ? BODYWEIGHT_LOAD_FACTORS[exerciseSlug] ?? 1
                : 1;
            return Math.max(
                0,
                roundTo(Math.max(0, bodyweightKg) * bwFactor + loggedWeightKg, 1),
            );
        }
        case 'barbell':
        case 'machine':
        default:
            return Math.max(0, roundTo(loggedWeightKg, 1));
    }
}

/**
 * Estimates 1-Rep Max using the Epley formula: 1RM = load * (1 + reps / 30).
 * - For 1 rep, returns the lifted load directly.
 * - Caps reps at MAX_EPLEY_RANK_REPS (12) to prevent high-rep inflation.
 */
export function calculateEpley1RM(
    effectiveLoadKg: number,
    reps: number,
    maxReps = MAX_EPLEY_RANK_REPS,
): number {
    if (effectiveLoadKg <= 0 || reps <= 0) {
        return 0;
    }
    if (reps === 1) {
        return roundTo(effectiveLoadKg, 1);
    }
    const cappedReps = Math.min(reps, maxReps);
    return roundTo(effectiveLoadKg * (1 + cappedReps / 30), 1);
}

export function calculateSet1RM(
    loggedWeightKg: number,
    reps: number,
    loadType: LoadType,
    bodyweightKg: number,
    exerciseSlug?: string,
): number {
    const effectiveLoad = calculateEffectiveLoadKg(
        loggedWeightKg,
        loadType,
        bodyweightKg,
        exerciseSlug,
    );
    return calculateEpley1RM(effectiveLoad, reps);
}

export function getExerciseStandard(
    exerciseSlug: string,
    loadType?: LoadType,
): ExerciseStandard {
    if (EXERCISE_STANDARDS[exerciseSlug]) {
        return EXERCISE_STANDARDS[exerciseSlug];
    }
    if (SUPPLEMENTAL_EXERCISE_STANDARDS[exerciseSlug]) {
        return SUPPLEMENTAL_EXERCISE_STANDARDS[exerciseSlug];
    }
    if (BODYWEIGHT_EXERCISE_STANDARDS[exerciseSlug]) {
        return BODYWEIGHT_EXERCISE_STANDARDS[exerciseSlug];
    }
    if (loadType === 'bodyweight_plus') {
        return FALLBACK_BODYWEIGHT_STANDARD;
    }
    return FALLBACK_STANDARD;
}

interface CalculateRankFrom1RMParams {
    exerciseSlug: string;
    estimated1RmKg: number;
    /** Bodyweight used to evaluate the lift ratio (historical snapshot) */
    bodyweightKg: number;
    /** Optional current user bodyweight for realistic kgToNextTier targeting */
    targetBodyweightKg?: number;
    gender: Gender;
    loadType?: LoadType;
}

export function calculateRankFrom1RM({
                                         exerciseSlug,
                                         estimated1RmKg,
                                         bodyweightKg,
                                         targetBodyweightKg,
                                         gender,
                                         loadType,
                                     }: CalculateRankFrom1RMParams): RankResult {
    const safe1Rm = Math.max(0, roundTo(estimated1RmKg, 1));

    if (bodyweightKg <= 0) {
        return {
            tier: RANK_TIERS[0],
            nextTier: RANK_TIERS[1],
            estimated1RmKg: safe1Rm,
            bodyweightRatio: 0,
            continuousScore: 1,
            progressToNext: 0,
            kgToNextTier: 0,
        };
    }

    const standard = getExerciseStandard(exerciseSlug, loadType);
    const thresholds = standard[gender];
    const ratio = safe1Rm / bodyweightKg;

    let tierIndex = 0;
    for (let i = 0; i < thresholds.length; i++) {
        if (ratio >= thresholds[i]) {
            tierIndex = i;
        } else {
            break;
        }
    }

    const tier = RANK_TIERS[tierIndex];
    const isMaxTier = tierIndex === RANK_TIERS.length - 1;
    const nextTier = isMaxTier ? null : RANK_TIERS[tierIndex + 1];

    let progressToNext = 1;
    let kgToNextTier = 0;
    let continuousScore = tier.level;

    if (isMaxTier) {
        const prevMinRatio = thresholds[tierIndex - 1];
        const maxMinRatio = thresholds[tierIndex];
        const prevSpan = maxMinRatio - prevMinRatio;
        const headroom =
            prevSpan > 0 ? Math.max(0, (ratio - maxMinRatio) / prevSpan) : 0;

        continuousScore = Math.min(
            MAX_SLOT_SCORE,
            roundTo(tier.level + headroom, 3),
        );
    } else {
        const currentMinRatio = thresholds[tierIndex];
        const nextMinRatio = thresholds[tierIndex + 1];
        const span = nextMinRatio - currentMinRatio;

        const rawProgress = span > 0 ? (ratio - currentMinRatio) / span : 0;
        const clampedProgress = Math.min(0.999, Math.max(0, rawProgress));
        progressToNext = roundTo(clampedProgress, 3);
        continuousScore = Math.min(
            MAX_SLOT_SCORE,
            roundTo(tier.level + clampedProgress, 3),
        );

        const effectiveTargetBw =
            targetBodyweightKg && targetBodyweightKg > 0
                ? targetBodyweightKg
                : bodyweightKg;
        const nextTarget1RmKg = nextMinRatio * effectiveTargetBw;
        kgToNextTier = Math.max(0, roundTo(nextTarget1RmKg - safe1Rm, 1));
    }

    return {
        tier,
        nextTier,
        estimated1RmKg: safe1Rm,
        bodyweightRatio: roundTo(ratio, 2),
        continuousScore,
        progressToNext,
        kgToNextTier,
    };
}

interface CalculateRankFromSetParams {
    exerciseSlug: string;
    weightKg: number;
    reps: number;
    loadType: LoadType;
    bodyweightKg: number;
    targetBodyweightKg?: number;
    gender: Gender;
}

export function calculateRankFromSet({
                                         exerciseSlug,
                                         weightKg,
                                         reps,
                                         loadType,
                                         bodyweightKg,
                                         targetBodyweightKg,
                                         gender,
                                     }: CalculateRankFromSetParams): RankResult {
    const estimated1RmKg = calculateSet1RM(
        weightKg,
        reps,
        loadType,
        bodyweightKg,
        exerciseSlug,
    );
    return calculateRankFrom1RM({
        exerciseSlug,
        estimated1RmKg,
        bodyweightKg,
        targetBodyweightKg,
        gender,
        loadType,
    });
}

/**
 * Finds the best rank achieved for a single exercise across its logged sets.
 * Duration-based exercises bypass Epley 1RM math and use DURATION_STANDARDS where defined.
 */
export function calculateBestRankForExercise(
    exercise: Exercise,
    sets: WorkoutSet[],
    gender: Gender,
    currentBodyweightKg: number,
    options?: RankCalculationOptions,
): RankResult {
    if (exercise.trackingMode === 'duration') {
        const durStandard = DURATION_STANDARDS[exercise.slug];
        if (!durStandard) {
            return calculateRankFrom1RM({
                exerciseSlug: exercise.slug,
                estimated1RmKg: 0,
                bodyweightKg: currentBodyweightKg,
                targetBodyweightKg: currentBodyweightKg,
                gender,
                loadType: exercise.loadType,
            });
        }

        let bestEffectiveSeconds = 0;
        for (const set of sets) {
            if (
                set.exerciseId !== exercise.id ||
                !set.durationSeconds ||
                set.durationSeconds <= 0
            ) {
                continue;
            }
            if (
                options?.sinceDate &&
                !isOnOrAfter(set.performedAt, options.sinceDate)
            ) {
                continue;
            }
            const bwSnapshot =
                set.bodyweightKg > 0 ? set.bodyweightKg : currentBodyweightKg;
            const addedMultiplier =
                set.weightKg > 0 && bwSnapshot > 0
                    ? 1 + set.weightKg / bwSnapshot
                    : 1;
            const effectiveSecs = Math.round(
                set.durationSeconds * addedMultiplier,
            );
            if (effectiveSecs > bestEffectiveSeconds) {
                bestEffectiveSeconds = effectiveSecs;
            }
        }

        const thresholds = durStandard[gender];
        let tierIndex = 0;
        for (let i = 0; i < thresholds.length; i++) {
            if (bestEffectiveSeconds >= thresholds[i]) {
                tierIndex = i;
            } else {
                break;
            }
        }

        const tier = RANK_TIERS[tierIndex];
        const isMaxTier = tierIndex === RANK_TIERS.length - 1;
        const nextTier = isMaxTier ? null : RANK_TIERS[tierIndex + 1];

        let progressToNext = 1;
        let secondsToNextTier = 0;
        let continuousScore = tier.level;

        if (isMaxTier) {
            const prevSpan = thresholds[tierIndex] - thresholds[tierIndex - 1];
            const headroom =
                prevSpan > 0
                    ? Math.max(
                        0,
                        (bestEffectiveSeconds - thresholds[tierIndex]) /
                        prevSpan,
                    )
                    : 0;
            continuousScore = Math.min(
                MAX_SLOT_SCORE,
                roundTo(tier.level + headroom, 3),
            );
        } else {
            const currentMin = thresholds[tierIndex];
            const nextMin = thresholds[tierIndex + 1];
            const span = nextMin - currentMin;
            const clamped = Math.min(
                0.999,
                Math.max(
                    0,
                    span > 0 ? (bestEffectiveSeconds - currentMin) / span : 0,
                ),
            );
            progressToNext = roundTo(clamped, 3);
            continuousScore = Math.min(
                MAX_SLOT_SCORE,
                roundTo(tier.level + clamped, 3),
            );
            secondsToNextTier = Math.max(
                0,
                Math.ceil(nextMin - bestEffectiveSeconds),
            );
        }

        return {
            tier,
            nextTier,
            estimated1RmKg: 0,
            bodyweightRatio: 0,
            continuousScore,
            progressToNext,
            kgToNextTier: 0,
            effectiveDurationSeconds: bestEffectiveSeconds,
            secondsToNextTier,
        };
    }

    let bestRank: RankResult | null = null;

    for (const set of sets) {
        if (set.exerciseId !== exercise.id || set.reps <= 0) {
            continue;
        }
        if (
            options?.sinceDate &&
            !isOnOrAfter(set.performedAt, options.sinceDate)
        ) {
            continue;
        }

        const bwSnapshot =
            set.bodyweightKg > 0 ? set.bodyweightKg : currentBodyweightKg;
        const estimated1RmKg = calculateSet1RM(
            set.weightKg,
            set.reps,
            exercise.loadType,
            bwSnapshot,
            exercise.slug,
        );

        const candidate = calculateRankFrom1RM({
            exerciseSlug: exercise.slug,
            estimated1RmKg,
            bodyweightKg: bwSnapshot,
            targetBodyweightKg: currentBodyweightKg,
            gender,
            loadType: exercise.loadType,
        });

        if (
            !bestRank ||
            candidate.continuousScore > bestRank.continuousScore ||
            (candidate.continuousScore === bestRank.continuousScore &&
                candidate.estimated1RmKg > bestRank.estimated1RmKg)
        ) {
            bestRank = candidate;
        }
    }

    return (
        bestRank ??
        calculateRankFrom1RM({
            exerciseSlug: exercise.slug,
            estimated1RmKg: 0,
            bodyweightKg: currentBodyweightKg,
            targetBodyweightKg: currentBodyweightKg,
            gender,
            loadType: exercise.loadType,
        })
    );
}

function getMaxAllowedLevel(filledSlotsCount: number): number {
    if (filledSlotsCount >= 5) return 7; // Up to Sleipnir
    if (filledSlotsCount >= 3) return 5; // Up to Clydesdale
    if (filledSlotsCount >= 1) return 3; // Up to Mustang
    return 1; // Foal
}

function getRequiredSlotsForLevel(level: number): number {
    if (level >= 6) return 5;
    if (level >= 4) return 3;
    if (level >= 2) return 1;
    return 0;
}

function getTierByLevel(level: number): RankTier {
    const clampedIndex = Math.min(
        RANK_TIERS.length - 1,
        Math.max(0, level - 1),
    );
    return RANK_TIERS[clampedIndex];
}

interface CalculateOverallRankParams {
    exercises: Exercise[];
    sets: WorkoutSet[];
    gender: Gender;
    fallbackBodyweightKg: number;
    options?: RankCalculationOptions;
    /** Optional precomputed per-slug ranks to avoid a second pass over allSets */
    precomputedRanks?: Record<string, RankResult>;
}

/**
 * Computes overall HorsePower rank across the 5 core movement patterns (rank_slot).
 * - Isolation / unranked / duration exercises are strictly excluded.
 * - Multiple variations in the same slot compete by clamped continuousScore.
 * - Applies a graduated balance cap based on distinct filled patterns.
 */
export function calculateOverallRank({
                                         exercises,
                                         sets,
                                         gender,
                                         fallbackBodyweightKg,
                                         options,
                                         precomputedRanks,
                                     }: CalculateOverallRankParams): OverallRankResult {
    const usePrecomputed = Boolean(precomputedRanks && !options?.sinceDate);

    let setsByExercise: Map<number, WorkoutSet[]> | null = null;
    if (!usePrecomputed) {
        setsByExercise = new Map<number, WorkoutSet[]>();
        for (const set of sets) {
            if (set.reps <= 0) {
                continue;
            }
            if (
                options?.sinceDate &&
                !isOnOrAfter(set.performedAt, options.sinceDate)
            ) {
                continue;
            }
            const bucket = setsByExercise.get(set.exerciseId);
            if (bucket) {
                bucket.push(set);
            } else {
                setsByExercise.set(set.exerciseId, [set]);
            }
        }
    }

    const bestBySlot = new Map<string, SlotRankSummary>();

    for (const exercise of exercises) {
        if (!exercise.rankSlot || exercise.trackingMode === 'duration') {
            continue;
        }

        let rank: RankResult | undefined;
        if (usePrecomputed && precomputedRanks) {
            rank = precomputedRanks[exercise.slug];
        } else {
            const exerciseSets = setsByExercise?.get(exercise.id);
            if (!exerciseSets || exerciseSets.length === 0) {
                continue;
            }
            rank = calculateBestRankForExercise(
                exercise,
                exerciseSets,
                gender,
                fallbackBodyweightKg,
                options,
            );
        }

        if (!rank || rank.estimated1RmKg <= 0) {
            continue;
        }

        const currentLeader = bestBySlot.get(exercise.rankSlot);
        if (
            !currentLeader ||
            rank.continuousScore > currentLeader.rank.continuousScore ||
            (rank.continuousScore === currentLeader.rank.continuousScore &&
                rank.bodyweightRatio > currentLeader.rank.bodyweightRatio)
        ) {
            bestBySlot.set(exercise.rankSlot, {
                slot: exercise.rankSlot,
                exerciseId: exercise.id,
                exerciseSlug: exercise.slug,
                exerciseName: exercise.name,
                rank,
            });
        }
    }

    const slotBreakdown = ALL_RANK_SLOTS.map((slot) =>
        bestBySlot.get(slot),
    ).filter((entry): entry is SlotRankSummary => entry !== undefined);

    const totalSlotsCount = ALL_RANK_SLOTS.length;
    const filledSlotsCount = slotBreakdown.length;
    const maxAllowedLevel = getMaxAllowedLevel(filledSlotsCount);

    if (filledSlotsCount === 0) {
        return {
            effectiveRank: RANK_TIERS[0],
            uncappedRank: RANK_TIERS[0],
            isCapped: false,
            nextCapTier: null,
            nextTier: RANK_TIERS[1],
            progressToNext: 0,
            filledSlotsCount: 0,
            totalSlotsCount,
            maxAllowedLevel,
            slotsNeededToUnlock: 0,
            slotBreakdown: [],
        };
    }

    const avgScore =
        slotBreakdown.reduce(
            (sum, entry) =>
                sum + Math.min(MAX_SLOT_SCORE, entry.rank.continuousScore),
            0,
        ) / filledSlotsCount;

    const uncappedLevel = Math.min(
        RANK_TIERS.length,
        Math.max(1, Math.floor(avgScore)),
    );
    const effectiveLevel = Math.min(uncappedLevel, maxAllowedLevel);

    const uncappedRank = getTierByLevel(uncappedLevel);
    const effectiveRank = getTierByLevel(effectiveLevel);
    const isCapped = uncappedLevel > effectiveLevel;

    const nextTier =
        effectiveLevel < RANK_TIERS.length
            ? getTierByLevel(effectiveLevel + 1)
            : null;

    let progressToNext = 1;
    if (!isCapped && nextTier) {
        const rawProgress = avgScore - effectiveLevel;
        progressToNext = roundTo(Math.min(0.999, Math.max(0, rawProgress)), 3);
    }

    let nextCapTier: RankTier | null = null;
    let slotsNeededToUnlock = 0;

    if (isCapped) {
        const requiredSlotsForNextCap = getRequiredSlotsForLevel(
            effectiveLevel + 1,
        );
        const nextCapMaxLevel = getMaxAllowedLevel(requiredSlotsForNextCap);
        nextCapTier = getTierByLevel(Math.min(uncappedLevel, nextCapMaxLevel));
        slotsNeededToUnlock = Math.max(
            0,
            requiredSlotsForNextCap - filledSlotsCount,
        );
    }

    return {
        effectiveRank,
        uncappedRank,
        isCapped,
        nextCapTier,
        nextTier,
        progressToNext,
        filledSlotsCount,
        totalSlotsCount,
        maxAllowedLevel,
        slotsNeededToUnlock,
        slotBreakdown,
    };
}

/**
 * Computes head-to-toe Body Region ranks (Shoulders -> Chest -> Back -> Arms -> Core -> Legs)
 * for the Body-to-Rank silhouette using precomputed per-exercise ranks.
 * - Only exercises with explicit standards qualify (prevents fallback inflation).
 * - Full-body ranked holds/lifts (e.g. Dead Hang) project onto their targetMuscles regions.
 */
export function calculateBodyRegionRanks(
    exercises: Exercise[],
    exerciseRanks: Record<string, RankResult>,
): BodyRegionRankSummary[] {
    const bestByRegion = new Map<
        BodyRegion,
        { exercise: Exercise; rank: RankResult }
    >();

    for (const exercise of exercises) {
        if (!hasExplicitBodyMapStandard(exercise.slug)) {
            continue;
        }

        const rank = exerciseRanks[exercise.slug];
        const hasStrengthScore = Boolean(rank && rank.estimated1RmKg > 0);
        const hasDurationScore = Boolean(
            rank && (rank.effectiveDurationSeconds ?? 0) > 0,
        );
        if (!rank || (!hasStrengthScore && !hasDurationScore)) {
            continue;
        }

        const targetRegions: BodyRegion[] = [];
        if (exercise.muscleGroup === 'full_body') {
            const seen = new Set<BodyRegion>();
            for (const muscle of exercise.targetMuscles) {
                const mapped = TARGET_MUSCLE_TO_REGION[muscle];
                if (mapped && !seen.has(mapped)) {
                    seen.add(mapped);
                    targetRegions.push(mapped);
                }
            }
        } else {
            targetRegions.push(exercise.muscleGroup as BodyRegion);
        }

        for (const region of targetRegions) {
            const current = bestByRegion.get(region);
            if (
                !current ||
                rank.continuousScore > current.rank.continuousScore ||
                (rank.continuousScore === current.rank.continuousScore &&
                    rank.bodyweightRatio > current.rank.bodyweightRatio)
            ) {
                bestByRegion.set(region, { exercise, rank });
            }
        }
    }

    return BODY_REGION_ORDER.map((region) => {
        const entry = bestByRegion.get(region);
        if (!entry) {
            return {
                region,
                label: BODY_REGION_LABELS[region],
                isLogged: false,
                exerciseId: null,
                exerciseSlug: null,
                exerciseName: null,
                rank: null,
            };
        }

        return {
            region,
            label: BODY_REGION_LABELS[region],
            isLogged: true,
            exerciseId: entry.exercise.id,
            exerciseSlug: entry.exercise.slug,
            exerciseName: entry.exercise.name,
            rank: entry.rank,
        };
    });
}