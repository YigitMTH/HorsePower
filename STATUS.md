# HorsePower — Project Status

**Current Version:** v0.1.0  
**Stack:** React Native (Expo / TypeScript), SQLite (`expo-sqlite`), Gemini API (BYOK — planned)

## Done (v0.1.0 — Core & Offline Engine)
- [x] Initialized Expo TypeScript project (`blank-typescript`) and verified live hot-reload on Android via Expo Go
- [x] Installed local storage packages (`expo-sqlite`, `expo-secure-store`) and configured repo basics (`.gitignore`, `.env.example`)
- [x] Defined core domain types and 7-tier rank standards (`src/types/index.ts`, `src/data/rankStandards.ts`: Foal → Colt → Mustang → Destrier → Clydesdale → Bucephalus → Sleipnir)
- [x] Implemented Epley 1RM and bodyweight-ratio rank engine (`src/engine/rankEngine.ts`)
- [x] Set up local SQLite schema, default exercise seeding, and repository layer (`src/db/database.ts`, `src/db/repositories.ts`: `user_profile`, `exercises`, `workout_sets`)
- [x] Built initial Workout Logger & Live Rank screen (`src/screens/HomeScreen.tsx`, `App.tsx`) with persistent profile (`kg`, `𐂅`/`𐂄` standards) and verified persistence across app restarts

## Next Up (v0.2.0 — Training Flow & Utilities)
- [ ] Expanded offline exercise library & custom exercise creation
- [ ] Weekly workout planner & full workout history view
- [ ] Built-in rest timer & optional local notifications
- [ ] `kg` / `lb` display toggle and `body_metrics` progress tracking

## Roadmap
- **v0.3.0:** Calorie Lens (Camera + pre-selection chips + Gemini JSON + Barcode + `meals` table)
- **v0.4.0:** AI Coach + custom mascot mood system, drawn rank badges & Linear B easter egg mode