# FaceLook Live Broadcast Architecture & Setup Guide

This document describes the LiveKit-powered real-time streaming implementation for FaceLook Round 81.

## System Architecture

```
[ Host Client ]  --- WebRTC (Audio/Video Tracks) ---> [ LiveKit Media Server ]
       |                                                      ^
       | HTTP POST /api/live/start                            |
       v                                                      | WebRTC (Subscribe)
[ FaceLook Express API ]                                      |
  - Issues JWT Token via LiveKit Server SDK                   |
  - Manages Active Streams in Firestore & Memory              |
       |                                                      |
       v                                                      |
[ Viewer Client ] --- HTTP POST /api/live/join ---------------+
```

## Security & Secrets
1. `LIVEKIT_URL`: Cloud or self-hosted LiveKit WebRTC endpoint (e.g. `wss://livekit.example.com`).
2. `LIVEKIT_API_KEY`: API key for token generation.
3. `LIVEKIT_API_SECRET`: Server-side secret key (never exposed in client code).
4. `LIVEKIT_CLEANUP_SECRET`: Secret header guard for `/api/live/cleanup` cron job.

## Reconnect & Resilience Lifecycle
- **Host**: Listens for `RoomEvent.Reconnecting` and `RoomEvent.Reconnected`. If disconnected unexpectedly, triggers `/api/live/end` cleanup and releases local media tracks.
- **Viewer**: Subscribes to published remote audio and video tracks, handles network reconnection without crashing, and detaches tracks on stream end.
- **Android**: Configured with WebRTC permissions in `android/app/src/main/AndroidManifest.xml` (`CAMERA`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, `ACCESS_NETWORK_STATE`, `INTERNET`).

## Verification Standard
End-to-end streaming is not declared production-ready until verified on real separate physical host and viewer devices.
