import * as SQLite from 'expo-sqlite';
import { calculateSet1RM } from '../engine/rankEngine';
import {
    BodyMetric,
    CalendarOverride,
    CalendarOverrideType,
    Exercise,
    ExerciseTag,
    Gender,
    LoadType,
    MuscleGroup,
    RankSlot,
    TargetMuscle,
    TemplateExercise,
    TrackingMode,
    UserProfile,
    WeightUnit,
    WorkoutSet,
    WorkoutTemplate,
    WorkoutTemplateWithExercises,
} from '../types';
import { getDatabase, toLocalDateKey } from './database';

interface UserProfileRow {
    id: number;
    bodyweight_kg: number;
    gender: Gender;
    unit: WeightUnit;
    updated_at: string;
}

interface ExerciseRow {
    id: number;
    slug: string;
    name: string;
    muscle_group: MuscleGroup;
    load_type: LoadType;
    tracking_mode: TrackingMode;
    rank_slot: RankSlot | null;
    tags: string;
    target_muscles: string;
    is_custom: number;
    is_archived: number;
}

interface WorkoutSetRow {
    id: number;
    exercise_id: number;
    weight_kg: number;
    reps: number;
    duration_seconds: number | null;
    bodyweight_kg: number;
    estimated_1rm_kg: number;
    performed_at: string;
    notes: string | null;
}

interface WorkoutSetWithExerciseRow extends WorkoutSetRow {
    exercise_name: string;
    exercise_slug: string;
    exercise_load_type: LoadType;
    exercise_tracking_mode: TrackingMode;
}

interface BodyMetricRow {
    id: number;
    date_key: string;
    weight_kg: number;
    recorded_at: string;
    notes: string | null;
}

interface WorkoutTemplateRow {
    id: number;
    name: string;
    day_of_week: number | null;
    is_rest_day: number;
    created_at: string;
    updated_at: string;
}

interface TemplateExerciseRow {
    id: number;
    template_id: number;
    exercise_id: number;
    sort_order: number;
    target_sets: number;
    target_reps: string;
    rest_seconds: number | null;
}

interface CalendarOverrideRow {
    date_key: string;
    override_type: CalendarOverrideType;
    template_id: number | null;
    updated_at: string;
}

export interface WorkoutSetWithExercise extends WorkoutSet {
    exerciseName: string;
    exerciseSlug: string;
    exerciseLoadType: LoadType;
    exerciseTrackingMode: TrackingMode;
}

function parseJsonArray<T>(raw: string | null | undefined): T[] {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
        return [];
    }
}

function slugifyName(name: string): string {
    const cleaned = name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return cleaned || 'exercise';
}

function mapProfile(row: UserProfileRow): UserProfile {
    return {
        id: row.id,
        bodyweightKg: row.bodyweight_kg,
        gender: row.gender,
        unit: row.unit,
        updatedAt: row.updated_at,
    };
}

function mapExercise(row: ExerciseRow): Exercise {
    return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        muscleGroup: row.muscle_group,
        loadType: row.load_type,
        trackingMode: row.tracking_mode ?? 'weight_reps',
        rankSlot: row.rank_slot,
        tags: parseJsonArray<ExerciseTag>(row.tags),
        targetMuscles: parseJsonArray<TargetMuscle>(row.target_muscles),
        isCustom: row.is_custom === 1,
        isArchived: row.is_archived === 1,
    };
}

function mapWorkoutSet(row: WorkoutSetRow): WorkoutSet {
    return {
        id: row.id,
        exerciseId: row.exercise_id,
        weightKg: row.weight_kg,
        reps: row.reps,
        durationSeconds: row.duration_seconds ?? null,
        bodyweightKg: row.bodyweight_kg,
        estimated1RmKg: row.estimated_1rm_kg,
        performedAt: row.performed_at,
        notes: row.notes,
    };
}

function mapBodyMetric(row: BodyMetricRow): BodyMetric {
    return {
        id: row.id,
        dateKey: row.date_key,
        weightKg: row.weight_kg,
        recordedAt: row.recorded_at,
        notes: row.notes,
    };
}

function mapWorkoutTemplate(row: WorkoutTemplateRow): WorkoutTemplate {
    return {
        id: row.id,
        name: row.name,
        dayOfWeek: row.day_of_week,
        isRestDay: row.is_rest_day === 1,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

function mapTemplateExercise(row: TemplateExerciseRow): TemplateExercise {
    return {
        id: row.id,
        templateId: row.template_id,
        exerciseId: row.exercise_id,
        sortOrder: row.sort_order,
        targetSets: row.target_sets,
        targetReps: row.target_reps,
        restSeconds: row.rest_seconds,
    };
}

function mapCalendarOverride(row: CalendarOverrideRow): CalendarOverride {
    return {
        dateKey: row.date_key,
        overrideType: row.override_type,
        templateId: row.template_id,
        updatedAt: row.updated_at,
    };
}

// ============================================================================
// Internal transaction helpers (never call withTransactionAsync inside these)
// ============================================================================

async function syncProfileBodyweightInTx(
    db: SQLite.SQLiteDatabase,
    updatedAt: string,
): Promise<void> {
    const latest = await db.getFirstAsync<{ weight_kg: number }>(
        `SELECT weight_kg
         FROM body_metrics
         ORDER BY date_key DESC, id DESC
             LIMIT 1`,
    );

    if (latest) {
        await db.runAsync(
            `UPDATE user_profile
             SET bodyweight_kg = ?, updated_at = ?
             WHERE id = 1`,
            [latest.weight_kg, updatedAt],
        );
    }
}

async function upsertBodyweightInTx(
    db: SQLite.SQLiteDatabase,
    weightKg: number,
    recordedAt: string,
    notes: string | null,
): Promise<string> {
    const roundedKg = Math.round(weightKg * 100) / 100;
    const dateKey = toLocalDateKey(recordedAt);

    await db.runAsync(
        `INSERT INTO body_metrics (date_key, weight_kg, recorded_at, notes)
         VALUES (?, ?, ?, ?)
             ON CONFLICT(date_key) DO UPDATE SET
            weight_kg = excluded.weight_kg,
                                          recorded_at = excluded.recorded_at,
                                          notes = COALESCE(excluded.notes, body_metrics.notes)`,
        [dateKey, roundedKg, recordedAt, notes],
    );

    await syncProfileBodyweightInTx(db, new Date().toISOString());
    return dateKey;
}

// ============================================================================
// Profile & Body Metrics (Single Source of Truth)
// ============================================================================

export async function getUserProfile(): Promise<UserProfile> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<UserProfileRow>(
        'SELECT id, bodyweight_kg, gender, unit, updated_at FROM user_profile WHERE id = 1',
    );

    if (!row) {
        throw new Error('User profile row was not initialized.');
    }

    return mapProfile(row);
}

export async function getBodyMetrics(limit = 1000): Promise<BodyMetric[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<BodyMetricRow>(
        `SELECT id, date_key, weight_kg, recorded_at, notes
         FROM body_metrics
         ORDER BY date_key DESC, id DESC
             LIMIT ?`,
        [limit],
    );
    return rows.map(mapBodyMetric);
}

interface LogBodyweightParams {
    weightKg: number;
    recordedAt?: string;
    notes?: string | null;
}

export async function logBodyweight({
                                        weightKg,
                                        recordedAt = new Date().toISOString(),
                                        notes = null,
                                    }: LogBodyweightParams): Promise<{ profile: UserProfile; metric: BodyMetric }> {
    const db = await getDatabase();
    let savedDateKey = toLocalDateKey(recordedAt);

    await db.withTransactionAsync(async () => {
        savedDateKey = await upsertBodyweightInTx(
            db,
            weightKg,
            recordedAt,
            notes,
        );
    });

    const [profile, metricRow] = await Promise.all([
        getUserProfile(),
        db.getFirstAsync<BodyMetricRow>(
            `SELECT id, date_key, weight_kg, recorded_at, notes
             FROM body_metrics
             WHERE date_key = ?`,
            [savedDateKey],
        ),
    ]);

    if (!metricRow) {
        throw new Error('Failed to load saved body metric.');
    }

    return { profile, metric: mapBodyMetric(metricRow) };
}

export async function deleteBodyMetric(id: number): Promise<UserProfile> {
    const db = await getDatabase();

    await db.withTransactionAsync(async () => {
        const countRow = await db.getFirstAsync<{ count: number }>(
            'SELECT COUNT(*) AS count FROM body_metrics',
        );
        if (!countRow || countRow.count <= 1) {
            throw new Error(
                'Cannot delete your last remaining bodyweight entry.',
            );
        }

        await db.runAsync('DELETE FROM body_metrics WHERE id = ?', [id]);
        await syncProfileBodyweightInTx(db, new Date().toISOString());
    });

    return getUserProfile();
}

interface UpdateUserPreferencesParams {
    gender?: Gender;
    unit?: WeightUnit;
}

export async function updateUserPreferences({
                                                gender,
                                                unit,
                                            }: UpdateUserPreferencesParams): Promise<UserProfile> {
    const db = await getDatabase();
    const current = await getUserProfile();
    const nextGender = gender ?? current.gender;
    const nextUnit = unit ?? current.unit;
    const now = new Date().toISOString();

    await db.runAsync(
        `UPDATE user_profile
         SET gender = ?, unit = ?, updated_at = ?
         WHERE id = 1`,
        [nextGender, nextUnit, now],
    );

    return getUserProfile();
}

interface UpdateUserProfileParams {
    bodyweightKg: number;
    gender: Gender;
    unit?: WeightUnit;
}

export async function updateUserProfile({
                                            bodyweightKg,
                                            gender,
                                            unit = 'kg',
                                        }: UpdateUserProfileParams): Promise<UserProfile> {
    const db = await getDatabase();
    const current = await getUserProfile();
    const now = new Date().toISOString();
    const roundedKg = Math.round(bodyweightKg * 100) / 100;

    await db.withTransactionAsync(async () => {
        await db.runAsync(
            `UPDATE user_profile
             SET gender = ?, unit = ?, updated_at = ?
             WHERE id = 1`,
            [gender, unit, now],
        );

        if (roundedKg !== current.bodyweightKg) {
            await upsertBodyweightInTx(db, roundedKg, now, null);
        }
    });

    return getUserProfile();
}

// ============================================================================
// Exercises (Library, Custom Creation & Soft-Archive)
// ============================================================================

export async function getAllExercises(
    includeArchived = false,
): Promise<Exercise[]> {
    const db = await getDatabase();
    const whereClause = includeArchived ? '' : 'WHERE is_archived = 0';
    const rows = await db.getAllAsync<ExerciseRow>(
        `SELECT
             id,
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
         FROM exercises
                  ${whereClause}
         ORDER BY is_custom ASC, id ASC`,
    );

    return rows.map(mapExercise);
}

interface CreateCustomExerciseParams {
    name: string;
    muscleGroup: MuscleGroup;
    loadType: LoadType;
    trackingMode?: TrackingMode;
    tags?: ExerciseTag[];
    targetMuscles?: TargetMuscle[];
}

export async function createCustomExercise({
                                               name,
                                               muscleGroup,
                                               loadType,
                                               trackingMode = 'weight_reps',
                                               tags = [],
                                               targetMuscles = [],
                                           }: CreateCustomExerciseParams): Promise<Exercise> {
    const db = await getDatabase();
    const trimmedName = name.trim();
    if (!trimmedName) {
        throw new Error('Exercise name cannot be empty.');
    }

    const baseSlug = `custom-${slugifyName(trimmedName)}`;
    const uniqueSlug = `${baseSlug}-${Date.now().toString(36)}`;

    const result = await db.runAsync(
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
         VALUES (?, ?, ?, ?, ?, NULL, ?, ?, 1, 0)`,
        [
            uniqueSlug,
            trimmedName,
            muscleGroup,
            loadType,
            trackingMode,
            JSON.stringify(tags),
            JSON.stringify(targetMuscles),
        ],
    );

    const row = await db.getFirstAsync<ExerciseRow>(
        `SELECT
             id,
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
         FROM exercises
         WHERE id = ?`,
        [result.lastInsertRowId],
    );

    if (!row) {
        throw new Error('Failed to load created custom exercise.');
    }

    return mapExercise(row);
}

export async function setExerciseArchived(
    id: number,
    archived: boolean,
): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('UPDATE exercises SET is_archived = ? WHERE id = ?', [
        archived ? 1 : 0,
        id,
    ]);
}

// ============================================================================
// Workout Sets (Weight × Reps and Duration)
// ============================================================================

interface LogWorkoutSetParams {
    exerciseId: number;
    weightKg?: number;
    reps?: number;
    durationSeconds?: number | null;
    bodyweightKg?: number;
    notes?: string | null;
}

export async function logWorkoutSet({
                                        exerciseId,
                                        weightKg = 0,
                                        reps = 0,
                                        durationSeconds = null,
                                        bodyweightKg,
                                        notes = null,
                                    }: LogWorkoutSetParams): Promise<WorkoutSet> {
    const db = await getDatabase();

    const exerciseRow = await db.getFirstAsync<{
        slug: string;
        load_type: LoadType;
        tracking_mode: TrackingMode;
    }>('SELECT slug, load_type, tracking_mode FROM exercises WHERE id = ?', [
        exerciseId,
    ]);

    if (!exerciseRow) {
        throw new Error(`Exercise with id ${exerciseId} was not found.`);
    }

    const snapshotBodyweightKg =
        bodyweightKg && bodyweightKg > 0
            ? bodyweightKg
            : (await getUserProfile()).bodyweightKg;

    const isDuration = exerciseRow.tracking_mode === 'duration';
    const safeReps = isDuration ? 0 : reps;
    const safeDurationSeconds = isDuration
        ? Math.max(1, Math.round(durationSeconds ?? 0))
        : null;
    const estimated1RmKg = isDuration
        ? 0
        : calculateSet1RM(
            weightKg,
            safeReps,
            exerciseRow.load_type,
            snapshotBodyweightKg,
            exerciseRow.slug,
        );
    const performedAt = new Date().toISOString();

    const result = await db.runAsync(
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
            exerciseId,
            weightKg,
            safeReps,
            safeDurationSeconds,
            snapshotBodyweightKg,
            estimated1RmKg,
            performedAt,
            notes,
        ],
    );

    return {
        id: result.lastInsertRowId,
        exerciseId,
        weightKg,
        reps: safeReps,
        durationSeconds: safeDurationSeconds,
        bodyweightKg: snapshotBodyweightKg,
        estimated1RmKg,
        performedAt,
        notes,
    };
}

export async function getAllWorkoutSets(
    sinceDate?: string,
): Promise<WorkoutSet[]> {
    const db = await getDatabase();

    if (sinceDate) {
        const rows = await db.getAllAsync<WorkoutSetRow>(
            `SELECT
                 id,
                 exercise_id,
                 weight_kg,
                 reps,
                 duration_seconds,
                 bodyweight_kg,
                 estimated_1rm_kg,
                 performed_at,
                 notes
             FROM workout_sets
             WHERE performed_at >= ?
             ORDER BY performed_at DESC, id DESC`,
            [sinceDate],
        );
        return rows.map(mapWorkoutSet);
    }

    const rows = await db.getAllAsync<WorkoutSetRow>(
        `SELECT
             id,
             exercise_id,
             weight_kg,
             reps,
             duration_seconds,
             bodyweight_kg,
             estimated_1rm_kg,
             performed_at,
             notes
         FROM workout_sets
         ORDER BY performed_at DESC, id DESC`,
    );

    return rows.map(mapWorkoutSet);
}

export async function getRecentSets(
    limit = 20,
): Promise<WorkoutSetWithExercise[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<WorkoutSetWithExerciseRow>(
        `SELECT
             ws.id,
             ws.exercise_id,
             ws.weight_kg,
             ws.reps,
             ws.duration_seconds,
             ws.bodyweight_kg,
             ws.estimated_1rm_kg,
             ws.performed_at,
             ws.notes,
             e.name AS exercise_name,
             e.slug AS exercise_slug,
             e.load_type AS exercise_load_type,
             e.tracking_mode AS exercise_tracking_mode
         FROM workout_sets ws
                  INNER JOIN exercises e ON e.id = ws.exercise_id
         ORDER BY ws.performed_at DESC, ws.id DESC
             LIMIT ?`,
        [limit],
    );

    return rows.map((row) => {
        const trackingMode: TrackingMode =
            row.exercise_tracking_mode ?? 'weight_reps';
        const live1Rm =
            trackingMode === 'duration'
                ? 0
                : calculateSet1RM(
                    row.weight_kg,
                    row.reps,
                    row.exercise_load_type,
                    row.bodyweight_kg,
                    row.exercise_slug,
                );

        return {
            ...mapWorkoutSet(row),
            estimated1RmKg: live1Rm,
            exerciseName: row.exercise_name,
            exerciseSlug: row.exercise_slug,
            exerciseLoadType: row.exercise_load_type,
            exerciseTrackingMode: trackingMode,
        };
    });
}

export async function deleteWorkoutSet(id: number): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM workout_sets WHERE id = ?', [id]);
}

// ============================================================================
// Weekly Workout Templates
// ============================================================================

export async function getAllTemplatesWithExercises(): Promise<
    WorkoutTemplateWithExercises[]
> {
    const db = await getDatabase();
    const [templateRows, itemRows] = await Promise.all([
        db.getAllAsync<WorkoutTemplateRow>(
            `SELECT id, name, day_of_week, is_rest_day, created_at, updated_at
             FROM workout_templates
             ORDER BY
                 CASE WHEN day_of_week IS NULL THEN 99 ELSE day_of_week END ASC,
                 id ASC`,
        ),
        db.getAllAsync<TemplateExerciseRow>(
            `SELECT id, template_id, exercise_id, sort_order, target_sets, target_reps, rest_seconds
             FROM template_exercises
             ORDER BY template_id ASC, sort_order ASC, id ASC`,
        ),
    ]);

    const itemsByTemplate = new Map<number, TemplateExercise[]>();
    for (const row of itemRows) {
        const mapped = mapTemplateExercise(row);
        const bucket = itemsByTemplate.get(mapped.templateId);
        if (bucket) {
            bucket.push(mapped);
        } else {
            itemsByTemplate.set(mapped.templateId, [mapped]);
        }
    }

    return templateRows.map((row) => {
        const template = mapWorkoutTemplate(row);
        return {
            ...template,
            exercises: itemsByTemplate.get(template.id) ?? [],
        };
    });
}

export interface SaveTemplateExerciseInput {
    exerciseId: number;
    targetSets: number;
    targetReps: string;
    restSeconds?: number | null;
}

export interface SaveWorkoutTemplateParams {
    id?: number;
    name: string;
    dayOfWeek: number | null;
    isRestDay?: boolean;
    exercises: SaveTemplateExerciseInput[];
}

export async function saveWorkoutTemplate({
                                              id,
                                              name,
                                              dayOfWeek,
                                              isRestDay = false,
                                              exercises,
                                          }: SaveWorkoutTemplateParams): Promise<WorkoutTemplateWithExercises> {
    const db = await getDatabase();
    const trimmedName = name.trim();
    if (!trimmedName) {
        throw new Error('Template name cannot be empty.');
    }

    const now = new Date().toISOString();
    let templateId = id ?? 0;

    await db.withTransactionAsync(async () => {
        if (id) {
            await db.runAsync(
                `UPDATE workout_templates
                 SET name = ?, day_of_week = ?, is_rest_day = ?, updated_at = ?
                 WHERE id = ?`,
                [trimmedName, dayOfWeek, isRestDay ? 1 : 0, now, id],
            );
            await db.runAsync(
                'DELETE FROM template_exercises WHERE template_id = ?',
                [id],
            );
            templateId = id;
        } else {
            const result = await db.runAsync(
                `INSERT INTO workout_templates (name, day_of_week, is_rest_day, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?)`,
                [trimmedName, dayOfWeek, isRestDay ? 1 : 0, now, now],
            );
            templateId = result.lastInsertRowId;
        }

        if (!isRestDay) {
            for (let index = 0; index < exercises.length; index++) {
                const item = exercises[index];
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
                        templateId,
                        item.exerciseId,
                        index,
                        Math.max(1, Math.round(item.targetSets)),
                        item.targetReps.trim() || '8-12',
                        item.restSeconds ?? null,
                    ],
                );
            }
        }
    });

    const all = await getAllTemplatesWithExercises();
    const saved = all.find((t) => t.id === templateId);
    if (!saved) {
        throw new Error('Failed to load saved workout template.');
    }
    return saved;
}

export async function deleteWorkoutTemplate(id: number): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM workout_templates WHERE id = ?', [id]);
}

// ============================================================================
// Calendar Per-Date Overrides
// ============================================================================

export async function getAllCalendarOverrides(): Promise<CalendarOverride[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<CalendarOverrideRow>(
        `SELECT date_key, override_type, template_id, updated_at
         FROM calendar_overrides
         ORDER BY date_key DESC`,
    );
    return rows.map(mapCalendarOverride);
}

export interface SetCalendarOverrideParams {
    dateKey: string;
    overrideType: CalendarOverrideType;
    templateId?: number | null;
}

export async function setCalendarOverride({
                                              dateKey,
                                              overrideType,
                                              templateId = null,
                                          }: SetCalendarOverrideParams): Promise<CalendarOverride> {
    const db = await getDatabase();
    const now = new Date().toISOString();
    const resolvedTemplateId =
        overrideType === 'template' ? templateId : null;

    await db.runAsync(
        `INSERT INTO calendar_overrides (date_key, override_type, template_id, updated_at)
         VALUES (?, ?, ?, ?)
             ON CONFLICT(date_key) DO UPDATE SET
            override_type = excluded.override_type,
                                          template_id = excluded.template_id,
                                          updated_at = excluded.updated_at`,
        [dateKey, overrideType, resolvedTemplateId, now],
    );

    return {
        dateKey,
        overrideType,
        templateId: resolvedTemplateId,
        updatedAt: now,
    };
}

export async function clearCalendarOverride(dateKey: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM calendar_overrides WHERE date_key = ?', [
        dateKey,
    ]);
}