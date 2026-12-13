# HorsePower — Project Status

**Current Version:** v0.1.1  
**Stack:** React Native (Expo / TypeScript), SQLite (`expo-sqlite`), Gemini API (BYOK — planned)

## Done (v0.1.1 — Schema & Engine Hardening)
- [x] Implemented `PRAGMA user_version` SQLite migration pipeline (`v1 → v2`) for non-destructive schema upgrades with automatic data backfill (`src/db/database.ts`)
- [x] Added equipment-aware `load_type` (`barbell`, `dumbbell_single`, `bodyweight_plus`, `machine`), movement pattern `rank_slot`, and per-set `bodyweight_kg` snapshots (`src/types/index.ts`, `src/db/repositories.ts`)
- [x] Hardened rank engine (`src/engine/rankEngine.ts`): Epley high-rep cap (`MAX_EPLEY_RANK_REPS = 12`), slot-based continuous score clamping (`[1.0, 7.0]`), graduated balance cap (`1–2` patterns → Mustang, `3–4` → Clydesdale, `5` → Sleipnir), `effectiveRank` / `uncappedRank` lock state, and optional `sinceDate` window hook
- [x] Updated `HomeScreen` (`src/screens/HomeScreen.tsx`) with `X/5 patterns` counter, balance-cap unlock banner, exercise pattern/load metadata, high-rep cap hint, and per-set bodyweight snapshot display
- [x] Verified type safety (`npx tsc --noEmit`) and live Android Expo Go migration & smoke testing (fixed `kgToNextTier` calculation for unlogged exercises)

## Done (v0.1.0 — Core & Offline Engine)
- [x] Initialized Expo TypeScript project (`blank-typescript`) and verified live hot-reload on Android via Expo Go
- [x] Installed local storage packages (`expo-sqlite`, `expo-secure-store`) and configured repo basics (`.gitignore`, `.env.example`)
- [x] Defined core domain types and 7-tier rank standards (`src/types/index.ts`, `src/data/rankStandards.ts`: Foal → Colt → Mustang → Destrier → Clydesdale → Bucephalus → Sleipnir)
- [x] Implemented Epley 1RM and bodyweight-ratio rank engine (`src/engine/rankEngine.ts`)
- [x] Set up local SQLite schema, default exercise seeding, and repository layer (`src/db/database.ts`, `src/db/repositories.ts`: `user_profile`, `exercises`, `workout_sets`)
- [x] Built initial Workout Logger & Live Rank screen (`src/screens/HomeScreen.tsx`, `App.tsx`) with persistent profile (`kg`, `𐂅`/`𐂄` standards) and verified persistence across app restarts

## Next Up (v0.2.0 — Training Flow & Utilities)
- [ ] Expanded offline exercise library (30–40 exercises) & custom exercise creation (`rank_slot = NULL` support)
- [ ] Weekly workout planner & full workout history view
- [ ] Timestamp-based rest timer (`targetEndTime` + `AppState` sync) & optional local notifications
- [ ] **Horse Benchmarks:** Real-horse strength & volume goals (e.g., Shetland pony 1RM, Clydesdale session tonnage)
- [ ] Local JSON / DB Export & Import backup utility
- [ ] `kg` / `lb` display toggle and `body_metrics` progress tracking

## Roadmap
- **v0.3.0:** Calorie Lens (Camera + image downscaling + pre-selection chips + Gemini JSON `responseSchema` + Barcode w/ local `custom_foods` fallback + `meals` table), Step Counter / Android Health Connect integration (optional net calorie balance & horse distance/feed benchmarks), and EAS Development Build migration
- **v0.4.0:** AI Coach (local 14–30 day training/macro context summarizer) + custom mascot mood system, drawn rank badges & Linear B easter egg mode