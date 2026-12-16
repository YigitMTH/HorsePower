import {
    ALL_EXERCISE_TAGS,
    ALL_MUSCLE_GROUPS,
    DEFAULT_EXERCISES,
} from '../data/rankStandards';
import { calculateSet1RM } from '../engine/rankEngine';
import {
    CalendarOverrideType,
    ExerciseTag,
    Gender,
    LoadType,
    MuscleGroup,
    TargetMuscle,
    TrackingMode,
    WeightUnit,
} from '../types';
import { CURRENT_DB_VERSION, getDatabase, toLocalDateKey } from './database';
import {
    getAllCalendarOverrides,
    getAllExercises,
    getAllTemplatesWithExercises,
    getAllWorkoutSets,
    getBodyMetrics,
    getUserProfile,
} from './repositories';

export const BACKUP_SCHEMA_VERSION = 1;

export interface BackupProfilePayload {
    bodyweightKg: number;
    gender: Gender;
    unit: WeightUnit;
    updatedAt: string;
}

export interface BackupBodyMetricPayload {
    dateKey: string;
    weightKg: number;
    recordedAt: string;
    notes: string | null;
}

export interface BackupCustomExercisePayload {
    slug: string;
    name: string;
    muscleGroup: MuscleGroup;
    loadType: LoadType;
    trackingMode: TrackingMode;
    tags: ExerciseTag[];
    targetMuscles: TargetMuscle[];
    isArchived: boolean;
}

export interface BackupWorkoutSetPayload {
    exerciseSlug: string;
    weightKg: number;
    reps: number;
    durationSeconds: number | null;
    bodyweightKg: number;
    performedAt: string;
    notes: string | null;
}

export interface BackupTemplateExercisePayload {
    exerciseSlug: string;
    sortOrder: number;
    targetSets: number;
    targetReps: string;
    restSeconds: number | null;
}

export interface BackupTemplatePayload {
    clientKey: string;
    name: string;
    dayOfWeek: number | null;
    isRestDay: boolean;
    createdAt: string;
    updatedAt: string;
    exercises: BackupTemplateExercisePayload[];
}

export interface BackupCalendarOverridePayload {
    dateKey: string;
    overrideType: CalendarOverrideType;
    templateClientKey: string | null;
    updatedAt: string;
}

export interface HorsePowerBackupV1 {
    app: 'HorsePower';
    schemaVersion: 1;
    dbVersion: number;
    exportedAt: string;
    profile: BackupProfilePayload;
    bodyMetrics: BackupBodyMetricPayload[];
    customExercises: BackupCustomExercisePayload[];
    archivedDefaultSlugs: string[];
    sets: BackupWorkoutSetPayload[];
    templates: BackupTemplatePayload[];
    calendarOverrides: BackupCalendarOverridePayload[];
}

export interface BackupSummary {
    exportedAt: string;
    bodyweightKg: number;
    unit: WeightUnit;
    gender: Gender;
    setsCount: number;
    bodyMetricsCount: number;
    customExercisesCount: number;
    templatesCount: number;
    overridesCount: number;
}

export type BackupValidationResult =
    | { ok: true; payload: HorsePowerBackupV1; summary: BackupSummary }
    | { ok: false; error: string };

const VALID_MUSCLE_GROUPS = new Set<string>(ALL_MUSCLE_GROUPS);
const VALID_LOAD_TYPES = new Set<string>([
    'barbell',
    'dumbbell_single',
    'bodyweight_plus',
    'machine',
]);
const VALID_TRACKING_MODES = new Set<string>(['weight_reps', 'duration']);
const VALID_TAGS = new Set<string>(ALL_EXERCISE_TAGS);
const VALID_TARGET_MUSCLES = new Set<string>([
    'chest',
    'front_delts',
    'side_delts',
    'rear_delts',
    'traps',
    'lats',
    'upper_back',
    'lower_back',
    'biceps',
    'triceps',
    'forearms',
    'abs',
    'quads',
    'hamstrings',
    'glutes',
    'calves',
]);
const VALID_OVERRIDE_TYPES = new Set<string>(['template', 'rest', 'cancelled']);
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value);
}

function isNonEmptyString(value: unknown): value is string {
    return typeof value === 'string' && value.trim().length > 0;
}

function isValidIsoDate(value: unknown): value is string {
    return isNonEmptyString(value) && !Number.isNaN(Date.parse(value));
}

function isValidCalendarDateKey(value: unknown): value is string {
    if (typeof value !== 'string' || !DATE_KEY_REGEX.test(value)) {
        return false;
    }
    const [y, m, d] = value.split('-').map((n) => Number.parseInt(n, 10));
    const date = new Date(y, m - 1, d, 12, 0, 0);
    return (
        date.getFullYear() === y &&
        date.getMonth() === m - 1 &&
        date.getDate() === d
    );
}

export async function exportHorsePowerBackup(): Promise<HorsePowerBackupV1> {
    const [
        profile,
        allExercises,
        allSets,
        bodyMetrics,
        templates,
        calendarOverrides,
    ] = await Promise.all([
        getUserProfile(),
        getAllExercises(true),
        getAllWorkoutSets(),
        getBodyMetrics(10000),
        getAllTemplatesWithExercises(),
        getAllCalendarOverrides(),
    ]);

    const slugById = new Map<number, string>();
    const customExercises: BackupCustomExercisePayload[] = [];
    const archivedDefaultSlugs: string[] = [];

    for (const ex of allExercises) {
        slugById.set(ex.id, ex.slug);
        if (ex.isCustom) {
            customExercises.push({
                slug: ex.slug,
                name: ex.name,
                muscleGroup: ex.muscleGroup,
                loadType: ex.loadType,
                trackingMode: ex.trackingMode,
                tags: ex.tags,
                targetMuscles: ex.targetMuscles,
                isArchived: ex.isArchived,
            });
        } else if (ex.isArchived) {
            archivedDefaultSlugs.push(ex.slug);
        }
    }

    const sets: BackupWorkoutSetPayload[] = [];
    for (const set of allSets) {
        const exerciseSlug = slugById.get(set.exerciseId);
        if (!exerciseSlug) continue;
        sets.push({
            exerciseSlug,
            weightKg: set.weightKg,
            reps: set.reps,
            durationSeconds: set.durationSeconds,
            bodyweightKg: set.bodyweightKg,
            performedAt: set.performedAt,
            notes: set.notes ?? null,
        });
    }

    const clientKeyByTemplateId = new Map<number, string>();
    const exportedTemplates: BackupTemplatePayload[] = templates.map(
        (tpl, idx) => {
            const clientKey = `tpl-${idx + 1}`;
            clientKeyByTemplateId.set(tpl.id, clientKey);

            const items: BackupTemplateExercisePayload[] = [];
            for (const item of tpl.exercises) {
                const exerciseSlug = slugById.get(item.exerciseId);
                if (!exerciseSlug) continue;
                items.push({
                    exerciseSlug,
                    sortOrder: item.sortOrder,
                    targetSets: item.targetSets,
                    targetReps: item.targetReps,
                    restSeconds: item.restSeconds,
                });
            }

            return {
                clientKey,
                name: tpl.name,
                dayOfWeek: tpl.dayOfWeek,
                isRestDay: tpl.isRestDay,
                createdAt: tpl.createdAt,
                updatedAt: tpl.updatedAt,
                exercises: items,
            };
        },
    );

    const exportedOverrides: BackupCalendarOverridePayload[] =
        calendarOverrides.map((ov) => ({
            dateKey: ov.dateKey,
            overrideType: ov.overrideType,
            templateClientKey:
                ov.templateId !== null
                    ? clientKeyByTemplateId.get(ov.templateId) ?? null
                    : null,
            updatedAt: ov.updatedAt,
        }));

    return {
        app: 'HorsePower',
        schemaVersion: BACKUP_SCHEMA_VERSION,
        dbVersion: CURRENT_DB_VERSION,
        exportedAt: new Date().toISOString(),
        profile: {
            bodyweightKg: profile.bodyweightKg,
            gender: profile.gender,
            unit: profile.unit,
            updatedAt: profile.updatedAt,
        },
        bodyMetrics: bodyMetrics.map((m) => ({
            dateKey: m.dateKey,
            weightKg: m.weightKg,
            recordedAt: m.recordedAt,
            notes: m.notes ?? null,
        })),
        customExercises,
        archivedDefaultSlugs,
        sets,
        templates: exportedTemplates,
        calendarOverrides: exportedOverrides,
    };
}

export function validateBackupJson(rawText: string): BackupValidationResult {
    const trimmed = rawText.trim();
    if (!trimmed) {
        return { ok: false, error: 'Paste or select a HorsePower backup JSON first.' };
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(trimmed);
    } catch {
        return {
            ok: false,
            error: 'Invalid JSON syntax. Make sure the full backup file was loaded.',
        };
    }

    if (!isRecord(parsed)) {
        return { ok: false, error: 'Backup root must be a JSON object.' };
    }

    if (parsed.app !== 'HorsePower') {
        return {
            ok: false,
            error: 'This JSON does not look like a HorsePower backup.',
        };
    }

    if (parsed.schemaVersion !== BACKUP_SCHEMA_VERSION) {
        return {
            ok: false,
            error: `Unsupported backup schemaVersion (${String(parsed.schemaVersion)}). Expected ${BACKUP_SCHEMA_VERSION}.`,
        };
    }

    // Profile
    if (!isRecord(parsed.profile)) {
        return { ok: false, error: 'Missing profile section in backup.' };
    }
    const rawProfile = parsed.profile;
    if (
        !isFiniteNumber(rawProfile.bodyweightKg) ||
        rawProfile.bodyweightKg < 20 ||
        rawProfile.bodyweightKg > 350
    ) {
        return { ok: false, error: 'Invalid profile bodyweightKg value.' };
    }
    if (rawProfile.gender !== 'male' && rawProfile.gender !== 'female') {
        return { ok: false, error: 'Invalid profile gender value.' };
    }
    if (rawProfile.unit !== 'kg' && rawProfile.unit !== 'lb') {
        return { ok: false, error: 'Invalid profile unit value.' };
    }

    const profile: BackupProfilePayload = {
        bodyweightKg: Math.round(rawProfile.bodyweightKg * 100) / 100,
        gender: rawProfile.gender,
        unit: rawProfile.unit,
        updatedAt: isValidIsoDate(rawProfile.updatedAt)
            ? rawProfile.updatedAt
            : new Date().toISOString(),
    };

    const knownSlugs = new Set<string>(DEFAULT_EXERCISES.map((e) => e.slug));
    const defaultSlugSet = new Set<string>(knownSlugs);

    // Custom exercises (trim slug BEFORE uniqueness/reserved checks)
    const rawCustom = Array.isArray(parsed.customExercises)
        ? parsed.customExercises
        : [];
    const customExercises: BackupCustomExercisePayload[] = [];
    const seenCustomSlugs = new Set<string>();

    for (let i = 0; i < rawCustom.length; i++) {
        const item = rawCustom[i];
        if (!isRecord(item)) {
            return { ok: false, error: `Invalid custom exercise at #${i + 1}.` };
        }
        if (!isNonEmptyString(item.slug) || !isNonEmptyString(item.name)) {
            return {
                ok: false,
                error: `Custom exercise #${i + 1} is missing slug or name.`,
            };
        }

        const slug = item.slug.trim();
        const name = item.name.trim();

        if (defaultSlugSet.has(slug) || seenCustomSlugs.has(slug)) {
            return {
                ok: false,
                error: `Duplicate or reserved custom exercise slug: "${slug}".`,
            };
        }
        if (
            typeof item.muscleGroup !== 'string' ||
            !VALID_MUSCLE_GROUPS.has(item.muscleGroup)
        ) {
            return {
                ok: false,
                error: `Invalid muscleGroup on custom exercise "${name}".`,
            };
        }
        if (
            typeof item.loadType !== 'string' ||
            !VALID_LOAD_TYPES.has(item.loadType)
        ) {
            return {
                ok: false,
                error: `Invalid loadType on custom exercise "${name}".`,
            };
        }
        const trackingMode: TrackingMode =
            typeof item.trackingMode === 'string' &&
            VALID_TRACKING_MODES.has(item.trackingMode)
                ? (item.trackingMode as TrackingMode)
                : 'weight_reps';

        const tags = Array.isArray(item.tags)
            ? item.tags.filter(
                (t): t is ExerciseTag =>
                    typeof t === 'string' && VALID_TAGS.has(t),
            )
            : [];

        const targetMuscles: TargetMuscle[] = [];
        if (Array.isArray(item.targetMuscles)) {
            for (const m of item.targetMuscles) {
                if (typeof m !== 'string' || !VALID_TARGET_MUSCLES.has(m)) {
                    return {
                        ok: false,
                        error: `Invalid targetMuscle "${String(m)}" on custom exercise "${name}".`,
                    };
                }
                targetMuscles.push(m as TargetMuscle);
            }
        }

        seenCustomSlugs.add(slug);
        knownSlugs.add(slug);
        customExercises.push({
            slug,
            name,
            muscleGroup: item.muscleGroup as MuscleGroup,
            loadType: item.loadType as LoadType,
            trackingMode,
            tags,
            targetMuscles,
            isArchived: Boolean(item.isArchived),
        });
    }

    // Archived default slugs
    const archivedDefaultSlugs = Array.isArray(parsed.archivedDefaultSlugs)
        ? parsed.archivedDefaultSlugs
            .map((s) => (typeof s === 'string' ? s.trim() : ''))
            .filter((s) => defaultSlugSet.has(s))
        : [];

    // Body metrics
    const rawMetrics = Array.isArray(parsed.bodyMetrics)
        ? parsed.bodyMetrics
        : [];
    const bodyMetrics: BackupBodyMetricPayload[] = [];
    for (let i = 0; i < rawMetrics.length; i++) {
        const m = rawMetrics[i];
        if (!isRecord(m)) {
            return { ok: false, error: `Invalid body metric at #${i + 1}.` };
        }
        if (
            !isValidCalendarDateKey(m.dateKey) ||
            !isFiniteNumber(m.weightKg) ||
            m.weightKg < 20 ||
            m.weightKg > 350
        ) {
            return {
                ok: false,
                error: `Invalid date or weight in bodyMetrics #${i + 1}.`,
            };
        }
        bodyMetrics.push({
            dateKey: m.dateKey,
            weightKg: Math.round(m.weightKg * 100) / 100,
            recordedAt: isValidIsoDate(m.recordedAt)
                ? m.recordedAt
                : `${m.dateKey}T12:00:00.000Z`,
            notes: typeof m.notes === 'string' ? m.notes : null,
        });
    }

    // Sets
    if (!Array.isArray(parsed.sets)) {
        return { ok: false, error: 'Missing sets array in backup.' };
    }
    const sets: BackupWorkoutSetPayload[] = [];
    for (let i = 0; i < parsed.sets.length; i++) {
        const s = parsed.sets[i];
        if (!isRecord(s)) {
            return { ok: false, error: `Invalid workout set at #${i + 1}.` };
        }
        const exerciseSlug =
            typeof s.exerciseSlug === 'string' ? s.exerciseSlug.trim() : '';
        if (!knownSlugs.has(exerciseSlug)) {
            return {
                ok: false,
                error: `Unknown exerciseSlug "${String(s.exerciseSlug)}" on set #${i + 1}.`,
            };
        }
        if (
            !isFiniteNumber(s.weightKg) ||
            s.weightKg < -350 ||
            s.weightKg > 1500 ||
            !isFiniteNumber(s.reps) ||
            s.reps < 0 ||
            s.reps > 500 ||
            !isFiniteNumber(s.bodyweightKg) ||
            s.bodyweightKg < 20 ||
            s.bodyweightKg > 350 ||
            !isValidIsoDate(s.performedAt)
        ) {
            return {
                ok: false,
                error: `Corrupt numeric or date field on set #${i + 1}.`,
            };
        }

        let durationSeconds: number | null = null;
        if (s.durationSeconds !== null && s.durationSeconds !== undefined) {
            if (
                !isFiniteNumber(s.durationSeconds) ||
                s.durationSeconds < 0 ||
                s.durationSeconds > 86400
            ) {
                return {
                    ok: false,
                    error: `Invalid durationSeconds on set #${i + 1}.`,
                };
            }
            durationSeconds = Math.round(s.durationSeconds);
        }

        sets.push({
            exerciseSlug,
            weightKg: Math.round(s.weightKg * 100) / 100,
            reps: Math.max(0, Math.round(s.reps)),
            durationSeconds,
            bodyweightKg: Math.round(s.bodyweightKg * 100) / 100,
            performedAt: s.performedAt,
            notes: typeof s.notes === 'string' ? s.notes : null,
        });
    }

    // Templates
    const rawTemplates = Array.isArray(parsed.templates)
        ? parsed.templates
        : [];
    const templates: BackupTemplatePayload[] = [];
    const templateClientKeys = new Set<string>();

    for (let i = 0; i < rawTemplates.length; i++) {
        const t = rawTemplates[i];
        if (!isRecord(t)) {
            return { ok: false, error: `Invalid template at #${i + 1}.` };
        }
        if (!isNonEmptyString(t.clientKey) || !isNonEmptyString(t.name)) {
            return {
                ok: false,
                error: `Template #${i + 1} is missing clientKey or name.`,
            };
        }
        const clientKey = t.clientKey.trim();
        if (templateClientKeys.has(clientKey)) {
            return {
                ok: false,
                error: `Duplicate template clientKey "${clientKey}".`,
            };
        }
        const dayOfWeek =
            t.dayOfWeek === null || t.dayOfWeek === undefined
                ? null
                : isFiniteNumber(t.dayOfWeek) &&
                Number.isInteger(t.dayOfWeek) &&
                t.dayOfWeek >= 0 &&
                t.dayOfWeek <= 6
                    ? t.dayOfWeek
                    : null;

        const rawItems = Array.isArray(t.exercises) ? t.exercises : [];
        const items: BackupTemplateExercisePayload[] = [];
        for (let j = 0; j < rawItems.length; j++) {
            const it = rawItems[j];
            if (!isRecord(it)) {
                return {
                    ok: false,
                    error: `Invalid exercise item in template "${t.name}".`,
                };
            }
            const exSlug =
                typeof it.exerciseSlug === 'string'
                    ? it.exerciseSlug.trim()
                    : '';
            if (!knownSlugs.has(exSlug)) {
                return {
                    ok: false,
                    error: `Unknown exerciseSlug "${String(it.exerciseSlug)}" in template "${t.name}".`,
                };
            }
            items.push({
                exerciseSlug: exSlug,
                sortOrder: isFiniteNumber(it.sortOrder)
                    ? Math.round(it.sortOrder)
                    : j,
                targetSets:
                    isFiniteNumber(it.targetSets) && it.targetSets > 0
                        ? Math.round(it.targetSets)
                        : 3,
                targetReps: isNonEmptyString(it.targetReps)
                    ? it.targetReps.trim()
                    : '8-12',
                restSeconds:
                    isFiniteNumber(it.restSeconds) && it.restSeconds > 0
                        ? Math.round(it.restSeconds)
                        : null,
            });
        }

        const fallbackNow = new Date().toISOString();
        templateClientKeys.add(clientKey);
        templates.push({
            clientKey,
            name: t.name.trim(),
            dayOfWeek,
            isRestDay: Boolean(t.isRestDay),
            createdAt: isValidIsoDate(t.createdAt) ? t.createdAt : fallbackNow,
            updatedAt: isValidIsoDate(t.updatedAt) ? t.updatedAt : fallbackNow,
            exercises: items,
        });
    }

    // Calendar Overrides
    const rawOverrides = Array.isArray(parsed.calendarOverrides)
        ? parsed.calendarOverrides
        : [];
    const calendarOverrides: BackupCalendarOverridePayload[] = [];
    for (let i = 0; i < rawOverrides.length; i++) {
        const ov = rawOverrides[i];
        if (!isRecord(ov)) {
            return {
                ok: false,
                error: `Invalid calendar override at #${i + 1}.`,
            };
        }
        if (
            !isValidCalendarDateKey(ov.dateKey) ||
            typeof ov.overrideType !== 'string' ||
            !VALID_OVERRIDE_TYPES.has(ov.overrideType)
        ) {
            return {
                ok: false,
                error: `Invalid calendar override #${i + 1}.`,
            };
        }
        const tplKey =
            typeof ov.templateClientKey === 'string' &&
            templateClientKeys.has(ov.templateClientKey.trim())
                ? ov.templateClientKey.trim()
                : null;

        if (ov.overrideType === 'template' && !tplKey) {
            return {
                ok: false,
                error: `Calendar override on ${ov.dateKey} references missing template.`,
            };
        }

        calendarOverrides.push({
            dateKey: ov.dateKey,
            overrideType: ov.overrideType as CalendarOverrideType,
            templateClientKey: ov.overrideType === 'template' ? tplKey : null,
            updatedAt: isValidIsoDate(ov.updatedAt)
                ? ov.updatedAt
                : new Date().toISOString(),
        });
    }

    const exportedAt = isValidIsoDate(parsed.exportedAt)
        ? parsed.exportedAt
        : new Date().toISOString();

    const payload: HorsePowerBackupV1 = {
        app: 'HorsePower',
        schemaVersion: BACKUP_SCHEMA_VERSION,
        dbVersion: isFiniteNumber(parsed.dbVersion)
            ? parsed.dbVersion
            : CURRENT_DB_VERSION,
        exportedAt,
        profile,
        bodyMetrics,
        customExercises,
        archivedDefaultSlugs,
        sets,
        templates,
        calendarOverrides,
    };

    return {
        ok: true,
        payload,
        summary: {
            exportedAt,
            bodyweightKg: profile.bodyweightKg,
            unit: profile.unit,
            gender: profile.gender,
            setsCount: sets.length,
            bodyMetricsCount: bodyMetrics.length,
            customExercisesCount: customExercises.length,
            templatesCount: templates.length,
            overridesCount: calendarOverrides.length,
        },
    };
}

export async function restoreHorsePowerBackup(
    payload: HorsePowerBackupV1,
): Promise<void> {
    const db = await getDatabase();

    await db.withTransactionAsync(async () => {
        // 1. Wipe user tables in FK-safe order
        await db.runAsync('DELETE FROM calendar_overrides');
        await db.runAsync('DELETE FROM template_exercises');
        await db.runAsync('DELETE FROM workout_templates');
        await db.runAsync('DELETE FROM workout_sets');
        await db.runAsync('DELETE FROM body_metrics');
        await db.runAsync('DELETE FROM exercises WHERE is_custom = 1');
        await db.runAsync(
            'UPDATE exercises SET is_archived = 0 WHERE is_custom = 0',
        );

        // 2. Restore profile
        await db.runAsync(
            `UPDATE user_profile
       SET bodyweight_kg = ?, gender = ?, unit = ?, updated_at = ?
       WHERE id = 1`,
            [
                payload.profile.bodyweightKg,
                payload.profile.gender,
                payload.profile.unit,
                payload.profile.updatedAt,
            ],
        );

        // 3. Restore body_metrics (guarantee at least 1 row)
        const metricsToInsert =
            payload.bodyMetrics.length > 0
                ? payload.bodyMetrics
                : [
                    {
                        dateKey: toLocalDateKey(payload.profile.updatedAt),
                        weightKg: payload.profile.bodyweightKg,
                        recordedAt: payload.profile.updatedAt,
                        notes: null,
                    },
                ];

        for (const m of metricsToInsert) {
            await db.runAsync(
                `INSERT OR REPLACE INTO body_metrics (date_key, weight_kg, recorded_at, notes)
         VALUES (?, ?, ?, ?)`,
                [m.dateKey, m.weightKg, m.recordedAt, m.notes],
            );
        }

        // Sync user_profile.bodyweight_kg to newest restored weigh-in
        const latestMetric = await db.getFirstAsync<{ weight_kg: number }>(
            `SELECT weight_kg
       FROM body_metrics
       ORDER BY date_key DESC, id DESC
       LIMIT 1`,
        );
        if (latestMetric) {
            await db.runAsync(
                'UPDATE user_profile SET bodyweight_kg = ? WHERE id = 1',
                [latestMetric.weight_kg],
            );
        }

        // 4. Restore archived flags on built-in exercises
        for (const slug of payload.archivedDefaultSlugs) {
            await db.runAsync(
                'UPDATE exercises SET is_archived = 1 WHERE slug = ? AND is_custom = 0',
                [slug],
            );
        }

        // 5. Restore custom exercises
        for (const ex of payload.customExercises) {
            await db.runAsync(
                `INSERT INTO exercises (
           slug,
           name,
           muscle_group,
           load_type,
           tracking_mode,
           rank_slot,
           tags,
           target_muscles,
           is_custom,
           is_archived
         )
         VALUES (?, ?, ?, ?, ?, NULL, ?, ?, 1, ?)`,
                [
                    ex.slug,
                    ex.name,
                    ex.muscleGroup,
                    ex.loadType,
                    ex.trackingMode,
                    JSON.stringify(ex.tags),
                    JSON.stringify(ex.targetMuscles),
                    ex.isArchived ? 1 : 0,
                ],
            );
        }

        // 6. Resolve fresh slug -> { id, loadType, trackingMode } lookup inside tx
        const exerciseRows = await db.getAllAsync<{
            id: number;
            slug: string;
            load_type: LoadType;
            tracking_mode: TrackingMode;
        }>('SELECT id, slug, load_type, tracking_mode FROM exercises');

        const exerciseBySlug = new Map<
            string,
            { id: number; loadType: LoadType; trackingMode: TrackingMode }
        >();
        for (const row of exerciseRows) {
            exerciseBySlug.set(row.slug, {
                id: row.id,
                loadType: row.load_type,
                trackingMode: row.tracking_mode ?? 'weight_reps',
            });
        }

        // 7. Restore workout_sets with recalculated 1RM
        for (const set of payload.sets) {
            const exMeta = exerciseBySlug.get(set.exerciseSlug);
            if (!exMeta) {
                throw new Error(
                    `Exercise "${set.exerciseSlug}" could not be resolved during restore.`,
                );
            }

            const isDuration = exMeta.trackingMode === 'duration';
            const est1Rm = isDuration
                ? 0
                : calculateSet1RM(
                    set.weightKg,
                    set.reps,
                    exMeta.loadType,
                    set.bodyweightKg,
                    set.exerciseSlug,
                );

            await db.runAsync(
                `INSERT INTO workout_sets (
           exercise_id,
           weight_kg,
           reps,
           duration_seconds,
           bodyweight_kg,
           estimated_1rm_kg,
           performed_at,
           notes
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    exMeta.id,
                    set.weightKg,
                    isDuration ? 0 : set.reps,
                    isDuration ? set.durationSeconds : null,
                    set.bodyweightKg,
                    est1Rm,
                    set.performedAt,
                    set.notes,
                ],
            );
        }

        // 8. Restore templates & template_exercises
        const newTemplateIdByClientKey = new Map<string, number>();

        for (const tpl of payload.templates) {
            const res = await db.runAsync(
                `INSERT INTO workout_templates (name, day_of_week, is_rest_day, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
                [
                    tpl.name,
                    tpl.dayOfWeek,
                    tpl.isRestDay ? 1 : 0,
                    tpl.createdAt,
                    tpl.updatedAt,
                ],
            );
            const newTplId = res.lastInsertRowId;
            newTemplateIdByClientKey.set(tpl.clientKey, newTplId);

            if (!tpl.isRestDay) {
                for (let idx = 0; idx < tpl.exercises.length; idx++) {
                    const item = tpl.exercises[idx];
                    const exMeta = exerciseBySlug.get(item.exerciseSlug);
                    if (!exMeta) continue;
                    await db.runAsync(
                        `INSERT INTO template_exercises (
               template_id,
               exercise_id,
               sort_order,
               target_sets,
               target_reps,
               rest_seconds
             )
             VALUES (?, ?, ?, ?, ?, ?)`,
                        [
                            newTplId,
                            exMeta.id,
                            idx,
                            item.targetSets,
                            item.targetReps,
                            item.restSeconds,
                        ],
                    );
                }
            }
        }

        // 9. Restore calendar_overrides
        for (const ov of payload.calendarOverrides) {
            const resolvedTplId =
                ov.overrideType === 'template' && ov.templateClientKey
                    ? newTemplateIdByClientKey.get(ov.templateClientKey) ?? null
                    : null;

            if (ov.overrideType === 'template' && resolvedTplId === null) {
                continue;
            }

            await db.runAsync(
                `INSERT OR REPLACE INTO calendar_overrides (date_key, override_type, template_id, updated_at)
         VALUES (?, ?, ?, ?)`,
                [ov.dateKey, ov.overrideType, resolvedTplId, ov.updatedAt],
            );
        }
    });
}