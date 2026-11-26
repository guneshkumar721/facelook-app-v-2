# FaceLook External Services Configuration & Deployment Guide

This document provides exact, production-grade instructions for provisioning, configuring, and verifying the external services that power FaceLook's independent infrastructure.

---

## 1. Firebase Authentication & Cloud Firestore

FaceLook is integrated with Google Cloud Firestore and Firebase Authentication.

- **Firebase Project ID:** `industrial-spanner-qvxch`
- **Firestore Database ID:** `ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169`
- **Storage Bucket:** `industrial-spanner-qvxch.firebasestorage.app`
- **Configuration File:** `firebase-applet-config.json` (do not hand-edit)
- **Security Rules:** `firestore.rules` (deployed to project via Firebase Rules deployment)

### Server-Side Auth Verification & Admin Setup:
- The Express server enforces `Authorization: Bearer <firebaseIdToken>` on all protected routes (`/api/upload`, `/api/calls/turn-credentials`, `/api/live/*`, `/api/payments/*`, `/api/gemini/*`).
- When `FIREBASE_SERVICE_ACCOUNT_JSON` or `GOOGLE_APPLICATION_CREDENTIALS` is configured, tokens are verified via Firebase Admin SDK; otherwise, tokens are verified against Google Identity Toolkit (`accounts:lookup`) using `firebase-applet-config.json`.
```env
# Optional Firebase Admin credentials (for live server-side Firestore cleanup/admin)
GOOGLE_APPLICATION_CREDENTIALS="./serviceAccountKey.json"
FIREBASE_SERVICE_ACCOUNT_JSON=""
FIREBASE_PROJECT_ID="industrial-spanner-qvxch"
FIRESTORE_DATABASE_ID="ai-studio-75504d44-892a-4eea-8b16-9243d3b4d169"
LIVE_BROADCAST_CLEANUP_SECRET="your_live_cleanup_cron_secret"
```

---

## 2. Cloudflare R2 Persistent Media Storage

Cloudflare R2 provides S3-compatible object storage for persistent user photos, short reels, story clips, and AI-generated media. Without R2 credentials, the server falls back to local disk persistence under `/public/uploads/`.

### Setup Instructions:
1. Log in to the [Cloudflare Dashboard](https://dash.cloudflare.com) and navigate to **R2 Storage**.
2. Create a bucket (e.g., `facelook-media`) and configure a Custom Domain or managed `r2.dev` public URL.
3. Generate an R2 API Token with **Object Read & Write** permissions for the bucket.
4. Configure environment variables:
   ```env
   R2_ACCOUNT_ID="your_cloudflare_account_id"
   R2_BUCKET_NAME="facelook-media"
   R2_ACCESS_KEY_ID="your_r2_access_key_id"
   R2_SECRET_ACCESS_KEY="your_r2_secret_access_key"
   R2_PUBLIC_URL="https://media.facelook.app"
   ```
5. Verify active storage status:
   ```bash
   curl -s https://your-facelook-domain.com/api/storage/status
   ```

---

## 3. FaceLook Live Streaming (LiveKit Cloud or Self-Hosted)

FaceLook separates Live Studio (`LiveStudio.tsx`) and live viewing (`LiveViewer.tsx`) from regular uploads, powered by `livekit-server-sdk` and `livekit-client`. Without LiveKit credentials, `/api/live/token` honestly returns HTTP `503` (never mock tokens).

### Option A: LiveKit Cloud
1. Create a project at [LiveKit Cloud](https://cloud.livekit.io).
2. Generate an **API Key** and **API Secret** and copy your WebSocket URL (`wss://...`).
3. Configure environment variables:
   ```env
   LIVEKIT_URL="wss://facelook-xxxx.livekit.cloud"
   VITE_LIVEKIT_URL="wss://facelook-xxxx.livekit.cloud"
   LIVEKIT_API_KEY="your_livekit_api_key"
   LIVEKIT_API_SECRET="your_livekit_api_secret"
   ```

### Option B: Self-Hosted LiveKit Server
```bash
docker run -d --name livekit \
  --restart unless-stopped \
  --net=host \
  -v $PWD/livekit.yaml:/etc/livekit.yaml \
  livekit/livekit-server:latest \
  --config /etc/livekit.yaml
```
Verify live streaming readiness:
```bash
curl -s https://your-facelook-domain.com/api/live/status
```

---

## 4. Voice & Video Calls (WebRTC STUN & Authenticated TURN)

FaceLook Messenger implements 1-on-1 WebRTC signaling (`call_sessions` + `callerCandidates` / `calleeCandidates`).

- **Default STUN Servers:** `stun:stun.l.google.com:19302`, `stun:stun1.l.google.com:19302`, `stun:stun2.l.google.com:19302`.
- **Authenticated TURN Relay (Recommended for Symmetric NAT / Cellular):**
  Deploy Coturn or a managed TURN relay and configure:
  ```env
  TURN_URL="turn:turn.facelook.app:3478"
  TURN_USERNAME="facelook_turn_user"
  TURN_CREDENTIAL="your_turn_password"
  ```
### Automated vs. Physical Two-Device Verification Protocol

- **Automated Verification (Completed in Container):**
  - Two authenticated accounts (`alex@facelook.app` & `sarah@facelook.app`) verified creating `call_sessions`, updating `status` (`calling -> connected -> ended`), enforcing participant-only Firestore rules (`callerId`/`receiverId`/`calleeId`), and guarding `/api/calls/turn-credentials` with Bearer auth (`401` unauthenticated).
- **Physical Two-Device Verification (Required After External Provisioning):**
  1. **Prerequisites:** Configure `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` on the server; optionally configure `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` for LiveKit testing.
  2. **Call Accept/Decline & Media Test:** Sign in as Account A on Device 1 (desktop Chrome) and Account B on Device 2 (Android app/mobile browser on cellular LTE, separate network from Device 1).
     - Device 1 initiates voice and video calls via Messenger -> verify Device 2 automatically opens the incoming call prompt (`CallModal` via `subscribeIncomingCalls`) without requesting camera permissions until **Accept** is clicked.
     - Test **Decline** -> verify Device 1 closes call cleanly (`status: 'declined'`).
     - Test **Accept** -> verify two-way audio + video tracks connect via TURN relay (`RTCPeerConnection.iceConnectionState === 'connected'`), test mute/camera toggle, then test hangup (`status: 'ended'`).
  3. **LiveKit Host & Viewer Test:** Open `Live Studio` on Device 1 (host), start camera preview, click **Go Live**, then open **Live now** (`LiveViewer`) on Device 2, click **Watch**, confirm remote video/audio subscribe and playback, then click **End Live** and confirm broadcast disappears immediately from `/api/live/active`.

---

## 5. Google Gemini AI Studio (`GEMINI_API_KEY`)

Powers AI post composition, trending topic synthesis, multimodal analysis, audio transcription, and AI image/sticker generation (`@google/genai` server-side only).

```env
GEMINI_API_KEY="your_gemini_api_key"
```
All `/api/gemini/*` endpoints require Firebase Bearer authentication and enforce a 30 req/min sliding-window rate limit. Note: Free-tier Gemini API keys return HTTP `429` quota errors on image generation models (`gemini-3.1-flash-lite-image`, `gemini-2.5-flash-image`, `imagen-3.0-generate-002`); when unavailable, responses honestly set `actualAiGenerated: false` and `fallbackUsed: true` with verbatim error diagnostics in `notice`.

---

## 6. Creator Monetization & Payments

FaceLook manages Stars gifts, creator subscriptions, and creator payout reconciliation (5% platform fee / 95% creator share).

- **Signing Secret (Required for Production):**
  ```env
  PAYMENT_SIGNING_SECRET="your_strong_random_signing_secret"
  ```
- **Stripe International:**
  ```env
  STRIPE_SECRET_KEY="sk_live_..."
  STRIPE_WEBHOOK_SECRET="whsec_..."
  VITE_STRIPE_PUBLIC_KEY="pk_live_..."
  ```
  - Live Checkout: When `STRIPE_SECRET_KEY` is configured and non-sandbox mode is selected, `POST /api/payments/stripe/checkout` calls Stripe's live Checkout Sessions API (`https://api.stripe.com/v1/checkout/sessions`).
  - Webhook endpoint: `POST /api/payments/webhook` verifies `stripe-signature` HMAC-SHA256 when `STRIPE_WEBHOOK_SECRET` is configured, rejecting unsigned payloads with HTTP `401`.
- **JazzCash Pakistan:**
  ```env
  JAZZCASH_MERCHANT_ID="your_merchant_id"
  JAZZCASH_PASSWORD="your_password"
  JAZZCASH_INTEGRITY_SALT="your_salt"
  JAZZCASH_SANDBOX="false"
  ```
- **Sandbox Flag:** Set `ENABLE_PAYMENT_SANDBOX="false"` in production so test checkouts cannot execute without live merchant verification.

---

## 7. Android Native APK Build via GitHub Actions

Because this container runtime lacks JDK (`java: not found`), Android SDK (`sdkmanager`), and a connected GitHub remote, Android compilation runs cleanly via `.github/workflows/build-apk.yml`:

1. Extract `facelook-final-production-source.zip` (never include `android/local.properties` or `.env`) and push to your GitHub repository.
2. Open **Actions -> Build FaceLook Android APK** and click **Run workflow** (or push to `main`/`master`).
3. The workflow sets up Node 20 + Java 21 + Android SDK 36 (`compileSdkVersion 36`, `targetSdkVersion 36`, AGP `8.13.0`, Gradle `8.14.3`), runs `npm ci`, `npm run build`, `npx cap sync android`, and `./gradlew assembleDebug --no-daemon --stacktrace`.
4. The workflow copies `app-debug.apk` to `facelook-final-debug.apk`, verifies it with `apksigner verify --verbose` and `aapt2 dump badging`, logs its exact SHA-256 checksum, and uploads the `facelook-final-debug-apk` artifact.
