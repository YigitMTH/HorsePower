import { RANK_TIERS } from '../data/rankStandards';
import {
    Exercise,
    OverallRankResult,
    WeightUnit,
    WorkoutSet,
} from '../types';
import {
    formatDuration,
    formatWeight,
    KG_TO_LB,
    toDisplayWeight,
} from '../utils/units';
import { calculateEffectiveLoadKg } from './rankEngine';

export type MilestoneId =
    | 'iron_trifecta'
    | 'workhorse'
    | 'heavy_haul'
    | 'outrider'
    | 'long_stride'
    | 'full_harness';

export type MilestoneFormatKind =
    | 'weight'
    | 'tonnage'
    | 'days'
    | 'duration'
    | 'harness';

export interface MilestoneProgress {
    id: MilestoneId;
    title: string;
    subtitle: string;
    accentColor: string;
    formatKind: MilestoneFormatKind;
    /** Completed tier count (0 = working toward first threshold) */
    level: number;
    maxLevel: number;
    isMaxed: boolean;
    /** Raw canonical metric (kg, seconds, days, or pattern count 0..5) */
    currentValue: number;
    /** Raw canonical threshold for the next tier (null if maxed) */
    nextTarget: number | null;
    /** 0..1 progress within the current level */
    progress: number;
    /** 0..100 integer percentage for display */
    percent: number;
    /** Optional pre-labeled strings for Full Harness tier names */
    currentLabelOverride?: string;
    nextLabelOverride?: string;
}

const IRON_TRIFECTA_TIERS_KG = [200, 300, 450, 600, 750];
const WORKHORSE_SESSION_TIERS_KG = [2500, 5000, 10000, 15000, 25000];
const HEAVY_HAUL_LIFETIME_TIERS_KG = [
    10000, 50000, 100000, 250000, 500000, 1000000,
];
const OUTRIDER_DAY_TIERS = [5, 15, 30, 75, 150, 365];
const LONG_STRIDE_DURATION_TIERS_SEC = [
    15 * 60,
    60 * 60,
    3 * 3600,
    10 * 3600,
    25 * 3600,
    50 * 3600,
];

function toLocalDateKey(iso: string): string {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) {
        return iso.slice(0, 10);
    }
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const day = String(parsed.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function evaluateTierLadder(
    currentValue: number,
    thresholds: number[],
): {
    level: number;
    maxLevel: number;
    isMaxed: boolean;
    nextTarget: number | null;
    progress: number;
    percent: number;
} {
    const safeValue = Math.max(0, currentValue);
    const maxLevel = thresholds.length;

    let level = 0;
    for (let i = 0; i < thresholds.length; i++) {
        if (safeValue >= thresholds[i]) {
            level = i + 1;
        } else {
            break;
        }
    }

    if (level >= maxLevel) {
        return {
            level: maxLevel,
            maxLevel,
            isMaxed: true,
            nextTarget: null,
            progress: 1,
            percent: 100,
        };
    }

    const nextTarget = thresholds[level];
    const rawProgress = nextTarget > 0 ? safeValue / nextTarget : 0;
    const progress = Math.min(0.999, Math.max(0, rawProgress));
    const percent = Math.min(99, Math.floor(progress * 100));

    return {
        level,
        maxLevel,
        isMaxed: false,
        nextTarget,
        progress,
        percent,
    };
}

interface CalculateMilestonesParams {
    exercises: Exercise[];
    sets: WorkoutSet[];
    overallRank: OverallRankResult;
}

export function calculateMilestones({
                                        exercises,
                                        sets,
                                        overallRank,
                                    }: CalculateMilestonesParams): MilestoneProgress[] {
    const exerciseById = new Map<number, Exercise>();
    for (const ex of exercises) {
        exerciseById.set(ex.id, ex);
    }

    // 1. Iron Trifecta: best Horizontal Push + Squat + Hinge estimated 1RM
    let ironTrifectaKg = 0;
    for (const entry of overallRank.slotBreakdown) {
        if (
            entry.slot === 'horizontal_push' ||
            entry.slot === 'squat' ||
            entry.slot === 'hinge'
        ) {
            ironTrifectaKg += entry.rank.estimated1RmKg;
        }
    }
    ironTrifectaKg = Math.round(ironTrifectaKg * 10) / 10;

    // 2, 3, 4, 5: Single pass over all sets
    let lifetimeTonnageKg = 0;
    let totalDurationSeconds = 0;
    const sessionTonnageByDay = new Map<string, number>();
    const activeDays = new Set<string>();

    for (const set of sets) {
        const dayKey = toLocalDateKey(set.performedAt);
        activeDays.add(dayKey);

        const ex = exerciseById.get(set.exerciseId);
        const isDuration =
            ex?.trackingMode === 'duration' || set.durationSeconds !== null;

        if (isDuration) {
            totalDurationSeconds += Math.max(0, set.durationSeconds ?? 0);
            continue;
        }

        if (set.reps <= 0) {
            continue;
        }

        const effectiveLoadKg = calculateEffectiveLoadKg(
            set.weightKg,
            ex?.loadType ?? 'barbell',
            set.bodyweightKg,
        );
        const setVolumeKg = effectiveLoadKg * set.reps;

        if (setVolumeKg > 0) {
            lifetimeTonnageKg += setVolumeKg;
            sessionTonnageByDay.set(
                dayKey,
                (sessionTonnageByDay.get(dayKey) ?? 0) + setVolumeKg,
            );
        }
    }

    let peakSessionTonnageKg = 0;
    for (const dayTotal of sessionTonnageByDay.values()) {
        if (dayTotal > peakSessionTonnageKg) {
            peakSessionTonnageKg = dayTotal;
        }
    }

    const trifecta = evaluateTierLadder(ironTrifectaKg, IRON_TRIFECTA_TIERS_KG);
    const workhorse = evaluateTierLadder(
        peakSessionTonnageKg,
        WORKHORSE_SESSION_TIERS_KG,
    );
    const heavyHaul = evaluateTierLadder(
        lifetimeTonnageKg,
        HEAVY_HAUL_LIFETIME_TIERS_KG,
    );
    const outrider = evaluateTierLadder(activeDays.size, OUTRIDER_DAY_TIERS);
    const longStride = evaluateTierLadder(
        totalDurationSeconds,
        LONG_STRIDE_DURATION_TIERS_SEC,
    );

    // 6. Full Harness: raise all 5 core movement patterns together
    const fullHarness = buildFullHarnessMilestone(overallRank);

    return [
        {
            id: 'iron_trifecta',
            title: 'Iron Trifecta',
            subtitle: 'Push + Squat + Hinge 1RM Total',
            accentColor: '#F43F5E',
            formatKind: 'weight',
            currentValue: ironTrifectaKg,
            ...trifecta,
        },
        {
            id: 'workhorse',
            title: 'Workhorse',
            subtitle: 'Peak Single-Session Tonnage',
            accentColor: '#F59E0B',
            formatKind: 'tonnage',
            currentValue: Math.round(peakSessionTonnageKg),
            ...workhorse,
        },
        {
            id: 'heavy_haul',
            title: 'Heavy Haul',
            subtitle: 'All-Time Lifetime Tonnage',
            accentColor: '#67C5AF',
            formatKind: 'tonnage',
            currentValue: Math.round(lifetimeTonnageKg),
            ...heavyHaul,
        },
        {
            id: 'outrider',
            title: 'Outrider',
            subtitle: 'Total Training Days Logged',
            accentColor: '#60A5FA',
            formatKind: 'days',
            currentValue: activeDays.size,
            ...outrider,
        },
        {
            id: 'long_stride',
            title: 'Long Stride',
            subtitle: 'Timed Cardio & Isometric Holds',
            accentColor: '#38BDF8',
            formatKind: 'duration',
            currentValue: totalDurationSeconds,
            ...longStride,
        },
        fullHarness,
    ];
}

function buildFullHarnessMilestone(
    overallRank: OverallRankResult,
): MilestoneProgress {
    const totalSlots = overallRank.totalSlotsCount;
    const filledSlots = overallRank.filledSlotsCount;
    const maxLevel = RANK_TIERS.length;

    if (filledSlots < totalSlots) {
        const progress = totalSlots > 0 ? filledSlots / totalSlots : 0;
        return {
            id: 'full_harness',
            title: 'Full Harness',
            subtitle: 'Raise All 5 Core Patterns Together',
            accentColor: '#A78BFA',
            formatKind: 'harness',
            level: 0,
            maxLevel,
            isMaxed: false,
            currentValue: filledSlots,
            nextTarget: totalSlots,
            progress,
            percent: Math.round(progress * 100),
            currentLabelOverride: `${filledSlots}/${totalSlots} logged`,
            nextLabelOverride: 'All 5 Patterns',
        };
    }

    let minTierLevel = maxLevel;
    for (const entry of overallRank.slotBreakdown) {
        if (entry.rank.tier.level < minTierLevel) {
            minTierLevel = entry.rank.tier.level;
        }
    }

    if (minTierLevel >= maxLevel) {
        return {
            id: 'full_harness',
            title: 'Full Harness',
            subtitle: 'Raise All 5 Core Patterns Together',
            accentColor: '#EAB308',
            formatKind: 'harness',
            level: maxLevel,
            maxLevel,
            isMaxed: true,
            currentValue: totalSlots,
            nextTarget: null,
            progress: 1,
            percent: 100,
            currentLabelOverride: `${totalSlots}/${totalSlots} Sleipnir`,
            nextLabelOverride: 'Maxed',
        };
    }

    const nextTierLevel = minTierLevel + 1;
    const nextTier = RANK_TIERS[nextTierLevel - 1];
    const atOrAboveCount = overallRank.slotBreakdown.filter(
        (entry) => entry.rank.tier.level >= nextTierLevel,
    ).length;
    const progress = totalSlots > 0 ? atOrAboveCount / totalSlots : 0;

    return {
        id: 'full_harness',
        title: 'Full Harness',
        subtitle: 'Raise All 5 Core Patterns Together',
        accentColor: '#A78BFA',
        formatKind: 'harness',
        level: minTierLevel,
        maxLevel,
        isMaxed: false,
        currentValue: atOrAboveCount,
        nextTarget: totalSlots,
        progress,
        percent: Math.round(progress * 100),
        currentLabelOverride: `${atOrAboveCount}/${totalSlots} at ${nextTier.name}`,
        nextLabelOverride: `All ${nextTier.name}`,
    };
}

function formatTonnageValue(kg: number, unit: WeightUnit): string {
    if (unit === 'lb') {
        const lb = Math.round(kg * KG_TO_LB);
        if (lb >= 1_000_000) {
            return `${(lb / 1_000_000).toFixed(2)}M lb`;
        }
        if (lb >= 1000) {
            const k = lb / 1000;
            return `${k >= 100 ? Math.round(k) : Number(k.toFixed(1))}k lb`;
        }
        return `${lb} lb`;
    }

    if (kg >= 1000) {
        const tons = kg / 1000;
        return `${tons >= 100 ? Math.round(tons) : Number(tons.toFixed(1))} t`;
    }
    return `${Math.round(kg)} kg`;
}

export function formatMilestoneMetric(
    value: number,
    kind: MilestoneFormatKind,
    unit: WeightUnit,
): string {
    switch (kind) {
        case 'weight':
            return Number.isInteger(toDisplayWeight(value, unit))
                ? `${toDisplayWeight(value, unit)} ${unit}`
                : formatWeight(value, unit);
        case 'tonnage':
            return formatTonnageValue(value, unit);
        case 'days':
            return value === 1 ? '1 day' : `${value} days`;
        case 'duration':
            return value > 0 ? formatDuration(value) : '0m';
        case 'harness':
        default:
            return String(value);
    }
}