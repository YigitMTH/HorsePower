import * as SQLite from 'expo-sqlite';
import { DEFAULT_EXERCISES } from '../data/rankStandards';

const DB_NAME = 'horsepower.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function createSchema(db: SQLite.SQLiteDatabase): Promise<void> {
    await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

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

async function seedDefaults(db: SQLite.SQLiteDatabase): Promise<void> {
    const now = new Date().toISOString();

    await db.runAsync(
        `INSERT OR IGNORE INTO user_profile (id, bodyweight_kg, gender, unit, updated_at)
     VALUES (1, 80, 'male', 'kg', ?)`,
        [now],
    );

    for (const exercise of DEFAULT_EXERCISES) {
        await db.runAsync(
            `INSERT OR IGNORE INTO exercises (slug, name, muscle_group, is_custom)
       VALUES (?, ?, ?, 0)`,
            [exercise.slug, exercise.name, exercise.muscleGroup],
        );
    }
}

export async function initDatabase(): Promise<SQLite.SQLiteDatabase> {
    if (dbInstance) {
        return dbInstance;
    }

    if (!initPromise) {
        initPromise = (async () => {
            const db = await SQLite.openDatabaseAsync(DB_NAME);
            await createSchema(db);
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