import {
    CalendarOverride,
    WorkoutSet,
    WorkoutTemplateWithExercises,
} from '../types';

export type CalendarDayStatus =
    | 'completed'
    | 'rest'
    | 'cancelled'
    | 'missed'
    | 'planned'
    | 'empty';

export interface ResolvedCalendarDay {
    dateKey: string;
    dayNumber: number;
    inCurrentMonth: boolean;
    isToday: boolean;
    isPast: boolean;
    isFuture: boolean;
    /** 0 = Mon .. 6 = Sun */
    dayOfWeek: number;
    status: CalendarDayStatus;
    setCount: number;
    hasOverride: boolean;
    override: CalendarOverride | null;
    effectiveTemplate: WorkoutTemplateWithExercises | null;
    weeklyTemplate: WorkoutTemplateWithExercises | null;
}

export interface CalendarStreakStats {
    /** Consecutive completed training days without missing a scheduled workout */
    planStreak: number;
    /** Consecutive Monday-to-Sunday weeks with at least 1 logged set */
    weeklyStreak: number;
    /** Distinct workout days in the currently viewed month */
    monthWorkoutDays: number;
    /** Missed scheduled workouts in the currently viewed month */
    monthMissedDays: number;
}

export function formatLocalDateKey(
    year: number,
    monthIndex: number,
    day: number,
): string {
    const m = String(monthIndex + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${year}-${m}-${d}`;
}

export function toCalendarDateKey(input: Date | string = new Date()): string {
    const parsed = typeof input === 'string' ? new Date(input) : input;
    const date = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    return formatLocalDateKey(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
    );
}

/** Parses YYYY-MM-DD at local noon to stay immune to DST midnight shifts */
export function parseCalendarDateKey(dateKey: string): Date {
    const [y, m, d] = dateKey.split('-').map((n) => Number.parseInt(n, 10));
    return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

/** Converts JS getDay() (0=Sun..6=Sat) to 0=Mon..6=Sun */
export function getMondayWeekday(date: Date): number {
    return (date.getDay() + 6) % 7;
}

function getWeekStartKey(date: Date): string {
    const dow = getMondayWeekday(date);
    const copy = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() - dow,
        12,
        0,
        0,
    );
    return toCalendarDateKey(copy);
}

export interface CalendarLookupMaps {
    setCountByDay: Map<string, number>;
    overrideByDay: Map<string, CalendarOverride>;
    templateById: Map<number, WorkoutTemplateWithExercises>;
    weeklyByDow: Map<number, WorkoutTemplateWithExercises>;
    hasScheduledWorkouts: boolean;
    earliestSetDateKey: string | null;
}

export function buildCalendarLookupMaps(
    sets: WorkoutSet[],
    templates: WorkoutTemplateWithExercises[],
    overrides: CalendarOverride[],
): CalendarLookupMaps {
    const setCountByDay = new Map<string, number>();
    let earliestSetDateKey: string | null = null;

    for (const set of sets) {
        const key = toCalendarDateKey(set.performedAt);
        setCountByDay.set(key, (setCountByDay.get(key) ?? 0) + 1);
        if (!earliestSetDateKey || key < earliestSetDateKey) {
            earliestSetDateKey = key;
        }
    }

    const overrideByDay = new Map<string, CalendarOverride>();
    for (const ov of overrides) {
        overrideByDay.set(ov.dateKey, ov);
    }

    const templateById = new Map<number, WorkoutTemplateWithExercises>();
    const weeklyByDow = new Map<number, WorkoutTemplateWithExercises>();
    let hasScheduledWorkouts = false;

    for (const tpl of templates) {
        templateById.set(tpl.id, tpl);
        if (tpl.dayOfWeek !== null) {
            // First template assigned to that weekday wins if duplicates exist
            if (!weeklyByDow.has(tpl.dayOfWeek)) {
                weeklyByDow.set(tpl.dayOfWeek, tpl);
            }
            if (!tpl.isRestDay) {
                hasScheduledWorkouts = true;
            }
        }
    }

    return {
        setCountByDay,
        overrideByDay,
        templateById,
        weeklyByDow,
        hasScheduledWorkouts,
        earliestSetDateKey,
    };
}

export function resolveCalendarDay(
    dateKey: string,
    inCurrentMonth: boolean,
    todayKey: string,
    maps: CalendarLookupMaps,
): ResolvedCalendarDay {
    const date = parseCalendarDateKey(dateKey);
    const dayNumber = date.getDate();
    const dayOfWeek = getMondayWeekday(date);
    const isToday = dateKey === todayKey;
    const isPast = dateKey < todayKey;
    const isFuture = dateKey > todayKey;

    const setCount = maps.setCountByDay.get(dateKey) ?? 0;
    const override = maps.overrideByDay.get(dateKey) ?? null;
    const weeklyTemplate = maps.weeklyByDow.get(dayOfWeek) ?? null;

    let effectiveTemplate: WorkoutTemplateWithExercises | null = null;
    let isRestEffective = false;
    let isCancelledEffective = false;
    let canCountAsMissed = false;

    if (override) {
        if (override.overrideType === 'rest') {
            isRestEffective = true;
        } else if (override.overrideType === 'cancelled') {
            isCancelledEffective = true;
        } else if (
            override.overrideType === 'template' &&
            override.templateId !== null
        ) {
            const matched = maps.templateById.get(override.templateId) ?? null;
            effectiveTemplate = matched;
            if (matched) {
                if (matched.isRestDay) {
                    isRestEffective = true;
                } else {
                    canCountAsMissed = true;
                }
            }
        }
    } else if (weeklyTemplate) {
        effectiveTemplate = weeklyTemplate;
        if (weeklyTemplate.isRestDay) {
            isRestEffective = true;
        } else {
            // Only flag past days as missed if the template already existed on that date
            const templateCreatedKey = toCalendarDateKey(
                weeklyTemplate.createdAt,
            );
            canCountAsMissed = dateKey >= templateCreatedKey;
        }
    }

    let status: CalendarDayStatus = 'empty';
    if (setCount > 0) {
        status = 'completed';
    } else if (isCancelledEffective) {
        status = 'cancelled';
    } else if (isRestEffective) {
        status = 'rest';
    } else if (effectiveTemplate && !effectiveTemplate.isRestDay) {
        if (isPast) {
            status = canCountAsMissed ? 'missed' : 'empty';
        } else {
            status = 'planned';
        }
    }

    return {
        dateKey,
        dayNumber,
        inCurrentMonth,
        isToday,
        isPast,
        isFuture,
        dayOfWeek,
        status,
        setCount,
        hasOverride: override !== null,
        override,
        effectiveTemplate,
        weeklyTemplate,
    };
}

/** Builds a 35 or 42 cell Monday-first monthly calendar grid */
export function buildMonthGrid(
    year: number,
    monthIndex: number,
    todayKey: string,
    maps: CalendarLookupMaps,
): ResolvedCalendarDay[] {
    const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0);
    const startOffset = getMondayWeekday(firstOfMonth);
    const daysInMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const cells: ResolvedCalendarDay[] = [];
    for (let i = 0; i < totalCells; i++) {
        const cellDate = new Date(
            year,
            monthIndex,
            1 - startOffset + i,
            12,
            0,
            0,
        );
        const key = toCalendarDateKey(cellDate);
        const inCurrentMonth =
            cellDate.getFullYear() === year &&
            cellDate.getMonth() === monthIndex;
        cells.push(resolveCalendarDay(key, inCurrentMonth, todayKey, maps));
    }

    return cells;
}

export function calculateCalendarStreaks(
    year: number,
    monthIndex: number,
    todayKey: string,
    maps: CalendarLookupMaps,
    monthCells: ResolvedCalendarDay[],
): CalendarStreakStats {
    let monthWorkoutDays = 0;
    let monthMissedDays = 0;

    for (const cell of monthCells) {
        if (!cell.inCurrentMonth) continue;
        if (cell.setCount > 0) monthWorkoutDays += 1;
        if (cell.status === 'missed') monthMissedDays += 1;
    }

    if (!maps.earliestSetDateKey) {
        return {
            planStreak: 0,
            weeklyStreak: 0,
            monthWorkoutDays,
            monthMissedDays,
        };
    }

    // 1. Rest-safe Plan Streak (workouts completed without missing a scheduled training day)
    let planStreak = 0;
    let consecutiveIdleDays = 0;
    const todayDate = parseCalendarDateKey(todayKey);

    for (let back = 0; back < 365; back++) {
        const cursor = new Date(
            todayDate.getFullYear(),
            todayDate.getMonth(),
            todayDate.getDate() - back,
            12,
            0,
            0,
        );
        const key = toCalendarDateKey(cursor);
        if (key < maps.earliestSetDateKey) {
            break;
        }

        const resolved = resolveCalendarDay(key, true, todayKey, maps);
        if (resolved.setCount > 0) {
            planStreak += 1;
            consecutiveIdleDays = 0;
            continue;
        }

        // Today hasn't ended yet — never break on today
        if (back === 0) {
            continue;
        }

        if (resolved.status === 'missed') {
            break;
        }

        // If user has no weekly schedule yet, allow up to 4 rest/off days between sessions
        if (!maps.hasScheduledWorkouts) {
            consecutiveIdleDays += 1;
            if (consecutiveIdleDays > 4) {
                break;
            }
        }
    }

    // 2. Weekly Streak (consecutive Mon-Sun weeks with >= 1 logged set)
    const activeWeeks = new Set<string>();
    for (const [dateKey, count] of maps.setCountByDay.entries()) {
        if (count > 0) {
            activeWeeks.add(getWeekStartKey(parseCalendarDateKey(dateKey)));
        }
    }

    let weeklyStreak = 0;
    const currentWeekStart = parseCalendarDateKey(getWeekStartKey(todayDate));
    const currentWeekKey = toCalendarDateKey(currentWeekStart);

    // If current week hasn't been logged yet, start checking from last week
    let weekOffset = activeWeeks.has(currentWeekKey) ? 0 : 1;

    while (weekOffset < 104) {
        const cursorWeek = new Date(
            currentWeekStart.getFullYear(),
            currentWeekStart.getMonth(),
            currentWeekStart.getDate() - weekOffset * 7,
            12,
            0,
            0,
        );
        const weekKey = toCalendarDateKey(cursorWeek);
        if (activeWeeks.has(weekKey)) {
            weeklyStreak += 1;
            weekOffset += 1;
        } else {
            break;
        }
    }

    return {
        planStreak,
        weeklyStreak,
        monthWorkoutDays,
        monthMissedDays,
    };
}