# VeloHub Firestore Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` strictly belongs to the verified Firebase user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. Users can never list `/users` (`allow list: if false`) and can never read, create, update, or delete another user's `/users/{otherUid}` document (isolating PII such as `email`).
3. Incoming `uid` must match `request.auth.uid` on create and remain immutable on update.
4. `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on both create and update.
5. Nested `preferences` and `progress` maps enforce strict key allowlists, string length caps, and bounded array lengths (`<= 200` favorites, `<= 60` recents).

## 2. Dirty Dozen Attack Vectors (Must All Yield PERMISSION_DENIED)
1. Unauthenticated `get` on `/users/uid1`
2. Unauthenticated `create` on `/users/uid1`
3. Authenticated user `uid2` attempting `get` on `/users/uid1` (cross-user PII read)
4. Authenticated user `uid1` attempting `list` on `/users` (collection scraping)
5. Authenticated user `uid1` with `email_verified: false` attempting `create` (spoofed/unverified email)
6. Authenticated user `uid1` creating `/users/uid1` with `uid: "uid2"` (identity spoofing)
7. Authenticated user `uid1` creating `/users/uid1` with extra ghost field `isAdmin: true` (shadow field injection)
8. Authenticated user `uid1` creating `/users/uid1` with forged `createdAt` timestamp not equal to `request.time`
9. Authenticated user `uid1` updating `createdAt` or `uid` (immortal field tampering)
10. Authenticated user `uid1` injecting 10,000-character string into `displayName` or `customCloakTitle` (resource exhaustion)
11. Authenticated user `uid1` injecting oversized array (`> 200` items) into `progress.favorites`
12. Authenticated user `uid1` creating invalid document ID (`/users/bad$id` failing `isValidId`)
