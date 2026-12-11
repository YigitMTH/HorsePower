# HorsePower — Project Status

**Current Version:** v0.1.0-dev  
**Stack:** React Native (Expo / TypeScript), SQLite (`expo-sqlite`), Gemini API (BYOK)

## Done
- [x] Initialized Expo TypeScript project (`blank-typescript`)
- [x] Verified live hot-reload on Android via Expo Go
- [x] Installed core local storage packages (`expo-sqlite`, `expo-secure-store`)
- [x] Configured `.gitignore`, `.env.example`, and initial GitHub repo

## Next Up (v0.1.0 — Core & Offline Engine)
- [ ] `src/db/database.ts`: SQLite schema (`workouts`, `sets`, `body_metrics`, `meals`)
- [ ] `src/data/rankStandards.json` & `src/logic/rankCalculator.ts`: 7-tier Rank engine + Epley 1RM
- [ ] First working Workout Log & Rank Card screen

## Roadmap
- **v0.2.0:** Weekly workout planner, rest timer, local notifications, offline exercise DB
- **v0.3.0:** Calorie Lens (Camera + pre-selection chips + Gemini JSON + Barcode)
- **v0.4.0:** AI Coach + custom mascot mood system & drawn badges