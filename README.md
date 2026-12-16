# 𐂃 HorsePower

I got tired of fitness apps locking basic features behind monthly subscriptions and cluttering the screen with social feeds I don't care about. So I'm building my own offline-first Android tracker—mostly for personal use, kept public in case anyone else wants a similar setup.

## What I'm building
- **Offline Strength, Ranks & Body Map:** Local SQLite workout logging with capped Epley 1RM math, equipment-aware load types, per-set bodyweight snapshots, a 7-tier rank ladder (`Foal` → `Colt` → `Mustang` → `Destrier` → `Clydesdale` → `Bucephalus` → `Sleipnir`) balanced across 5 core movement patterns, and an interactive Front/Back SVG **Body-to-Rank Map**. No accounts, no cloud lock-in.
- **Stable Milestones:** Tiered, motivating progression goals that reward consistency and volume even on non-PR days (`Iron Trifecta`, `Workhorse`, `Heavy Haul`, `Outrider`, `Long Stride`, and `Full Harness`).
- **Calendar, Planner & Timers:** Monthly dark calendar grid with rest-safe streaks and per-date overrides (Swap Plan / Rest Day), weekly workout templates, background-safe rest timers with haptic completion alerts, and portable `.json` file backups.
- **BYOK Calorie Scanner & Step Balance:** Snap a meal, tap a couple of quick context tags (grilled, fried, sauced, homemade/restaurant) so hidden calories don't get missed, and send it to the Gemini API using my own key. Barcode lookup via Open Food Facts (with local custom-food overrides) plus optional step-based calorie adjustments.
- **AI Coach (that actually reads my logs):** Feeds summarized recent training and macro trends straight from local SQLite instead of giving generic fitness advice.
- **Custom Art:** Planning to draw my own mascot and rank badges to swap in once the core actually works.

## Current Status
**`v0.2.1` — Hardened Engine, Native `.json` Backups & Modular Architecture is live.** Non-destructive SQLite migrations (`v1 → v5`), 4-tab floating dock navigation, 40-exercise tagged library with isometric hold ranks and biomechanical partial-BW load factors, interactive Front/Back SVG Body-to-Rank map, 6 tiered Stable Milestones, monthly calendar with rest-safe streaks and per-date overrides, weekly workout templates with conflict guards, `kg / lb` round-trip-safe display toggle, bodyweight history (`body_metrics`), custom exercise creator/archiver, and native `.json` file export/import with atomic SQLite restore are built and running on Android via Expo Go. Check [`STATUS.md`](./STATUS.md) to see what's done vs. what's next for `v0.3.0`.

## Stack
- React Native (Expo) & TypeScript
- Zustand, React Navigation (Bottom Tabs), and `react-native-svg`
- `expo-sqlite`, `expo-secure-store`, `expo-file-system`, `expo-sharing`, and `expo-document-picker`
- Gemini API (Bring Your Own Key — no hardcoded keys)

## Running locally
```bash
npm install
npx expo start
```
Copy `.env.example` to `.env` if you want to wire up your own API key later.

## Note on AI-Assisted Development
I'm using this project to learn mobile development with React Native and TypeScript, with heavy pair-programming and scaffolding assistance from Gemini. I handle the project direction, testing on device, debugging, and upcoming artwork—just keeping it transparent about how the code is written.