# 𐂃 HorsePower

I got tired of fitness apps locking basic features behind monthly subscriptions and cluttering the screen with social feeds I don't care about. So I'm building my own offline-first Android tracker—mostly for personal use, kept public in case anyone else wants a similar setup.

## What I'm building
- **Offline Strength & Rank System:** Local SQLite workout logging with Epley 1RM math and a 7-tier rank ladder (`Foal` → `Colt` → `Mustang` → `Destrier` → `Clydesdale` → `Bucephalus` → `Sleipnir`) scaled by bodyweight and gender. No accounts, no cloud lock-in.
- **Planner & Timers:** Weekly workout templates, rest timers, and local Android notifications.
- **BYOK Calorie Scanner:** Snap a meal, tap a couple of quick context tags (grilled, fried, sauced, homemade/restaurant) so hidden calories don't get missed, and send it to the Gemini API using my own key. Barcode lookup via Open Food Facts for packaged stuff.
- **AI Coach (that actually reads my logs):** Feeds recent training and macro summaries straight from local SQLite instead of giving generic fitness advice.
- **Custom Art:** Planning to draw my own mascot and rank badges to swap in once the core actually works.

## Current Status
**`v0.1.0` — Core Offline Engine is live.** The Epley 1RM & 7-tier rank engine, local SQLite persistence (`user_profile`, `exercises`, `workout_sets`), and initial workout logger / live rank screen are built and running on Android via Expo Go. Check [`STATUS.md`](./STATUS.md) to see what's done vs. what's next for `v0.2.0`.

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