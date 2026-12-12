import {
    EXERCISE_STANDARDS,
    FALLBACK_STANDARD,
    RANK_TIERS,
} from '../data/rankStandards';
import { ExerciseStandard, Gender, RankResult, RankTier } from '../types';

function roundTo(value: number, decimals = 1): number {
    const factor = Math.pow(10, decimals);
    return Math.round(value * factor) / factor;
}

/**
 * Estimates 1-Rep Max using the Epley formula: 1RM = weight * (1 + reps / 30).
 * For a single rep, returns the lifted weight directly.
 */
export function calculateEpley1RM(weightKg: number, reps: number): number {
    if (weightKg <= 0 || reps <= 0) {
        return 0;
    }
    if (reps === 1) {
        return roundTo(weightKg, 1);
    }
    return roundTo(weightKg * (1 + reps / 30), 1);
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
    if (bodyweightKg <= 0) {
        return {
            tier: RANK_TIERS[0],
            nextTier: RANK_TIERS[1],
            estimated1RmKg: safe1Rm,
            bodyweightRatio: 0,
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

    if (!isMaxTier) {
        const currentMinRatio = thresholds[tierIndex];
        const nextMinRatio = thresholds[tierIndex + 1];
        const span = nextMinRatio - currentMinRatio;

        const rawProgress = span > 0 ? (ratio - currentMinRatio) / span : 0;
        progressToNext = Math.min(1, Math.max(0, roundTo(rawProgress, 3)));

        const nextTarget1RmKg = nextMinRatio * bodyweightKg;
        kgToNextTier = Math.max(0, roundTo(nextTarget1RmKg - safe1Rm, 1));
    }

    return {
        tier,
        nextTier,
        estimated1RmKg: safe1Rm,
        bodyweightRatio: roundTo(ratio, 2),
        progressToNext,
        kgToNextTier,
    };
}

interface CalculateRankFromSetParams {
    exerciseSlug: string;
    weightKg: number;
    reps: number;
    bodyweightKg: number;
    gender: Gender;
}

export function calculateRankFromSet({
                                         exerciseSlug,
                                         weightKg,
                                         reps,
                                         bodyweightKg,
                                         gender,
                                     }: CalculateRankFromSetParams): RankResult {
    const estimated1RmKg = calculateEpley1RM(weightKg, reps);
    return calculateRankFrom1RM({
        exerciseSlug,
        estimated1RmKg,
        bodyweightKg,
        gender,
    });
}

/**
 * Computes an overall HorsePower rank tier across all exercises that have logged lifts.
 */
export function calculateOverallTier(exerciseRanks: RankResult[]): RankTier {
    const activeRanks = exerciseRanks.filter((r) => r.estimated1RmKg > 0);
    if (activeRanks.length === 0) {
        return RANK_TIERS[0];
    }

    const avgLevel =
        activeRanks.reduce((sum, r) => sum + r.tier.level, 0) / activeRanks.length;
    const clampedIndex = Math.min(
        RANK_TIERS.length - 1,
        Math.max(0, Math.round(avgLevel) - 1),
    );

    return RANK_TIERS[clampedIndex];
}