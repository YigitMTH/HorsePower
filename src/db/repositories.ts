import { calculateEpley1RM } from '../engine/rankEngine';
import {
    Exercise,
    Gender,
    MuscleGroup,
    UserProfile,
    WeightUnit,
    WorkoutSet,
} from '../types';
import { getDatabase } from './database';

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
    is_custom: number;
}

interface WorkoutSetRow {
    id: number;
    exercise_id: number;
    weight_kg: number;
    reps: number;
    estimated_1rm_kg: number;
    performed_at: string;
    notes: string | null;
}

interface WorkoutSetWithExerciseRow extends WorkoutSetRow {
    exercise_name: string;
    exercise_slug: string;
}

export interface WorkoutSetWithExercise extends WorkoutSet {
    exerciseName: string;
    exerciseSlug: string;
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
        isCustom: row.is_custom === 1,
    };
}

function mapWorkoutSet(row: WorkoutSetRow): WorkoutSet {
    return {
        id: row.id,
        exerciseId: row.exercise_id,
        weightKg: row.weight_kg,
        reps: row.reps,
        estimated1RmKg: row.estimated_1rm_kg,
        performedAt: row.performed_at,
        notes: row.notes,
    };
}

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
    const now = new Date().toISOString();

    await db.runAsync(
        `UPDATE user_profile
     SET bodyweight_kg = ?, gender = ?, unit = ?, updated_at = ?
     WHERE id = 1`,
        [bodyweightKg, gender, unit, now],
    );

    return getUserProfile();
}

export async function getAllExercises(): Promise<Exercise[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<ExerciseRow>(
        `SELECT id, slug, name, muscle_group, is_custom
     FROM exercises
     ORDER BY is_custom ASC, id ASC`,
    );

    return rows.map(mapExercise);
}

interface LogWorkoutSetParams {
    exerciseId: number;
    weightKg: number;
    reps: number;
    notes?: string | null;
}

export async function logWorkoutSet({
                                        exerciseId,
                                        weightKg,
                                        reps,
                                        notes = null,
                                    }: LogWorkoutSetParams): Promise<WorkoutSet> {
    const db = await getDatabase();
    const estimated1RmKg = calculateEpley1RM(weightKg, reps);
    const performedAt = new Date().toISOString();

    const result = await db.runAsync(
        `INSERT INTO workout_sets (exercise_id, weight_kg, reps, estimated_1rm_kg, performed_at, notes)
     VALUES (?, ?, ?, ?, ?, ?)`,
        [exerciseId, weightKg, reps, estimated1RmKg, performedAt, notes],
    );

    return {
        id: result.lastInsertRowId,
        exerciseId,
        weightKg,
        reps,
        estimated1RmKg,
        performedAt,
        notes,
    };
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
       ws.estimated_1rm_kg,
       ws.performed_at,
       ws.notes,
       e.name AS exercise_name,
       e.slug AS exercise_slug
     FROM workout_sets ws
     INNER JOIN exercises e ON e.id = ws.exercise_id
     ORDER BY ws.performed_at DESC, ws.id DESC
     LIMIT ?`,
        [limit],
    );

    return rows.map((row) => ({
        ...mapWorkoutSet(row),
        exerciseName: row.exercise_name,
        exerciseSlug: row.exercise_slug,
    }));
}

export async function getBest1RmByExercise(): Promise<Record<string, number>> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{ slug: string; best_1rm: number }>(
        `SELECT
       e.slug,
       COALESCE(MAX(ws.estimated_1rm_kg), 0) AS best_1rm
     FROM exercises e
     LEFT JOIN workout_sets ws ON ws.exercise_id = e.id
     GROUP BY e.id`,
    );

    const bestMap: Record<string, number> = {};
    for (const row of rows) {
        bestMap[row.slug] = row.best_1rm;
    }
    return bestMap;
}

export async function deleteWorkoutSet(id: number): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM workout_sets WHERE id = ?', [id]);
}