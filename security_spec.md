# Security Specification: FACELOOK Security Architecture

## 1. Data Invariants

1. **Identity Integrity**: A user may only create or edit their own profile document (`/users/{userId}`) where `userId == request.auth.uid`. A user cannot overwrite another user's identity or profile.
2. **Post Authorship**: A post can only be created by an authenticated user whose `request.auth.uid == incoming().authorId`. `authorId` is strictly immutable on update.
3. **Delete Authorization**: A post, story, reel, or comment can only be deleted by its original author.
4. **Reactions**: A user can only write a reaction document (`/posts/{postId}/likes/{userId}`) matching their own `request.auth.uid`.
5. **Comments**: Comments must have `incoming().authorId == request.auth.uid` and can only be created by authenticated users.
6. **Messaging Privacy**: Only users who are participants (`request.auth.uid in resource.data.participantIds`) can read or post messages inside `/conversations/{convId}` and its subcollection `/messages/{messageId}`.
7. **Reels & Stories**: Video reels and stories must validate author identity and media URLs.
8. **Friend Requests & Friendship**: Friend records can only be updated/deleted by the owner of the user profile document or recipient.
9. **Notifications**: Users can only query notifications where `recipientId == request.auth.uid`.
10. **ID Sanitization**: All document IDs and route path params must satisfy `isValidId` (`size <= 128`, regex `^[a-zA-Z0-9_\\-]+$`).

---

## 2. The "Dirty Dozen" Payloads

1. **Spoofed Author ID on Post Creation**: An attacker submits a new post payload with `authorId: "victim_123"` while authenticated as `attacker_456`.
   - *Expected Result*: `PERMISSION_DENIED`
2. **Ghost Fields Injection**: An attacker submits an update containing unauthorized shadow fields like `isAdmin: true` or `verifiedBadge: true`.
   - *Expected Result*: `PERMISSION_DENIED`
3. **ID Poisoning Attack**: An attacker creates a document with a 2000-character malicious path ID containing SQL/XSS tokens `../../root`.
   - *Expected Result*: `PERMISSION_DENIED` (fails `isValidId`)
4. **Post Author Hijack**: An attacker attempts an update modifying `authorId` to transfer post ownership.
   - *Expected Result*: `PERMISSION_DENIED` (authorId is immutable)
5. **Private Conversation Snooping**: Attacker attempts to list `/conversations` without being a participant.
   - *Expected Result*: `PERMISSION_DENIED`
6. **Unauthenticated Write**: An unauthenticated request attempts to create a post or reaction.
   - *Expected Result*: `PERMISSION_DENIED`
7. **Oversized Payload (Denial of Wallet)**: An attacker sends a post with 20MB of text exceeding maximum limits.
   - *Expected Result*: `PERMISSION_DENIED` (fails `content.size() <= 5000`)
8. **Unauthorized Message Injection**: A non-participant tries to write a message into `/conversations/secret_room/messages/msg1`.
   - *Expected Result*: `PERMISSION_DENIED`
9. **Fake Reaction by Impersonator**: An attacker writes `/posts/p1/likes/victim_123` with their own auth token.
   - *Expected Result*: `PERMISSION_DENIED` (userId path mismatch)
10. **Notification Hijack**: Attacker queries `/notifications` where `recipientId != request.auth.uid`.
    - *Expected Result*: `PERMISSION_DENIED`
11. **Malicious Reaction Type**: Attacker sends reactionType `nuke_server` instead of enum (`like`, `love`, etc.).
    - *Expected Result*: `PERMISSION_DENIED`
12. **Comment Impersonation**: Attacker creates a comment where `authorId != request.auth.uid`.
    - *Expected Result*: `PERMISSION_DENIED`

---

## 3. Test Runner Invariant Checks
All 12 payload scenarios are verified through unit and integration testing where any attempted bypass is rejected with `PERMISSION_DENIED`.
