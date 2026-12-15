import { WeightUnit } from '../types';

export const KG_TO_LB = 2.2046226218;

function roundTo(value: number, decimals: number): number {
    const factor = Math.pow(10, decimals);
    return Math.round(value * factor) / factor;
}

/** Converts stored kg into display unit (rounded to 1 decimal place). */
export function toDisplayWeight(weightKg: number, unit: WeightUnit): number {
    if (unit === 'lb') {
        return roundTo(weightKg * KG_TO_LB, 1);
    }
    return roundTo(weightKg, 1);
}

/**
 * Converts user-entered display unit back into canonical kg for SQLite.
 * Uses 2 decimal precision for lb -> kg so round-tripping (e.g. 225 lb) stays exact.
 */
export function toCanonicalKg(displayWeight: number, unit: WeightUnit): number {
    if (unit === 'lb') {
        return roundTo(displayWeight / KG_TO_LB, 2);
    }
    return roundTo(displayWeight, 1);
}

export function formatWeight(weightKg: number, unit: WeightUnit): string {
    return `${toDisplayWeight(weightKg, unit)} ${unit}`;
}

export function formatDuration(seconds: number): string {
    const safe = Math.max(0, Math.round(seconds));
    if (safe < 60) {
        return `${safe}s`;
    }
    const hours = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;

    if (hours > 0) {
        return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
    }
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}