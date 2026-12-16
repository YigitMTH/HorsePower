# HorsePower — Engineering & Agent Guidelines

## Architecture Overview
- **Framework:** React Native (Expo, `blank-typescript`), Android-first, 100% offline.
- **Navigation:** `@react-navigation/bottom-tabs` with a custom 4-tab floating dock (`src/components/FloatingDockBar.tsx`) and `useDockInset()` bottom spacing. Screens live in `src/screens/` (`LogScreen`, `RanksScreen`, `HistoryScreen`, `ProfileScreen`). Do NOT introduce Expo Router.
- **State Management:** Zustand (`src/store/useWorkoutStore.ts`) with single-pass derived selectors (`setsByExercise`, `exerciseRanks`, `bodyRegionRanks`, `milestones`). Always subscribe with atomic single-field selectors (`useWorkoutStore((s) => s.field)`) to avoid unnecessary re-renders or React 19 `getSnapshot` loops.
- **Timers:** Independent `RestTimerContext` (`src/context/RestTimerContext.tsx`) driven by `targetEndTime` + `AppState` sync so rest countdowns stay accurate across background transitions.

## Data & Domain Rules
- **Pure-kg Storage:** SQLite (`expo-sqlite`) and all rank/tonnage engines store and compute strictly in canonical `kg` (2-decimal rounding for bodyweight round-trips). `kg` / `lb` conversion happens strictly at the UI boundary via `src/utils/units.ts`.
- **Single Source of Truth for Bodyweight:** All bodyweight updates flow through `body_metrics` (`upsertBodyweightInTx` + `syncProfileBodyweightInTx`), and every `workout_sets` row snapshots the athlete's bodyweight on that date.
- **Migrations:** Non-destructive `PRAGMA user_version` pipeline (`v1 → v5`) in `src/db/database.ts`. Never drop user tables on upgrade.
- **Rank & Load Math (`src/engine/rankEngine.ts`):**
  - Capped Epley 1RM (`MAX_EPLEY_RANK_REPS = 12`).
  - Equipment-aware `load_type` (`barbell`, `dumbbell_single`, `bodyweight_plus`, `machine`) plus partial-BW biomechanical factors (`push-up`, `hanging-leg-raise`).
  - 5 core movement patterns (`rank_slot`) with graduated balance caps and `MAX_SLOT_SCORE = 7.25` Sleipnir headroom.
  - Isometric duration holds (`Plank`, `Dead Hang`) use `DURATION_STANDARDS` for Body Map & Log badges without affecting the 5-pattern Overall Rank.
- **Offline Backups (`src/db/backup.ts`):** Portable slug-mapped `.json` files (`expo-file-system`, `expo-sharing`, `expo-document-picker`) with strict pre-validation and single-transaction atomic SQLite restore.
- **Cached 1RM Note (v0.4.0 AI Coach):** Historical pre-`v0.2.1` `push-up` / `hanging-leg-raise` rows in `workout_sets.estimated_1rm_kg` retain legacy 1.0x BW cached values. UI screens compute live via `calculateSet1RM`; if v0.4.0 aggregates directly from SQLite, run a `v6` 1RM backfill migration first.

## Code Hygiene
- Keep screen and modal files modular and compact (aim for `< 400` lines per component; extract cards, pickers, and filter bars into `src/components/`).
- Keep pure calculation engines (`src/engine/*`) free of `expo-sqlite` or React imports so they remain testable and deterministic.
- Never hardcode API keys; future BYOK features read from `.env` or `expo-secure-store`.
- Run `npx tsc --noEmit` before every commit.