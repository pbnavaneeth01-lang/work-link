# WorkLink – Code Review + AI Studio Fix Prompt

**How this was reviewed:** I read the code by hand (configs, Firestore rules, Express server, Java backend, `WorkLinkContext`, services, auth modals, map/dashboard/post-job code). I could **not** run `npm install` / `tsc` / the app (no network in my sandbox), so nothing below was confirmed by running it. Not read in depth: `LanguageContext`, `VoiceAssistant` internals, `src/three/*`, `offlineShiftCache`, `Navbar`, `EmployerDashboard`, `EmployerPerformanceDashboard`.

---

## PART 1 – Errors found

### 🔴 Critical (features break or data is exposed)

1. **Posting a job fails against your own Firestore rules.**
   `firestore.rules → isValidJob` requires a top-level `employerId == request.auth.uid`. `JobService.prepareJob` only sets `employer.id`, never `employerId`. The write is rejected, but `postNewJob` already added the job to local state, so it looks posted and never rolls back.
2. **`undefined` values sent to Firestore.**
   `PostJobModal` passes `coordinates.lat/lng = undefined` when GPS isn't used. Firestore throws "Unsupported field value: undefined" (no `ignoreUndefinedProperties` is set in `lib/firebase.ts`).
3. **Login is fake and client-trusted.**
   `LoginPage` / `AuthPortalModal` create users like `usr-login-${Date.now()}` with `aadhaarVerified: true`, no password/OTP. They are not Firebase-authenticated, so every `if (auth.currentUser)` branch is skipped (data stays local only). The session is read back from `localStorage('worklink_user')`, so role / `aadhaarVerified` can be edited in DevTools.
4. **Aadhaar "eKYC" is simulated and also blocked by your rules.**
   `AadhaarAutoVerifyModal` uses `setTimeout`s, accepts any 12 digits, hard-codes DOB/gender, and shows a fake "UIDAI" reference token. On top of that, `updateUserProfile({aadhaarVerified:true})` is rejected by the rule `incoming().aadhaarVerified == existing().aadhaarVerified`. Also, collecting full Aadhaar numbers in a student project is a privacy/legal risk.
5. **Fabricated defaults shown as real data.**
   `aadhaarVerified ?? true`, rating `4.9`, `completedJobsCount 12`, `totalEarningsInr 12500`, phone `+91 98765 43210`, name `'Rajesh Kumar'`, skills pre-filled – applied to every new Google user (`loginWithGoogle`, `onAuthStateChanged`) and in `normalizeJob` (`reviewCount 12`, rating `4.8`, `|| 10`).
6. **Express API has no authentication.**
   `POST /api/jobs`: `role = body.role || 'employer'` → anonymous callers are employers. `PATCH /api/applications/:id` lets anyone change any application. `GET /api/applications` with no filter returns every worker's name/phone. Data is an in-memory array (resets on restart). The React app doesn't even use these endpoints (Firestore is the real store) – it's a dead parallel backend.
7. **AI endpoints and WebSocket are open to the internet.**
   `/api/ai/*`, `/api/voice-*`, `/api/translate-batch` and the `/api/live` WebSocket have no auth, rate limit, origin check or payload limits beyond 15 MB, with `cors()` allowing all origins → anyone can burn your Gemini quota.
8. **Production start script is broken.**
   `"start": "node server.ts"` (needs TS support; `tsx` is only a devDependency), `build` only builds the client, and `clean` references a non-existent `server.js`.

### 🟠 High (logic bugs / security rule holes)

9. **Firestore rules gaps**
   - `applications` create doesn't check `employerId` equals the job's real `employerId` → a worker can point an application at any user.
   - No `hasOnly(...)` on application create → arbitrary extra fields.
   - `jobs` update Case 2: any signed-in user can add +1 to `spotsFilled` without applying (can fill all slots).
   - `jobs` update Case 3: any signed-in user can rewrite `employer.rating/reviewCount` to anything (only `employer.id` is compared).
   - `users`: owner can change their own `role`, `rating`, `completedJobsCount`, `totalEarningsInr`.
   - Employer can set any `status` value (no allowed-transition check); worker "cancel" writes `'cancelled'`, which isn't in the TS type `WorkerApplicationStatus`.
   - Workers can re-write `workerRatingGiven` repeatedly while status is `shift_completed` (rating spam).
   - `testFirestoreConnection` reads `test/connection`, which default-deny blocks (harmless but noisy).
10. **`onSnapshot` handlers ignore empty results.**
    `if (!snapshot.empty)` / `if (loadedApps.length > 0)` means deleted jobs or "no applications" never clear the UI; new users keep seeing `INITIAL_APPLICATIONS` (another person's demo data) from localStorage.
11. **Logout leaks data.** `logoutUser` doesn't clear `worklink_jobs`, `worklink_applications`, `workerProfile`, pinned shifts or IndexedDB cache, and `signOut(auth)` isn't awaited. The next person on the same device sees the previous user's data.
12. **`applyToJob` is not atomic and de-dupes wrongly.**
    Two separate writes (application + job `spotsFilled`) with no batch/transaction → race conditions and half-saved state. "Already applied" compares `workerName` (two workers with same name collide; renaming allows double-apply). `workerUid` falls back to `'anonymous'`. Estimated pay uses `payRateInr * 8` for `project` pay type (should be flat).
13. **Offline queue can get stuck.** The queued `apply` action writes an absolute `nextSpotsFilled`, but rules require `existing + 1`; stale values fail forever and the action is retried every reconnect with no max-retry or conflict handling.
14. **`normalizeJob` drops `coordinates.lat/lng` and `employerId`.** After any Firestore reload, `JobMapView` falls back to fake offset positions (lines ~73-78), so map pins are wrong.
15. **Radius filter is fake.** `matchesRadius` uses the static `distanceKm` typed in by the employer (default 1.8) – not the distance from the worker's GPS. "Nearby jobs" (the core feature of the project) doesn't use real distance.
16. **Silent fake GPS.** If location permission is denied, `WorkerDashboard` sets Mumbai coordinates and shows a *success* toast "Device live GPS location accessed". The permission prompt also fires automatically on mount.
17. **Stats & payments are only local / simulated.**
    `completeWorkerShift` increments `workerProfile` in the *employer's* browser state; the worker's real stats never change. Toast says "₹… released via Instant UPI" but no payment happens. `rateEmployer` computes the average on the client, updates all local jobs by `companyName` but only one Firestore job doc.
18. **Role vs portal mismatch.** Any user can flip `portalMode` (and `VoiceAssistant` calls `setPortalMode('employer')`), opening employer UI for a worker account; only some service calls check `currentUser.role`.

### 🟡 Medium / quality

19. `tsconfig.json`: no `"strict": true`; `types` is limited to `vite/client` + `vite-plugin-pwa/client`, so `process`, `Buffer` etc. in `server.ts` / `src/server/**` will fail `npm run lint` (no `node` types).
20. `package.json`: name is `react-example`; `@types/*` and `@firebase/eslint-plugin-security-rules` are in `dependencies`; no eslint config; no tests. Verify the pinned versions install cleanly (`npm ci`), since several are very new majors.
21. **Model IDs need verification.** `gemini-4-hydrogen` and `gemini-3.5-transcribe` did not appear in the public model lists I could find (I did see `gemini-3.1-flash-lite`, `gemini-3.8-live`, and a `gemini-4-argon`). Confirm in AI Studio's model list; wrong IDs give 404s that your fallback silently hides.
22. **PWA config:** `devOptions.enabled: true` registers a service worker during development (stale cache / confusing HMR); `dev-dist/` is committed and not in `.gitignore`; Workbox precaches every jpg/png in `public/assets/aistudio/*` (screenshots) and 7 large images in `src/assets/images` (~4.5 MB) – the zip is 9.5 MB mostly from images. `.aistudio/` temp media is also committed.
23. **Java backend (`java-backend/`) is unused and incomplete:** `anyRequest().authenticated()` with no authentication mechanism (so `POST /api/jobs` always fails), `role` is taken from the request body (privilege escalation if it did work), `pom.xml` has no Gemini dependency though `application.properties` references Gemini, data is in-memory, and nothing in the React app calls it. Decide: remove it, or finish it and clearly document it.
24. `PostJobModal`: closes immediately even if posting fails; no reset of form; UI only checks "not empty" while rules need title ≥ 5 chars, pay ≤ 100000, spots 1–500; `requiredGear` can contain empty strings.
25. Firebase web config (`firebase-applet-config.json`) is committed – web API keys are public by design, but make sure the key is restricted in Google Cloud, and that `VITE_GOOGLE_MAPS_API_KEY` is HTTP-referrer-restricted (it's bundled into the client).
26. `index.html` has `class="light"` hard-coded and `body` uses `font-sans` classes before Tailwind loads; `main.tsx` monkey-patches `console.error` to detect Maps quota errors (fragile).
27. Nominatim reverse-geocoding is called straight from the browser with no `User-Agent`/rate limiting (usage-policy risk).

---

## PART 2 – Prompt to paste into AI Studio

> Copy everything inside the block below. If AI Studio truncates it, send it in the 3 phases (each phase is self-contained).

```text
You are fixing bugs in my existing full-stack college project "WorkLink – Nearby Jobs for Workers & Employers" (React 19 + Vite + Tailwind 4 + TypeScript, Firebase Auth/Firestore, Express server.ts with Gemini, PWA, Google Maps, optional Java Spring backend). Do NOT redesign the UI, rename files, or remove features. Keep existing component structure, translations (LanguageContext), voice assistant, 3D explorer, AI hub and PWA. Make the smallest correct changes, keep code typed, and after each phase run a type-check (`tsc --noEmit`) and fix any errors. At the end, give me a short changelog listing every file touched and why.

GENERAL RULES
- Never invent data shown to users as real (ratings, earnings, phone numbers, verification). Missing data must show as empty / "Not provided" / 0.
- Never trust the client for role, verification, ratings or earnings.
- Every optimistic UI update must roll back (and show an error toast) if the Firestore write fails.
- Don't write `undefined` into Firestore (strip undefined fields or set `ignoreUndefinedProperties: true` in initializeFirestore).

=== PHASE 1: Build, config, and project hygiene ===
1. package.json: rename to "worklink"; move @types/* and @firebase/eslint-plugin-security-rules to devDependencies; add `esbuild`-based server build: `"build": "vite build && esbuild server.ts --bundle --platform=node --format=esm --packages=external --outfile=dist/server.mjs"`, `"start": "NODE_ENV=production node dist/server.mjs"`, fix `clean` to remove `dist`. Make sure the production server serves `dist/` correctly (static files + SPA fallback that does NOT swallow /api/* routes).
2. tsconfig.json: enable `"strict": true`, add "node" to `types` (keep vite/client and vite-plugin-pwa/client), include `src`, `server.ts`, `vite.config.ts`. Fix every type error this surfaces (no blanket `any`/`@ts-ignore`).
3. .gitignore: add `dev-dist/`, `.aistudio/`. Remove committed generated/temp files from the project (dev-dist, .aistudio temp media).
4. vite.config.ts: set VitePWA `devOptions.enabled` to false; exclude `public/assets/aistudio/**` and screenshots from Workbox `globPatterns`; keep offline support for the app shell and the API cache rules.
5. Move or delete screenshot files in public/assets/aistudio; compress or lazy-load the large JPGs in src/assets/images (convert to WebP, max ~200 KB each) and make sure they are still referenced correctly.
6. Verify model IDs in src/server/lib/geminiClient.ts and VoiceAIService.ts against the models actually available to my AI Studio key (list them with the SDK `models.list()` at startup in dev). Move all model names into ONE constants file used everywhere (server, gateway, Java properties comment). Make the fallback log a clear warning instead of silently hiding a 404 "model not found".
7. README: replace the AI Studio boilerplate with real setup steps (env vars, `npm install`, `npm run dev`, build/start, Firebase rules deploy, how to run the Java module if kept).

=== PHASE 2: Data model, Firestore rules, and core job flow ===
1. Job documents: every job written to Firestore must include a top-level `employerId` (= auth uid) in addition to `employer` info, plus `createdAt`. Update `JobListing` type, `JobService.prepareJob`, `normalizeJob`, and `postNewJob` accordingly. `normalizeJob` must PRESERVE `coordinates.lat/lng` and `employerId`.
2. PostJobModal: validate with the same limits as the rules (title 5–150 chars, description ≤ 2000, pay 0–100000, spots integer 1–500, gear entries non-empty), show inline error messages, only close the modal and reset the form when posting succeeds, and don't send `undefined` lat/lng. Remove the random x/y coordinates fallback or mark them clearly as "approximate preview".
3. postNewJob / applyToJob / patchApplication / rateEmployer / completeWorkerShift: add rollback of local state on failure, and await the sign-in state properly.
4. applyToJob: use a deterministic application id `${jobId}_${auth.uid}` (prevents duplicate applications by design), and write the application + `spotsFilled` increment in ONE `writeBatch` or `runTransaction` that re-reads the job and checks capacity. Detect "already applied" by uid, not by name. Never fall back to workerUid 'anonymous' – require sign-in. Fix estimated payout: daily = rate, hourly = rate × hours from the job's duration, project = flat rate.
5. Snapshot listeners: always apply the snapshot result even when empty (so deletions and "no applications" work). Remove INITIAL_APPLICATIONS as the default for real users; show demo seed data ONLY in an explicit, clearly-labelled "Demo mode" that never writes to Firestore.
6. Replace stored counters with derived values: a worker's completedJobsCount and totalEarningsInr are computed from their `shift_completed` applications; an employer's rating/reviewCount are computed from `workerRatingGiven` values on applications for that employer's jobs. Stop mutating `employer.rating/reviewCount` on job documents from the client, and stop updating `workerProfile` counters in the employer's browser.
7. Replace the fake UPI toast: payouts are simulated, so word it honestly ("Payout marked as released (demo – no real payment)") and store a `payoutStatus` field on the application instead of implying a real transfer.
8. Fix the offline queue: for the `apply` action, replay via the same transaction logic (not an absolute spotsFilled value), skip actions whose application already exists, add a max retry count (e.g. 5) and drop/flag permanently failing actions with a toast.
9. firestore.rules – rewrite with these rules (keep the existing helper style, default deny, ID validation, key whitelists):
   - users: owner create/get/update only; `role`, `aadhaarVerified`, `rating`, `completedJobsCount`, `totalEarningsInr` are immutable after creation by the client (create must set aadhaarVerified=false and rating/counters = 0).
   - jobs: public read; create only if signed in, `employerId == auth.uid`, `spotsFilled == 0`, `status == 'open'`, and fields are validated with `hasOnly`; update by owner only (employerId/createdAt immutable). Workers must NOT be able to update jobs directly – the spotsFilled increment happens only inside the applying transaction, allowed when an application with id `${jobId}_${auth.uid}` is created in the same batch (use `getAfter`/`existsAfter`) and the change is exactly +1 and ≤ spotsTotal.
   - applications: create only by the worker (`workerUid == auth.uid`), id must equal `${jobId}_${auth.uid}`, `employerId` must equal the referenced job's `employerId` (`get(jobs/jobId)`), status must be 'pending', keys limited with `hasOnly`. Updates must follow a transition table: employer: pending→approved/rejected, approved→rejected, shift_started→shift_completed (+ ratingGiven 1–5, reviewComment ≤ 500, checkOutTime); worker: pending/approved→cancelled, approved→shift_started (+checkInTime), and ONE-TIME workerRatingGiven (1–5) / workerReviewComment only when status is shift_completed and no rating exists yet. Add `cancelled` to the TypeScript `WorkerApplicationStatus` type and handle it everywhere in the UI.
   - Remove the read of `test/connection` from testFirestoreConnection (or allow a single public `health/ping` document read).
   - Include a short security_spec.md update with the new rules and add emulator test cases for each of the "Dirty Dozen" attacks if feasible.

=== PHASE 3: Auth, nearby-jobs logic, server security, Java module ===
1. Auth: remove the fake password-less login that fabricates users with `aadhaarVerified: true`. Real accounts must use Firebase Auth (Google sign-in and/or email/password or phone OTP). After sign-in, create `users/{uid}` if missing with honest defaults (aadhaarVerified=false, rating 0, counters 0, no fake phone/UPI/skills). Keep the demo accounts only behind an explicit "Try demo (offline, no data saved)" button that is clearly labelled and never touches Firestore.
2. Stop restoring the session from localStorage as the source of truth: derive `currentUser` from Firebase Auth + `users/{uid}`; localStorage may only cache non-sensitive UI preferences (language, theme, voice language).
3. logoutUser: await signOut, clear currentUser, securityGuard, jobs/applications/profile state, localStorage keys (`worklink_user`, `worklink_jobs`, `worklink_applications`), pinned shifts and the IndexedDB shift cache.
4. Aadhaar: do NOT collect or "verify" real Aadhaar numbers in the client. Replace AadhaarAutoVerifyModal with an honest "Verification request (demo)" flow: user uploads/enters a non-sensitive reference, status becomes 'pending review', and only an admin-side action can set `aadhaarVerified`. Remove the fake UIDAI messages, hard-coded DOB/gender/address and fake reference tokens. Add a visible note that this is a demo.
5. Role enforcement: the user's stored `role` decides which portal they can open. Remove/guard `setPortalMode` calls (including from VoiceAssistant) so a worker account cannot open employer actions; show a clear message or an "Add employer profile" flow instead.
6. Real distance: compute distance with the Haversine formula between the worker's coordinates and each job's `coordinates.lat/lng`; use that for the radius filter and "sort by distance". Jobs without coordinates must show "Distance unknown" and be excluded from radius filtering (or shown in a separate group), not assigned a fake distance. Remove the employer-typed `distanceKm` field from PostJobModal (or make it optional/ignored) and require a location (GPS or map pin / address geocode) when posting.
7. Geolocation UX: don't prompt on mount; request on a button press (the existing LocationPermissionModal can be used). If permission is denied or fails, show an honest warning ("Location unavailable – showing jobs in <selected city>") and let the user pick a city manually; never show a success toast or fake coordinates.
8. Reverse geocoding: add a debounce, send a proper identifying header/referrer per Nominatim policy (or switch to the Google Geocoding API through the server), and cache results.
9. Express server hardening (server.ts + controllers):
   - Verify a Firebase ID token (`Authorization: Bearer <token>`, using firebase-admin or Google's public certs) on every mutating route and on /api/ai/*, /api/voice-*, /api/translate-batch and the /api/live WebSocket upgrade (token via query param or first message). Derive uid and role from the verified token/Firestore, never from the request body.
   - Add `express-rate-limit` (e.g. 30 req/min per user/IP for AI routes), restrict CORS to APP_URL, lower `express.json` limit (1 MB; allow a bigger limit only for /api/voice-audio and /api/ai/transcribe), cap WebSocket message size and session length.
   - Either delete the unused in-memory /api/jobs and /api/applications routes (JobBackendController) or make them real: read/write Firestore via firebase-admin with the same validation as the rules. If deleted, also remove the matching Workbox runtime caching rule and the Java duplicates' references.
   - Don't return raw `error.message` details to clients in production; log them server-side.
10. Java backend (java-backend/): keep it as an optional documented module ONLY if it works. Fix: add an authentication mechanism (JWT/Firebase token verification filter) so `anyRequest().authenticated()` is meaningful; take the caller's role from the verified token, not from the request body; remove `UserRole role` from CreateJobRequest; add the missing pom dependencies for anything referenced (or remove the Gemini properties); add validation annotations (`@Valid`) on controllers; add a README section explaining it's a separate OOP demo not called by the React app. If that is too much, delete the folder and any references to it.
11. Small fixes: add `ignoreUndefinedProperties: true` to Firestore init; make `toggleDarkMode`'s toast not depend on a stale value; clear the `showToast` timeouts on unmount; give `index.html` no hard-coded theme class (let the app set it from saved preference / prefers-color-scheme); replace the `console.error` monkey-patch in main.tsx with the Google Maps `gm_authFailure` hook plus the Maps loader error callback.

ACCEPTANCE CHECKLIST (verify each one and tell me the result)
- `npm run lint` (tsc --noEmit) passes with strict mode.
- `npm run build && npm start` serves the app and API in production mode.
- A new employer can sign in, post a job (with and without GPS), and it appears for a second signed-in worker account after refresh with correct map pin position.
- A worker can apply once only (second attempt blocked, even after renaming), spots decrease exactly by one, and two simultaneous applications for the last spot result in only one success.
- Employer approve → worker check-in → employer complete → worker rates once; stats and ratings update from derived data in both accounts.
- Signing out and signing in as another user shows none of the previous user's data.
- Radius filter changes the results based on real distance from the worker's location; denying GPS shows a warning, not a success toast.
- Firestore emulator tests: every forbidden action in the rules above is rejected (spoof employerId, bump spotsFilled directly, edit another employer's rating, change own role/rating, skip status transitions, rate twice).
- Unauthenticated calls to /api/ai/*, /api/voice-*, /api/live return 401; rate limit returns 429.
```

---

## Suggested order
1. Run Phase 1 → confirm the app still builds.
2. Run Phase 2 → test posting a job and applying with two accounts.
3. Run Phase 3 → test login/logout, location, and the server auth.
4. Deploy the new `firestore.rules` (Firebase console or `firebase deploy --only firestore:rules`) and restrict your Firebase and Maps API keys in Google Cloud.
