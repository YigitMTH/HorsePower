# HorsePower — Project Status

**Current Version:** v0.2.1  
**Stack:** React Native (Expo / TypeScript), Zustand, React Navigation, `react-native-svg`, SQLite (`expo-sqlite`), Gemini API (BYOK — planned)

## Next Up (v0.3.0 — Calorie Lens & Health Connect)
- [ ] **Calorie Lens:** Camera + image downscaling + pre-selection chips + Gemini JSON `responseSchema` + Barcode w/ local `custom_foods` fallback + `meals` table
- [ ] **Step Counter / Android Health Connect:** Optional net calorie balance & distance/conditioning benchmarks
- [ ] **Build & Docs:** BYOK `.env` / SecureStore setup docs and EAS Development Build migration

## Roadmap
- **v0.4.0:** AI Coach (local 14–30 day training/macro context summarizer) + custom mascot mood system, drawn rank badges & Linear B easter egg mode

## Release History

### v0.2.1 — Audit Hardening, Native `.json` Backups & Modular Refactor
- [x] Upgraded offline backup UX to native `.json` file export & file-picker import (`expo-file-system`, `expo-sharing`, `expo-document-picker`), hardened `validateBackupJson` (`slug.trim()`, ISO/calendar date checks, value bounds, `targetMuscles` enum), and added post-restore `user_profile` bodyweight sync (`src/components/BackupModal.tsx`, `src/db/backup.ts`)
- [x] Fixed `BodyRankMap` detail card (restored tier badge, removed duplicate 1RM line) and projected full-body ranked holds (`Dead Hang`) onto anatomical regions via `targetMuscles` (`src/components/BodyRankMap.tsx`, `src/engine/rankEngine.ts`)
- [x] Added partial-bodyweight biomechanical load factors (`push-up`: `0.65`, `hanging-leg-raise`: `0.35`) with calibrated standards, restricted Body Map scoring to explicitly standardized exercises, and switched `calculateOverallRank` to reuse `precomputedRanks` in a single derived-state pass (`src/engine/rankEngine.ts`, `src/engine/milestoneEngine.ts`, `src/store/useWorkoutStore.ts`)
- [x] Fixed `planStreak` gap guard so unscheduled `empty` days break after 4 idle days regardless of weekly templates, while explicit `rest` / `cancelled` days stay streak-safe (`src/engine/calendarEngine.ts`)
- [x] Preserved 2-decimal canonical `kg` precision in repositories and backups to eliminate `0.1 lb` round-trip drift (`src/db/repositories.ts`, `src/db/backup.ts`)
- [x] Hardened UX edge cases: weekday template collision check with move-to-Flex confirmation (`TemplateEditorModal`), archived leader fallback & Core → Plank jump (`RanksScreen`), stale dock `route.params` cleanup (`FloatingDockBar`), natural rest timer completion vibration (`RestTimerContext`), `lb` sub-zero weight guard & weighted hold `eff.` duration note (`LogScreen`), and real calendar date validation + expanded weigh-in history (`ProfileScreen`)
- [x] Refactored large screens/modals (`HistoryScreen`, `LogScreen`, `TemplateEditorModal`) into modular components (`DayInspectorCard`, `LogbookFilterBar`, `TemplatesTabView`, `ActiveExerciseCard`, `LogSetFormCard`, `RecentSetsCard`, `TemplateExercisePicker`), cleaned up repo hygiene, and aligned `AGENTS.md`, `package.json`, and `app.json` to `v0.2.1`

### v0.2.0 — Floating Dock Architecture, Body Map, Calendar & Training Utilities
- [x] Migrated app state to Zustand (`src/store/useWorkoutStore.ts`) with single-pass derived selectors (`setsByExercise`, `exerciseRanks`, `bodyRegionRanks`, `milestones`) and added an independent background-safe `RestTimerContext` (`targetEndTime` + `AppState` sync)
- [x] Built 4-tab floating dock navigation (`Log`, `Ranks`, `History`, `Profile`) with `useDockInset()` dynamic padding, opaque bottom navigation shield, and keyboard-aware hiding (`src/components/FloatingDockBar.tsx`, `src/components/ScreenShell.tsx`)
- [x] Upgraded SQLite schema (`v3 → v5`) with `tracking_mode`, `tags`, `target_muscles`, `is_archived`, `duration_seconds`, `body_metrics`, `workout_templates`, `template_exercises`, and `calendar_overrides` (`src/db/database.ts`, `src/db/repositories.ts`)
- [x] Expanded offline exercise library to 40 tagged exercises with searchable/filterable `ExercisePickerModal`, duration tracking mode, and weighted-adjusted isometric hold ranks (`Plank`, `Dead Hang`) that light up the Body Map without affecting the 5-pattern Overall Rank
- [x] Built interactive Front/Back anatomical SVG **Body-to-Rank Map** (`src/data/bodySilhouettePaths.ts`, `src/components/BodyRankMap.tsx`) with direct `Ranks → Log` jumping
- [x] Added 6 tiered **Stable Milestones** (`Iron Trifecta`, `Workhorse`, `Heavy Haul`, `Outrider`, `Long Stride`, `Full Harness`) with progress bars and percentage readouts (`src/engine/milestoneEngine.ts`)
- [x] Built **History & Plan** with a 7-column monthly calendar (`src/components/MonthlyCalendar.tsx`, `src/engine/calendarEngine.ts`), rest-safe Plan & Weekly streaks, per-date schedule overrides (Swap/Assign Plan, Rest Day, Reset), embedded searchable/tag-filterable Logbook, and a Weekly Templates editor with starter Push/Pull/Legs split (`src/components/TemplateEditorModal.tsx`)
- [x] Completed **Profile** utilities (`src/screens/ProfileScreen.tsx`): UI-boundary `kg / lb` display toggle (keeping SQLite & `rankEngine` strictly `kg`), `body_metrics` bodyweight history log with backfill dates & deltas, Custom Exercise Creator & Soft-Archive manager (`src/components/ExerciseManagerModal.tsx`), and slug-mapped atomic JSON Export/Import (`src/db/backup.ts`, `src/components/BackupModal.tsx`)

### v0.1.2 — Engine Polish, DB Sync & UI Safety
- [x] Added Liftoff-inspired Sleipnir headroom (`MAX_SLOT_SCORE = 7.25`) so 4 strong Sleipnir patterns + 1 Bucephalus pattern can reach overall Sleipnir without allowing a single outlier to mask weak slots (`src/data/rankStandards.ts`, `src/engine/rankEngine.ts`)
- [x] Fixed balance-cap banner moving goalpost by adding `nextCapTier` to `OverallRankResult`, aligned `kgToNextTier` targeting to current bodyweight, and added `FALLBACK_BODYWEIGHT_STANDARD` for `bodyweight_plus` exercises (`src/types/index.ts`, `src/engine/rankEngine.ts`)
- [x] Added `v2 → v3` SQLite migration to sync cached `estimated_1rm_kg` values with capped Epley math, wrapped `seedDefaults` in a single transaction with `ON CONFLICT` metadata updates, and unified `getRecentSets` on live `calculateSet1RM` (`src/db/database.ts`, `src/db/repositories.ts`)
- [x] Hardened `HomeScreen` (`src/screens/HomeScreen.tsx`): `Alert.alert` delete confirmation, `try/catch` profile guards, assisted `bodyweight_plus` negative input formatting, and single-exercise active rank memoization
- [x] Verified `npx tsc --noEmit` and live Android Expo Go tests (migration, 7.25 headroom, cap unlock progression, delete prompt)

### v0.1.1 — Schema & Engine Hardening
- [x] Implemented `PRAGMA user_version` SQLite migration pipeline (`v1 → v2`) for non-destructive schema upgrades with automatic data backfill (`src/db/database.ts`)
- [x] Added equipment-aware `load_type` (`barbell`, `dumbbell_single`, `bodyweight_plus`, `machine`), movement pattern `rank_slot`, and per-set `bodyweight_kg` snapshots (`src/types/index.ts`, `src/db/repositories.ts`)
- [x] Hardened rank engine (`src/engine/rankEngine.ts`): Epley high-rep cap (`MAX_EPLEY_RANK_REPS = 12`), slot-based continuous score clamping, graduated balance cap (`1–2` patterns → Mustang, `3–4` → Clydesdale, `5` → Sleipnir), `effectiveRank` / `uncappedRank` lock state, and optional `sinceDate` window hook
- [x] Updated `HomeScreen` (`src/screens/HomeScreen.tsx`) with `X/5 patterns` counter, balance-cap unlock banner, exercise pattern/load metadata, high-rep cap hint, and per-set bodyweight snapshot display
- [x] Verified type safety (`npx tsc --noEmit`) and live Android Expo Go migration & smoke testing (fixed `kgToNextTier` calculation for unlogged exercises)

### v0.1.0 — Core & Offline Engine
- [x] Initialized Expo TypeScript project (`blank-typescript`) and verified live hot-reload on Android via Expo Go
- [x] Installed local storage packages (`expo-sqlite`, `expo-secure-store`) and configured repo basics (`.gitignore`, `.env.example`)
- [x] Defined core domain types and 7-tier rank standards (`src/types/index.ts`, `src/data/rankStandards.ts`: Foal → Colt → Mustang → Destrier → Clydesdale → Bucephalus → Sleipnir)
- [x] Implemented Epley 1RM and bodyweight-ratio rank engine (`src/engine/rankEngine.ts`)
- [x] Set up local SQLite schema, default exercise seeding, and repository layer (`src/db/database.ts`, `src/db/repositories.ts`: `user_profile`, `exercises`, `workout_sets`)
- [x] Built initial Workout Logger & Live Rank screen (`src/screens/HomeScreen.tsx`, `App.tsx`) with persistent profile (`kg`, `𐂅`/`𐂄` standards) and verified persistence across app restarts