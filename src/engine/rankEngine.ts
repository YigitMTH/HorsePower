import {
    ALL_RANK_SLOTS,
    EXERCISE_STANDARDS,
    FALLBACK_STANDARD,
    MAX_EPLEY_RANK_REPS,
    MAX_SLOT_SCORE,
    RANK_TIERS,
} from '../data/rankStandards';
import {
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

/**
 * Converts logged input weight into effective total load based on equipment type.
 * - barbell / machine: logged total weight
 * - dumbbell_single: per-hand weight * 2
 * - bodyweight_plus: user bodyweight + added weight (0 or negative for assisted)
 */
export function calculateEffectiveLoadKg(
    loggedWeightKg: number,
    loadType: LoadType,
    bodyweightKg: number,
): number {
    switch (loadType) {
        case 'dumbbell_single':
            return Math.max(0, roundTo(loggedWeightKg * 2, 1));
        case 'bodyweight_plus':
            return Math.max(0, roundTo(Math.max(0, bodyweightKg) + loggedWeightKg, 1));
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
): number {
    const effectiveLoad = calculateEffectiveLoadKg(
        loggedWeightKg,
        loadType,
        bodyweightKg,
    );
    return calculateEpley1RM(effectiveLoad, reps);
}

export function getExerciseStandard(exerciseSlug: string): ExerciseStandard {
    return EXERCISE_STANDARDS[exerciseSlug] ?? FALLBACK_STANDARD;
}

interface CalculateRankFrom1RMParams {
    exerciseSlug: string;
    estimated1RmKg: number;
    bodyweightKg: number;
    gender: Gender;
}

export function calculateRankFrom1RM({
                                         exerciseSlug,
                                         estimated1RmKg,
                                         bodyweightKg,
                                         gender,
                                     }: CalculateRankFrom1RMParams): RankResult {
    const safe1Rm = Math.max(0, roundTo(estimated1RmKg, 1));

    // Guard against invalid/unset bodyweight so we never produce NaN or Infinity
    if (bodyweightKg <= 0 || safe1Rm <= 0) {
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

    const standard = getExerciseStandard(exerciseSlug);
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
    let continuousScore = MAX_SLOT_SCORE;

    if (!isMaxTier) {
        const currentMinRatio = thresholds[tierIndex];
        const nextMinRatio = thresholds[tierIndex + 1];
        const span = nextMinRatio - currentMinRatio;

        const rawProgress = span > 0 ? (ratio - currentMinRatio) / span : 0;
        // Cap below 1.0 until the next tier threshold is actually crossed
        const clampedProgress = Math.min(0.999, Math.max(0, rawProgress));
        progressToNext = roundTo(clampedProgress, 3);
        continuousScore = Math.min(
            MAX_SLOT_SCORE,
            roundTo(tier.level + clampedProgress, 3),
        );

        const nextTarget1RmKg = nextMinRatio * bodyweightKg;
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
    gender: Gender;
}

export function calculateRankFromSet({
                                         exerciseSlug,
                                         weightKg,
                                         reps,
                                         loadType,
                                         bodyweightKg,
                                         gender,
                                     }: CalculateRankFromSetParams): RankResult {
    const estimated1RmKg = calculateSet1RM(weightKg, reps, loadType, bodyweightKg);
    return calculateRankFrom1RM({
        exerciseSlug,
        estimated1RmKg,
        bodyweightKg,
        gender,
    });
}

/**
 * Finds the best rank achieved for a single exercise across its logged sets,
 * evaluating each set against the bodyweight snapshot recorded at the time.
 */
export function calculateBestRankForExercise(
    exercise: Exercise,
    sets: WorkoutSet[],
    gender: Gender,
    fallbackBodyweightKg: number,
    options?: RankCalculationOptions,
): RankResult {
    let bestRank: RankResult | null = null;

    for (const set of sets) {
        if (set.exerciseId !== exercise.id) {
            continue;
        }
        if (options?.sinceDate && !isOnOrAfter(set.performedAt, options.sinceDate)) {
            continue;
        }

        const bwSnapshot =
            set.bodyweightKg > 0 ? set.bodyweightKg : fallbackBodyweightKg;
        const set1Rm = calculateSet1RM(
            set.weightKg,
            set.reps,
            exercise.loadType,
            bwSnapshot,
        );

        const rank = calculateRankFrom1RM({
            exerciseSlug: exercise.slug,
            estimated1RmKg: set1Rm,
            bodyweightKg: bwSnapshot,
            gender,
        });

        if (
            !bestRank ||
            rank.continuousScore > bestRank.continuousScore ||
            (rank.continuousScore === bestRank.continuousScore &&
                rank.estimated1RmKg > bestRank.estimated1RmKg)
        ) {
            bestRank = rank;
        }
    }

    if (bestRank) {
        return bestRank;
    }

    return calculateRankFrom1RM({
        exerciseSlug: exercise.slug,
        estimated1RmKg: 0,
        bodyweightKg: fallbackBodyweightKg,
        gender,
    });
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
}

/**
 * Computes overall HorsePower rank across the 5 core movement patterns (rank_slot).
 * - Isolation / unranked exercises (rankSlot === null) are excluded.
 * - Multiple variations in the same slot compete by clamped continuousScore.
 * - Applies a graduated balance cap based on distinct filled patterns.
 */
export function calculateOverallRank({
                                         exercises,
                                         sets,
                                         gender,
                                         fallbackBodyweightKg,
                                         options,
                                     }: CalculateOverallRankParams): OverallRankResult {
    const setsByExercise = new Map<number, WorkoutSet[]>();
    for (const set of sets) {
        if (options?.sinceDate && !isOnOrAfter(set.performedAt, options.sinceDate)) {
            continue;
        }
        const bucket = setsByExercise.get(set.exerciseId);
        if (bucket) {
            bucket.push(set);
        } else {
            setsByExercise.set(set.exerciseId, [set]);
        }
    }

    const bestBySlot = new Map<string, SlotRankSummary>();

    for (const exercise of exercises) {
        if (!exercise.rankSlot) {
            continue;
        }
        const exerciseSets = setsByExercise.get(exercise.id);
        if (!exerciseSets || exerciseSets.length === 0) {
            continue;
        }

        const rank = calculateBestRankForExercise(
            exercise,
            exerciseSets,
            gender,
            fallbackBodyweightKg,
            options,
        );

        if (rank.estimated1RmKg <= 0) {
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

    const slotBreakdown = ALL_RANK_SLOTS.map((slot) => bestBySlot.get(slot)).filter(
        (entry): entry is SlotRankSummary => entry !== undefined,
    );

    const totalSlotsCount = ALL_RANK_SLOTS.length;
    const filledSlotsCount = slotBreakdown.length;
    const maxAllowedLevel = getMaxAllowedLevel(filledSlotsCount);

    if (filledSlotsCount === 0) {
        return {
            effectiveRank: RANK_TIERS[0],
            uncappedRank: RANK_TIERS[0],
            isCapped: false,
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
            (sum, entry) => sum + Math.min(MAX_SLOT_SCORE, entry.rank.continuousScore),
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

    const slotsNeededToUnlock = isCapped
        ? Math.max(0, getRequiredSlotsForLevel(effectiveLevel + 1) - filledSlotsCount)
        : 0;

    return {
        effectiveRank,
        uncappedRank,
        isCapped,
        nextTier,
        progressToNext,
        filledSlotsCount,
        totalSlotsCount,
        maxAllowedLevel,
        slotsNeededToUnlock,
        slotBreakdown,
    };
}