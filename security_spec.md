# Security Specification & Payload-First Verification

## Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`surahProgress`, `practiceSessions`) is strictly owned by `userId == request.auth.uid` with `request.auth.token.email_verified == true`.
2. Subcollection documents (`surahProgress`, `practiceSessions`) cannot exist orphaned without a parent `/users/{userId}` profile document (`exists` or `existsAfter` in the same batch).
3. All `ownerId` and `createdAt` fields are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. All IDs (`userId`, `surahId`, `sessionId`, `ownerId`) match strict alphanumeric/dash/underscore patterns and bounded lengths (max 128 chars).
5. All strings, integers, and enums strictly enforce bounded ranges matching `firebase-blueprint.json`.

## Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated read/write** to `/users/uid1`: must return `PERMISSION_DENIED`.
2. **Unverified email (`email_verified: false`)** write to `/users/uid1`: must return `PERMISSION_DENIED`.
3. **Cross-user read (`get`/`list`)** by `uid2` on `/users/uid1/surahProgress`: must return `PERMISSION_DENIED`.
4. **Identity spoofing** creating `/users/uid1` with `ownerId: "uid2"`: must return `PERMISSION_DENIED`.
5. **Shadow field injection** creating `/users/uid1` with extra `isAdmin: true`: must return `PERMISSION_DENIED`.
6. **Resource poisoning** creating a doc with a 500-char ID or 3000-char `summary`: must return `PERMISSION_DENIED`.
7. **Orphaned subcollection write** creating `/users/uid1/surahProgress/surah_1` before `/users/uid1` exists: must return `PERMISSION_DENIED`.
8. **Immutable field tampering** updating `ownerId` or `createdAt` on `/users/uid1/surahProgress/surah_1`: must return `PERMISSION_DENIED`.
9. **Client timestamp forgery** sending a past client `Date` for `createdAt` or `updatedAt`: must return `PERMISSION_DENIED`.
10. **Out-of-range integer tampering** setting `surahNumber: 200` or `bestAccuracy: 150` or `grade: 12`: must return `PERMISSION_DENIED`.
11. **Invalid enum tampering** setting `gender: "robot"` or `method: "unknown"`: must return `PERMISSION_DENIED`.
12. **Unscoped list query** attempting `list` on `/users/{userId}/surahProgress` without `ownerId == request.auth.uid`: must return `PERMISSION_DENIED`.
