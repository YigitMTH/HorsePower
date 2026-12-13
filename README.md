# 𐂃 HorsePower

I got tired of fitness apps locking basic features behind monthly subscriptions and cluttering the screen with social feeds I don't care about. So I'm building my own offline-first Android tracker—mostly for personal use, kept public in case anyone else wants a similar setup.

## What I'm building
- **Offline Strength & Rank System:** Local SQLite workout logging with capped Epley 1RM math, equipment-aware load types, per-set bodyweight snapshots, and a 7-tier rank ladder (`Foal` → `Colt` → `Mustang` → `Destrier` → `Clydesdale` → `Bucephalus` → `Sleipnir`) balanced across 5 core movement patterns. No accounts, no cloud lock-in.
- **Horse Benchmarks:** Fun real-world strength, volume, and distance milestones comparing lifts and workouts to actual horses (Shetland ponies, Clydesdales, wild Mustangs and more).
- **Planner & Timers:** Weekly workout templates, background-safe rest timers, local JSON backups, and optional Android notifications.
- **BYOK Calorie Scanner & Step Balance:** Snap a meal, tap a couple of quick context tags (grilled, fried, sauced, homemade/restaurant) so hidden calories don't get missed, and send it to the Gemini API using my own key. Barcode lookup via Open Food Facts (with local custom-food overrides) plus optional step-based calorie adjustments.
- **AI Coach (that actually reads my logs):** Feeds summarized recent training and macro trends straight from local SQLite instead of giving generic fitness advice.
- **Custom Art:** Planning to draw my own mascot and rank badges to swap in once the core actually works.

## Current Status
**`v0.1.2` — Hardened Core Engine & Offline Persistence is live.** Non-destructive SQLite migrations (`v1 → v3`), movement-pattern balance caps with Sleipnir headroom, equipment load types, bodyweight snapshots, and a guarded workout logger / live rank screen are built and running on Android via Expo Go. Check [`STATUS.md`](./STATUS.md) to see what's done vs. what's next for `v0.2.0` (4-tab floating dock navigation, shared store, rest timer, expanded library, and Horse Benchmarks).

## Stack
- React Native (Expo) & TypeScript
- `expo-sqlite` and `expo-secure-store`
- Gemini API (Bring Your Own Key — no hardcoded keys)

## Running locally
```bash
npm install
npx expo start
```
Copy `.env.example` to `.env` if you want to wire up your own API key later.

## Note on AI-Assisted Development
I'm using this project to learn mobile development with React Native and TypeScript, with heavy pair-programming and scaffolding assistance from Gemini. I handle the project direction, testing on device, debugging, and upcoming artwork—just keeping it transparent about how the code is written.