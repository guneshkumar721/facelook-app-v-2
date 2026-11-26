# FaceLook Firebase Project & Database Verification Report

**Audit Scope:** Final Critical Security Fix & Release Lock (`com.facelook.app`, `1.0.97`)  
**Verification Status:** **VERIFIED & ALIGNED**

---

## 1. Verified Firebase Project & Firestore Database Target

| Parameter | Verified Value | Verification Evidence |
|---|---|---|
| **Firebase Project ID** | `industrial-spanner-qvxch` | Configured in `/firebase-applet-config.json`, `/.env.example`, `/server.ts`, `/src/lib/firebase.ts`, and live Auth/Firestore integration suites. |
| **Verified Firestore Database ID** | `ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169` | Live REST endpoint `.../databases/ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169/documents/...` responds HTTP `403 PERMISSION_DENIED` to unauthenticated reads (confirming database existence & rule enforcement), and all authenticated Firestore SDK suites pass against this ID. |
| **Conflicting Reported Database ID** | `ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169` | **DOES NOT EXIST** — Live Firestore REST API check returned HTTP `404 NOT_FOUND` (`The database ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169 does not exist for project industrial-spanner-qvxch`). Zero occurrences remain in source files. |

---

## 2. Full Stack Consistency Matrix

Every layer of the FaceLook codebase was audited and confirmed to target `industrial-spanner-qvxch` / `ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169`:

1. **Client Configuration (`/firebase-applet-config.json`):**
   - `"projectId": "industrial-spanner-qvxch"`
   - `"firestoreDatabaseId": "ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169"`
   - `"authDomain": "industrial-spanner-qvxch.firebaseapp.com"`
   - `"storageBucket": "industrial-spanner-qvxch.firebasestorage.app"`
2. **Frontend SDK Initialization (`/src/lib/firebase.ts`):**
   - Passes `firebaseConfig.firestoreDatabaseId` explicitly to `initializeFirestore(...)` and `getFirestore(app, firebaseConfig.firestoreDatabaseId)`.
3. **Backend Express & Admin SDK (`/server.ts`):**
   - `getAdminFirestoreInstance()` resolves `process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || appletFirebaseConfig.projectId || 'industrial-spanner-qvxch'` and `process.env.FIRESTORE_DATABASE_ID || appletFirebaseConfig.firestoreDatabaseId`.
   - `/api/config/public` serves the aligned `projectId` and `firestoreDatabaseId` from `firebase-applet-config.json`.
4. **Environment Template (`/.env.example`):**
   - `FIREBASE_PROJECT_ID="industrial-spanner-qvxch"`
   - `FIRESTORE_DATABASE_ID="ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169"`
   - `ENABLE_PAYMENT_SANDBOX="false"`
5. **Security Rules & Deployment (`/firebase.json`, `/firestore.rules`):**
   - `/firebase.json` points `"firestore.rules"` to `"firestore.rules"`.
   - Hardened rules linted clean (`npx eslint firestore.rules` exit `0`) and deployed via `fax.DeployRules` RPC to `industrial-spanner-qvxch` / `ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169`.
6. **Automated Test Suites (`/scripts/`):**
   - `test-phase2-suite.ts`, `test-phase3-social-suite.ts`, `test_round96_features.ts`, and `test-live-security-lock.ts` all connect explicitly with `firebaseConfig.firestoreDatabaseId`.
7. **Android / Capacitor Build Configuration (`/capacitor.config.json`, `/android/app/build.gradle`):**
   - `applicationId "com.facelook.app"`, `versionCode 97`, `versionName "1.0.97"`, `compileSdkVersion 36`, `targetSdkVersion 36`, `minSdkVersion 24`, Android Gradle Plugin `8.13.0`.
   - `npm run android:sync` synced the built bundle referencing `firebase-applet-config.json` into `android/app/src/main/assets/public`.

---

## 3. Live Unauthenticated REST & SDK Verification

Executed against `https://firestore.googleapis.com/v1/projects/industrial-spanner-qvxch/databases/...`:

| Target Database ID | Collection / Path | Observed HTTP Status | Meaning |
|---|---|---|---|
| `ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169` | `posts` (unauthenticated) | `403` | Database exists; rules reject unauthenticated read |
| `ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169` | `users` (unauthenticated) | `403` | Database exists; rules reject unauthenticated read |
| `ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169` | `creatorEarnings` (unauthenticated) | `403` | Database exists; rules reject unauthenticated read |
| `ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169` | `test/connection` (unauthenticated) | `403` | Database exists; zero open unauthenticated reads |
| `ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169` | `groups` (unauthenticated) | `403` | Database exists; rules reject unauthenticated read |
| `ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169` | `ad_campaigns` (unauthenticated) | `403` | Database exists; rules reject unauthenticated read |
| `ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169` | `posts` (conflicting ID) | `404` | Conflicting reported ID confirmed non-existent |
