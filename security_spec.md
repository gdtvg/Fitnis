# FORM Firestore Security Specification

## 1. Data Invariants
1. All personal fitness, body measurement, nutrition, hydration, supplement, plan, and chat data under `/users/{userId}` are strictly private to `request.auth.uid == userId`.
2. Unauthenticated requests are denied everywhere by default.
3. No client may read or list another user's `/users/{userId}` document or any subcollection under it.
4. No client may spoof `uid` or `fromUid` fields or mutate immutable `uid`/`createdAt` fields after creation.
5. `xp` cannot be arbitrarily incremented from the client profile document; server-verified or strictly bounded updates prevent free client XP inflation.
6. Friend requests require `fromUid == request.auth.uid` on creation and may only be read by `fromUid` or `toUid`, and transitioned (`pending -> accepted | declined | blocked`) by `toUid`.
7. Document IDs must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
8. String fields have explicit `.size()` bounds and server timestamps (`request.time`) are enforced on `createdAt`/`updatedAt`.

## 2. The "Dirty Dozen" Attack Payloads (must return PERMISSION_DENIED)
1. Cross-user read of `/users/userB/workouts/w1` as `userA`.
2. Cross-user list of `/users/userB/nutritionLogs` as `userA`.
3. Spoofed `uid` on create: `/users/userA/workouts/w1` with `{ uid: "userB", ... }`.
4. Shadow field injection on create: `/users/userA/nutritionLogs/n1` with `{ ..., isAdmin: true }`.
5. Client-manipulated timestamp on create: `createdAt` set to `"2099-01-01T00:00:00Z"` instead of `request.time`.
6. Arbitrary XP overwrite on update: `/users/userA` updating `xp` from `100` to `999999`.
7. Oversized ID poisoning: `/users/userA/workouts/<200-char-id>`.
8. Oversized string payload: `notes` with `5000` chars (exceeds `1000` limit).
9. Unauthorized friend request creation with `fromUid != request.auth.uid`.
10. Third-party read of `/friendRequests/req1` where caller is neither `fromUid` nor `toUid`.
11. Self-acceptance of outgoing friend request: `fromUid` changing `status` from `pending` to `accepted`.
12. Terminal state mutation: updating a `workout` after `status == 'completed'` to alter `status` back to `in_progress` without valid owner action.
