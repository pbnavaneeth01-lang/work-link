# WorkLink — Nearby Jobs for Workers & Employers

WorkLink is a full-stack web application built with React 19, Vite, Tailwind CSS v4, TypeScript (`strict: true`), Firebase Authentication & Cloud Firestore, Google Maps Platform, and an Express Node.js API server for Gemini AI features and reverse geocoding.

## Key Features
- **Worker & Employer Portals**: Role-based portals enforced across UI, client services, and Firestore Security Rules.
- **Nearby Jobs & Interactive Map**: Real Haversine distance filtering and sorting, Google Maps Platform pins & route directions, Places Autocomplete, and city/GPS selection.
- **Atomic Shift Workflow**: Workers apply once per job via Firestore `runTransaction` (`${jobId}_${uid}`), check in on approved shifts, and rate employers once after shift completion; employers review applicants and mark shifts completed.
- **WorkLink AI & Voice**: Multi-turn Gemini advisor with Search/Maps grounding, audio transcription, live bidirectional voice gateway (`/api/live`), and 9-language UI translation (`LanguageContext`).
- **Offline PWA Support**: IndexedDB saved shift cache, offline check-in/apply sync queue with retry limits, and Workbox app-shell caching.
- **Offline Demo Mode**: Clearly labelled offline preview mode (`Demo mode`) using local seed data that never writes to Firestore.

## Prerequisites
- Node.js 20+ (tested on Node 22)
- Firebase project (Firestore + Google Auth and/or Email/Password Auth)
- Gemini API key (server-side only)
- Google Maps JavaScript API key (HTTP-referrer restricted for client use)

## Environment Variables
Copy `.env.example` to `.env` and configure:
- `GEMINI_API_KEY`: Server-side key used exclusively by `server.ts` (`/api/ai/*`, `/api/voice-*`, `/api/translate-batch`, `/api/live`).
- `VITE_GOOGLE_MAPS_API_KEY`: Client-side Google Maps Platform key (restrict by HTTP referrer in Google Cloud).
- `APP_URL`: Allowed origin URL for Express CORS in production.
- `PORT` (or `APP_PORT`): Server listening port (defaults to `3000`).

## Scripts
- `npm install` — Install project dependencies.
- `npm run dev` — Start Express + Vite middleware development server on port 3000.
- `npm run lint` — Run TypeScript strict type-checking (`tsc --noEmit`).
- `npm run lint:rules` — Validate `firestore.rules` with `@firebase/eslint-plugin-security-rules`.
- `npm run build` — Build frontend bundle (`dist/`) and server bundle (`dist/server.mjs` via `esbuild`).
- `npm start` — Run production server (`NODE_ENV=production node dist/server.mjs`).
- `npm run clean` — Remove `dist/` and `dev-dist/`.

## Firebase Setup & Rules Deployment
1. Firebase configuration lives in `firebase-applet-config.json` (client config; secure your Google Cloud keys with appropriate restrictions).
2. Validate security rules locally before deploying:
   ```bash
   npm run lint:rules
   ```
3. Deploy updated `firestore.rules` via Firebase CLI (`firebase deploy --only firestore:rules`) or AI Studio Firebase rules deployment.

## Architecture Notes
- **Data Persistence**: Cloud Firestore is the single source of truth for `users`, `jobs`, and `applications`. An earlier prototype `java-backend` and redundant in-memory `/api/jobs` Express routes were removed so all mutations go through authenticated Firestore transactions validated by `firestore.rules`.
- **Express Security**: All `/api/ai/*`, `/api/voice-*`, `/api/translate-batch`, `/api/geocode/reverse`, and `/api/live` WebSocket endpoints verify Firebase ID tokens via `firebase-admin/auth`, enforce rate limiting (`express-rate-limit`), cap JSON payloads, and restrict CORS origins.
