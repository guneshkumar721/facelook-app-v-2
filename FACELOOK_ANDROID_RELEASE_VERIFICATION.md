# FaceLook Final Android Release Verification & Manual GitHub Actions Runbook

**Application Name:** FaceLook  
**Android Package ID:** `com.facelook.app`  
**Version Code / Name:** `97` / `1.0.97`  
**Workflow File:** `.github/workflows/build-apk.yml` (`Build FaceLook Android APK`)  
**APK Binary Status:** **NOT BUILT IN CONTAINER** (No `.git` remote, `gh` CLI, JDK 21, or Android SDK inside this workspace — no APK or fake SHA-256 is claimed)

---

## 1. Verified Android, Capacitor & Firebase Configuration

| Component | Verified Value | Source File |
|---|---|---|
| **Package / Application ID** | `com.facelook.app` | `/android/app/build.gradle`, `/capacitor.config.json`, `/android/app/src/main/res/values/strings.xml`, `/android/app/src/main/java/com/facelook/app/MainActivity.java` |
| **Version Code & Name** | `versionCode 97`, `versionName "1.0.97"` | `/android/app/build.gradle` |
| **Android SDK & Java Target** | `minSdkVersion 24`, `compileSdkVersion 36`, `targetSdkVersion 36`, `JavaVersion.VERSION_21` | `/android/variables.gradle`, `/android/app/capacitor.build.gradle`, `/android/capacitor-cordova-android-plugins/build.gradle` |
| **Gradle & AGP** | Gradle `8.14.3` (`gradle-wrapper.properties`, `gradle-wrapper.jar` present), Android Gradle Plugin `8.13.0` | `/android/gradle/wrapper/gradle-wrapper.properties`, `/android/build.gradle` |
| **Capacitor Runtime** | `@capacitor/core`, `@capacitor/cli`, `@capacitor/android` `^8.5.3`, `webDir: "dist"`, `androidScheme: "https"`, `allowMixedContent: false` | `/package.json`, `/capacitor.config.json` |
| **Firebase Configuration** | `projectId: "industrial-spanner-qvxch"`, `firestoreDatabaseId: "ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169"` bundled via `firebase-applet-config.json`. `android/app/google-services.json` is absent; `/android/app/build.gradle` safely guards `com.google.gms.google-services` inside `try/catch` so Gradle does not fail when omitted. | `/firebase-applet-config.json`, `/android/app/build.gradle` |

---

## 2. CI Pre-Flight Fixes Already Applied

1. **`package-lock.json` Dependency Sync:** Synced `package-lock.json` (`npm install --package-lock-only`) so `npm ci` in `.github/workflows/build-apk.yml` executes cleanly with zero lockfile mismatches.
2. **Node 22 + JDK 21 + Gradle Cache & Heap Alignment:** Upgraded CI Node.js to `22` (matching `@capacitor/cli@8.5.3` `>=22.0.0` and `vite@8.3.2`), retained Temurin JDK `21`, added `gradle/actions/setup-gradle@v4`, and increased Gradle JVM memory to `-Xmx2048m -XX:MaxMetaspaceSize=512m` in both `android/gradle.properties` and `.github/workflows/build-apk.yml`.
3. **Android SDK 36 & Clean Public Assets:** Configured `android-actions/setup-android@v3`, SDK license acceptance + `sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"`, `VITE_API_URL: ${{ vars.VITE_API_URL }}`, and `rm -f public/*.zip` before `npm run build`.
4. **Built-In Secrets Support & Strict Verification:** `.github/workflows/build-apk.yml` now decodes `GOOGLE_SERVICES_JSON_BASE64` (when provided), supports `workflow_dispatch` `build_type` (`debug` or `release` signed with `ANDROID_KEYSTORE_*`), and fails if `apksigner` or `aapt2` is missing.

---

## 3. Prerequisites: Repository Secrets & Signing Environment Variables

Before triggering `.github/workflows/build-apk.yml` on GitHub, configure your repository secrets under **GitHub Repository → Settings → Secrets and variables → Actions → New repository secret**.

> **Note:** Default push/PR and `build_type=debug` runs build `facelook-final-debug.apk` cleanly even without secrets. Selecting `build_type=release` on manual dispatch requires the `ANDROID_KEYSTORE_*` secrets below, and uploading `GOOGLE_SERVICES_JSON_BASE64` enables `android/app/google-services.json` during CI.

### 3.1 Upload `google-services.json` to Repository Secrets

1. Open **Firebase Console** → Project `industrial-spanner-qvxch` → **Project Settings** → **Your apps** → select or register Android app `com.facelook.app`.
2. Download `google-services.json`. Do **not** commit it to Git.
3. Base64-encode the file locally on a single line:
   ```bash
   # macOS / Linux
   base64 -w 0 google-services.json   # Linux (use `base64 -i google-services.json | tr -d '\n'` on macOS)
   ```
4. Add a GitHub Repository Secret:
   - **Name:** `GOOGLE_SERVICES_JSON_BASE64`
   - **Value:** *(paste the single-line base64 output)*

### 3.2 Configure `ANDROID_KEYSTORE` Signing Secrets & Environment Variables

1. If you do not already have a release keystore, generate one locally (keep the `.jks` file offline and never commit it):
   ```bash
   keytool -genkeypair -v \
     -keystore facelook-release.jks \
     -alias facelook_release \
     -keyalg RSA \
     -keysize 2048 \
     -validity 10000
   ```
2. Base64-encode the keystore:
   ```bash
   # Linux
   base64 -w 0 facelook-release.jks
   # macOS
   base64 -i facelook-release.jks | tr -d '\n'
   ```
3. Add the following GitHub Repository Secrets:

| Secret Name | Purpose / Env Var Mapping |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded `.jks` / `.keystore` file decoded at build time |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password (`ANDROID_KEYSTORE_PASSWORD` env var) |
| `ANDROID_KEY_ALIAS` | Key alias inside the keystore (`ANDROID_KEY_ALIAS`, e.g., `facelook_release`) |
| `ANDROID_KEY_PASSWORD` | Private key password (`ANDROID_KEY_PASSWORD` env var) |

*(Optional)* Add `VITE_API_URL` under **Actions → Variables** if your production backend URL differs from the default fallback in `src/lib/api.ts`.

---

## 4. Step-by-Step: Executing `.github/workflows/build-apk.yml` via Manual Trigger

### Step 1 — Push Source to GitHub
1. Download and extract `facelook-final-security-fixed-source.zip`.
2. Ensure no secrets (`.env`, `android/local.properties`, raw `google-services.json`, or `*.jks`) are present in the working directory.
3. Push to GitHub:
   ```bash
   git init
   git add .
   git commit -m "FaceLook Android Release v1.0.97"
   git branch -M main
   git remote add origin https://github.com/<your-org-or-user>/<your-repo>.git
   git push -u origin main
   ```

### Step 2 — Run Workflow Manually (`workflow_dispatch`)

- **Option A — GitHub Web UI:**
  1. Open your repository on GitHub and click the **Actions** tab.
  2. In the left workflow list, select **Build FaceLook Android APK** (`.github/workflows/build-apk.yml`).
  3. Click the **Run workflow** dropdown on the right.
  4. Confirm **Use workflow from: `Branch: main`** and click **Run workflow**.

- **Option B — GitHub CLI (`gh`):**
  ```bash
  gh workflow run build-apk.yml --ref main
  gh run list --workflow=build-apk.yml --limit 5
  gh run watch
  ```

### Step 3 — Inspect Build Logs, Download Artifact & Verify APK

1. Open the running workflow in **Actions → Build FaceLook Android APK** and confirm all steps succeed (`Checkout Source Code` → `Setup Node.js 20` → `Setup Java JDK 21` → `Setup Android SDK (API 36)` → `Install Android SDK Platform 36 & Build-Tools 36.0.0` → `npm ci` → `npm run build` → `npx cap sync android` → `./gradlew assembleDebug` → `Verify APK Metadata, Signature & SHA-256`).
2. Record the **GitHub Actions Run URL** (`https://github.com/<owner>/<repo>/actions/runs/<run-id>`) and copy the exact `sha256sum`, `apksigner verify --verbose`, and `aapt2 dump badging` output from the **Verify APK Metadata, Signature & SHA-256** step log.
3. Under **Artifacts** at the bottom of the workflow summary, download **`facelook-final-debug-apk`** (contains `facelook-final-debug.apk` and `app-debug.apk`).
4. Verify locally and install on a physical Android device over ADB:
   ```bash
   sha256sum facelook-final-debug.apk
   adb install -r facelook-final-debug.apk
   adb shell dumpsys package com.facelook.app | grep -E "versionCode|versionName"
   ```
