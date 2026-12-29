# LearnSpace Firestore Security Specification

## 1. Data Invariants
1. **Strict User Isolation**: A user may only read, create, update, or delete their own `/users/{userId}` document and subcollection documents under `/users/{userId}/courses/{courseId}`.
2. **Verified Account Mandate**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Master Gate Relational Sync**: Every course operation under `/users/{userId}/courses/{courseId}` verifies that the parent `/users/{userId}` document exists and its `ownerId` matches `request.auth.uid`.
4. **Immutable Ownership & Temporal Integrity**: `ownerId` and `createdAt` can never change after creation; `createdAt` must equal `request.time` on create and `updatedAt` must equal `request.time` on both create and update.
5. **Bounded Payload & Type Guards**: Every string field enforces strict `.size()` caps, every ID matches `^[a-zA-Z0-9_\-]+$`, and every array field enforces a maximum length plus first-element type validation.
6. **Zero Shadow Fields**: Document creation enforces `keys().hasAll(...) && keys().hasOnly(...)`; updates use named action branches with `affectedKeys().hasOnly(...)`.

## 2. The Dirty Dozen Adversarial Payloads
1. **Cross-User Profile Read**: User B attempts `get` on `/users/userA`. Expected: `PERMISSION_DENIED`.
2. **User Collection Enumeration**: Any user attempts `list` on `/users`. Expected: `PERMISSION_DENIED`.
3. **Identity Spoofing on Course Create**: User A attempts to create `/users/userA/courses/c1` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection on Create**: User A creates a course including an undeclared key `isAdmin: true`. Expected: `PERMISSION_DENIED`.
5. **Shadow Field Injection on Update**: User A updates checklist tasks while sneaking in `role: "superadmin"`. Expected: `PERMISSION_DENIED`.
6. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create a course. Expected: `PERMISSION_DENIED`.
7. **Client Timestamp Forgery**: User A creates a course with a backdated `createdAt` instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
8. **Immutable Field Tampering**: User A updates a course attempting to mutate `createdAt` or `ownerId`. Expected: `PERMISSION_DENIED`.
9. **ID Poisoning Attack**: User A attempts to write to `/users/userA/courses/../../other` or a 200-char ID. Expected: `PERMISSION_DENIED`.
10. **String Oversize DoW Attack**: User A submits a course `title` exceeding 160 characters. Expected: `PERMISSION_DENIED`.
11. **Array Type Poisoning**: User A submits `tasks: ["not-a-map"]` instead of structured map objects. Expected: `PERMISSION_DENIED`.
12. **Orphan Course Without Parent Profile**: User A attempts to create a course before `/users/userA` exists. Expected: `PERMISSION_DENIED`.
