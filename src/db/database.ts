import * as SQLite from 'expo-sqlite';
import { DEFAULT_EXERCISES } from '../data/rankStandards';
import { calculateSet1RM } from '../engine/rankEngine';
import { LoadType } from '../types';

const DB_NAME = 'horsepower.db';
const CURRENT_DB_VERSION = 3;

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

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

        // Backfill pre-v2 logged sets with the user's current profile bodyweight
        await db.runAsync(
            `UPDATE workout_sets
       SET bodyweight_kg = COALESCE(
         (SELECT bodyweight_kg FROM user_profile WHERE id = 1),
         80
       )`,
        );
    }

    // Backfill default exercises with their load_type and rank_slot metadata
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
}

async function seedDefaults(db: SQLite.SQLiteDatabase): Promise<void> {
    const now = new Date().toISOString();

    await db.withTransactionAsync(async () => {
        await db.runAsync(
            `INSERT OR IGNORE INTO user_profile (id, bodyweight_kg, gender, unit, updated_at)
       VALUES (1, 80, 'male', 'kg', ?)`,
            [now],
        );

        for (const exercise of DEFAULT_EXERCISES) {
            await db.runAsync(
                `INSERT INTO exercises (slug, name, muscle_group, load_type, rank_slot, is_custom)
         VALUES (?, ?, ?, ?, ?, 0)
         ON CONFLICT(slug) DO UPDATE SET
           name = excluded.name,
           muscle_group = excluded.muscle_group,
           load_type = excluded.load_type,
           rank_slot = excluded.rank_slot
         WHERE exercises.is_custom = 0`,
                [
                    exercise.slug,
                    exercise.name,
                    exercise.muscleGroup,
                    exercise.loadType,
                    exercise.rankSlot,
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