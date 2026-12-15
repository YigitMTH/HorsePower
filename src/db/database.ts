import * as SQLite from 'expo-sqlite';
import { getDefaultPrimaryMuscles } from '../data/exerciseAnatomy';
import { DEFAULT_EXERCISES } from '../data/rankStandards';
import { calculateSet1RM } from '../engine/rankEngine';
import { LoadType } from '../types';

const DB_NAME = 'horsepower.db';
export const CURRENT_DB_VERSION = 5;

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** Formats a Date or ISO string into a local calendar key (YYYY-MM-DD). */
export function toLocalDateKey(input: Date | string = new Date()): string {
    const parsed = typeof input === 'string' ? new Date(input) : input;
    const date = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

async function getUserVersion(db: SQLite.SQLiteDatabase): Promise<number> {
    const row = await db.getFirstAsync<{ user_version: number }>(
        'PRAGMA user_version',
    );
    return row?.user_version ?? 0;
}

async function hasColumn(
    db: SQLite.SQLiteDatabase,
    table: 'exercises' | 'workout_sets',
    columnName: string,
): Promise<boolean> {
    const columns = await db.getAllAsync<{ name: string }>(
        `PRAGMA table_info(${table})`,
    );
    return columns.some((col) => col.name === columnName);
}

/** v1: Initial core tables (idempotent for existing v0.1.0 installs) */
async function migrateToV1(db: SQLite.SQLiteDatabase): Promise<void> {
    await db.execAsync(`
        CREATE TABLE IF NOT EXISTS user_profile (
                                                    id INTEGER PRIMARY KEY CHECK (id = 1),
            bodyweight_kg REAL NOT NULL,
            gender TEXT NOT NULL,
            unit TEXT NOT NULL DEFAULT 'kg',
            updated_at TEXT NOT NULL
            );

        CREATE TABLE IF NOT EXISTS exercises (
                                                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                 slug TEXT NOT NULL UNIQUE,
                                                 name TEXT NOT NULL,
                                                 muscle_group TEXT NOT NULL,
                                                 is_custom INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS workout_sets (
                                                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                    exercise_id INTEGER NOT NULL,
                                                    weight_kg REAL NOT NULL,
                                                    reps INTEGER NOT NULL,
                                                    estimated_1rm_kg REAL NOT NULL,
                                                    performed_at TEXT NOT NULL,
                                                    notes TEXT,
                                                    FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
            );

        CREATE INDEX IF NOT EXISTS idx_workout_sets_exercise
            ON workout_sets (exercise_id);

        CREATE INDEX IF NOT EXISTS idx_workout_sets_performed_at
            ON workout_sets (performed_at DESC);
    `);
}

/** v2: Add load_type & rank_slot to exercises, bodyweight_kg snapshot to workout_sets */
async function migrateToV2(db: SQLite.SQLiteDatabase): Promise<void> {
    if (!(await hasColumn(db, 'exercises', 'load_type'))) {
        await db.execAsync(
            `ALTER TABLE exercises ADD COLUMN load_type TEXT NOT NULL DEFAULT 'barbell';`,
        );
    }

    if (!(await hasColumn(db, 'exercises', 'rank_slot'))) {
        await db.execAsync(`ALTER TABLE exercises ADD COLUMN rank_slot TEXT;`);
    }

    const addedBodyweightColumn = !(await hasColumn(
        db,
        'workout_sets',
        'bodyweight_kg',
    ));
    if (addedBodyweightColumn) {
        await db.execAsync(
            `ALTER TABLE workout_sets ADD COLUMN bodyweight_kg REAL NOT NULL DEFAULT 80;`,
        );

        await db.runAsync(
            `UPDATE workout_sets
             SET bodyweight_kg = COALESCE(
                     (SELECT bodyweight_kg FROM user_profile WHERE id = 1),
                     80
                                 )`,
        );
    }

    for (const exercise of DEFAULT_EXERCISES) {
        await db.runAsync(
            `UPDATE exercises
             SET load_type = ?, rank_slot = ?
             WHERE slug = ? AND is_custom = 0`,
            [exercise.loadType, exercise.rankSlot, exercise.slug],
        );
    }
}

/** v3: Sync cached estimated_1rm_kg values with capped Epley & load_type math */
async function migrateToV3(db: SQLite.SQLiteDatabase): Promise<void> {
    const rows = await db.getAllAsync<{
        id: number;
        weight_kg: number;
        reps: number;
        bodyweight_kg: number;
        estimated_1rm_kg: number;
        load_type: LoadType;
    }>(
        `SELECT
             ws.id,
             ws.weight_kg,
             ws.reps,
             ws.bodyweight_kg,
             ws.estimated_1rm_kg,
             e.load_type
         FROM workout_sets ws
                  INNER JOIN exercises e ON e.id = ws.exercise_id`,
    );

    for (const row of rows) {
        const recalculated1Rm = calculateSet1RM(
            row.weight_kg,
            row.reps,
            row.load_type,
            row.bodyweight_kg,
        );
        if (recalculated1Rm !== row.estimated_1rm_kg) {
            await db.runAsync(
                'UPDATE workout_sets SET estimated_1rm_kg = ? WHERE id = ?',
                [recalculated1Rm, row.id],
            );
        }
    }
}

/**
 * v4: Exercise tags, anatomy targets, tracking_mode, soft-delete (is_archived),
 * duration_seconds on sets, body_metrics history, and weekly workout templates.
 */
async function migrateToV4(db: SQLite.SQLiteDatabase): Promise<void> {
    if (!(await hasColumn(db, 'exercises', 'tracking_mode'))) {
        await db.execAsync(
            `ALTER TABLE exercises ADD COLUMN tracking_mode TEXT NOT NULL DEFAULT 'weight_reps';`,
        );
    }

    if (!(await hasColumn(db, 'exercises', 'tags'))) {
        await db.execAsync(
            `ALTER TABLE exercises ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';`,
        );
    }

    if (!(await hasColumn(db, 'exercises', 'target_muscles'))) {
        await db.execAsync(
            `ALTER TABLE exercises ADD COLUMN target_muscles TEXT NOT NULL DEFAULT '[]';`,
        );
    }

    if (!(await hasColumn(db, 'exercises', 'is_archived'))) {
        await db.execAsync(
            `ALTER TABLE exercises ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0;`,
        );
    }

    if (!(await hasColumn(db, 'workout_sets', 'duration_seconds'))) {
        await db.execAsync(
            `ALTER TABLE workout_sets ADD COLUMN duration_seconds INTEGER;`,
        );
    }

    await db.execAsync(`
        CREATE TABLE IF NOT EXISTS body_metrics (
                                                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                    date_key TEXT NOT NULL UNIQUE,
                                                    weight_kg REAL NOT NULL,
                                                    recorded_at TEXT NOT NULL,
                                                    notes TEXT
        );

        CREATE INDEX IF NOT EXISTS idx_body_metrics_date_key
            ON body_metrics (date_key DESC, id DESC);

        CREATE TABLE IF NOT EXISTS workout_templates (
                                                         id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                         name TEXT NOT NULL,
                                                         day_of_week INTEGER,
                                                         is_rest_day INTEGER NOT NULL DEFAULT 0,
                                                         created_at TEXT NOT NULL,
                                                         updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS template_exercises (
                                                          id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                          template_id INTEGER NOT NULL,
                                                          exercise_id INTEGER NOT NULL,
                                                          sort_order INTEGER NOT NULL,
                                                          target_sets INTEGER NOT NULL DEFAULT 3,
                                                          target_reps TEXT NOT NULL DEFAULT '8-12',
                                                          rest_seconds INTEGER,
                                                          FOREIGN KEY (template_id) REFERENCES workout_templates(id) ON DELETE CASCADE,
            FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
            );

        CREATE INDEX IF NOT EXISTS idx_template_exercises_template
            ON template_exercises (template_id, sort_order ASC);
    `);
}

/** v5: Per-date calendar overrides (swap template, mark rest, or cancel a single day) */
async function migrateToV5(db: SQLite.SQLiteDatabase): Promise<void> {
    await db.execAsync(`
    CREATE TABLE IF NOT EXISTS calendar_overrides (
      date_key TEXT PRIMARY KEY,
      override_type TEXT NOT NULL,
      template_id INTEGER,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (template_id) REFERENCES workout_templates(id) ON DELETE CASCADE
    );
  `);
}

async function runMigrations(db: SQLite.SQLiteDatabase): Promise<void> {
    await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
  `);

    const currentVersion = await getUserVersion(db);
    if (currentVersion >= CURRENT_DB_VERSION) {
        return;
    }

    if (currentVersion < 1) {
        await db.withTransactionAsync(async () => {
            await migrateToV1(db);
            await db.execAsync('PRAGMA user_version = 1;');
        });
    }

    if (currentVersion < 2) {
        await db.withTransactionAsync(async () => {
            await migrateToV2(db);
            await db.execAsync('PRAGMA user_version = 2;');
        });
    }

    if (currentVersion < 3) {
        await db.withTransactionAsync(async () => {
            await migrateToV3(db);
            await db.execAsync('PRAGMA user_version = 3;');
        });
    }

    if (currentVersion < 4) {
        await db.withTransactionAsync(async () => {
            await migrateToV4(db);
            await db.execAsync('PRAGMA user_version = 4;');
        });
    }

    if (currentVersion < 5) {
        await db.withTransactionAsync(async () => {
            await migrateToV5(db);
            await db.execAsync('PRAGMA user_version = 5;');
        });
    }
}

export async function seedDefaults(db: SQLite.SQLiteDatabase): Promise<void> {
    const now = new Date().toISOString();
    const todayKey = toLocalDateKey(now);

    await db.withTransactionAsync(async () => {
        await db.runAsync(
            `INSERT OR IGNORE INTO user_profile (id, bodyweight_kg, gender, unit, updated_at)
       VALUES (1, 80, 'male', 'kg', ?)`,
            [now],
        );

        const metricsCount = await db.getFirstAsync<{ count: number }>(
            'SELECT COUNT(*) AS count FROM body_metrics',
        );
        if (!metricsCount || metricsCount.count === 0) {
            const profileRow = await db.getFirstAsync<{
                bodyweight_kg: number;
                updated_at: string;
            }>('SELECT bodyweight_kg, updated_at FROM user_profile WHERE id = 1');

            const initialWeight = profileRow?.bodyweight_kg ?? 80;
            const recordedAt = profileRow?.updated_at ?? now;
            await db.runAsync(
                `INSERT OR IGNORE INTO body_metrics (date_key, weight_kg, recorded_at, notes)
         VALUES (?, ?, ?, NULL)`,
                [todayKey, initialWeight, recordedAt],
            );
        }

        for (const exercise of DEFAULT_EXERCISES) {
            const tagsJson = JSON.stringify(exercise.tags);
            const targetMusclesJson = JSON.stringify(
                getDefaultPrimaryMuscles(exercise.slug),
            );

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
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0)
         ON CONFLICT(slug) DO UPDATE SET
           name = excluded.name,
           muscle_group = excluded.muscle_group,
           load_type = excluded.load_type,
           tracking_mode = excluded.tracking_mode,
           rank_slot = excluded.rank_slot,
           tags = excluded.tags,
           target_muscles = excluded.target_muscles
         WHERE exercises.is_custom = 0`,
                [
                    exercise.slug,
                    exercise.name,
                    exercise.muscleGroup,
                    exercise.loadType,
                    exercise.trackingMode,
                    exercise.rankSlot,
                    tagsJson,
                    targetMusclesJson,
                ],
            );
        }
    });
}

export async function initDatabase(): Promise<SQLite.SQLiteDatabase> {
    if (dbInstance) {
        return dbInstance;
    }

    if (!initPromise) {
        initPromise = (async () => {
            const db = await SQLite.openDatabaseAsync(DB_NAME);
            await runMigrations(db);
            await seedDefaults(db);
            dbInstance = db;
            return db;
        })().catch((error) => {
            initPromise = null;
            throw error;
        });
    }

    return initPromise;
}

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
    if (!dbInstance) {
        return initDatabase();
    }
    return dbInstance;
}