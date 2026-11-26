# FaceLook - Social Media & Creator Platform

A modern, full-stack social network web application and standalone Android mobile app built with React, Vite, Tailwind CSS, Firebase Firestore, Express backend, and Capacitor Android wrapper.

---

## 🚀 Quick Start (Local Web App)

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Setup
Copy the environment variables template:
```bash
cp .env.example .env
```
*(Optionally add your Stripe or JazzCash sandbox credentials for payment processing)*

### 3. Start Development Server
```bash
npm run dev
```
The app will run at `http://localhost:3000`.

### 4. Build for Production
```bash
npm run build
```

---

## 📱 Android APK Build & Testing (Capacitor)

The project includes a pre-configured native Android application wrapper located in the `android/` directory (`com.facelook.app`).

### Prerequisites
- Android Studio Ladybug / Jellyfish (or Android SDK command-line tools)
- JDK 17 or higher

### Option A: Automated Build via GitHub Actions (Recommended)
This repository includes a pre-configured GitHub Actions workflow in `.github/workflows/build-apk.yml`.
1. Push this project to your private GitHub repository (`git push -u origin main`).
2. Go to the **Actions** tab in your GitHub repository.
3. The **Build FaceLook Android APK** workflow runs automatically on every push (or can be triggered manually via **Run workflow**).
4. Once completed, scroll down to the **Artifacts** section on the workflow run page.
5. Click **facelook-debug-apk** to download the compiled `app-debug.apk` directly to your phone or PC!

### Option B: Build Debug APK Locally via Command Line
```bash
# 1. Compile web bundle and sync native assets
npm run build
npx cap sync android

# 2. Compile debug APK using Gradle
cd android
./gradlew assembleDebug
```
Your compiled APK will be created at:
`android/app/build/outputs/apk/debug/app-debug.apk`

### Option C: Build via Android Studio GUI
```bash
npx cap open android
```
In Android Studio:
1. Wait for Gradle sync to complete.
2. Select menu: **Build** > **Build Bundle(s) / APK(s)** > **Build APK(s)**.
3. Once finished, click **locate** to get `app-debug.apk`.
4. Transfer the `.apk` file to your Android phone to install and test.

---

## 🐙 Push to Your Private GitHub Repository

To upload this complete source code to your private GitHub repository:

### Step 1: Create a New Repository on GitHub
1. Go to [github.com/new](https://github.com/new).
2. Name your repository (e.g. `facelook-app`).
3. Set the visibility to **Private**.
4. Do **not** initialize with a README, .gitignore, or license (they are already included here).
5. Click **Create repository**.

### Step 2: Initialize & Push
Open your terminal in the extracted folder and run:
```bash
# Initialize git repository
git init

# Stage all files (node_modules is excluded by .gitignore)
git add .

# Create initial commit
git commit -m "Initial commit of complete FaceLook web & Android source"

# Rename branch to main
git branch -M main

# Add your private GitHub repository remote URL
git remote add origin https://github.com/<YOUR-GITHUB-USERNAME>/<YOUR-REPO-NAME>.git

# Push source code to GitHub
git push -u origin main
```

---

## 📂 Project Architecture

```
facelook/
├── android/                 # Native Android Capacitor wrapper (Gradle, AndroidManifest)
├── public/                  # Static assets, PWA manifest, service worker
├── src/
│   ├── components/          # React UI components (Feed, Reels, Dashboard, Modals)
│   ├── context/             # Authentication & global application state
│   ├── hooks/               # Custom React hooks (monetization, audio, etc.)
│   ├── services/            # Firebase, API, and payment service modules
│   ├── types/               # TypeScript interfaces and data models
│   ├── App.tsx              # Main layout, routing, navigation
│   └── main.tsx             # Application bootstrap
├── capacitor.config.json    # Capacitor Android configuration
├── firebase-blueprint.json  # Firebase database blueprint
├── firestore.rules          # Deployed Firebase security rules
├── package.json             # NPM dependencies & build scripts
├── server.ts                # Express full-stack API server & video streaming
├── tsconfig.json            # TypeScript configuration
└── vite.config.ts           # Vite build configuration
```

---

## 🔒 Security Note
- Secrets and payment merchant keys should never be committed to public repositories.
- Use `.env` for local sensitive values.
- Firestore security rules are strictly enforced in `firestore.rules`.
