# Security Specification — Seeva Buddy

## Data Invariants
1. All writes require an authenticated, email-verified user (`request.auth != null && request.auth.token.email_verified == true`).
2. User PII (`email`) is isolated in `/users/{userId}/private/{docId}` readable/writable only by the owner or verified admin.
3. Users cannot self-assign `Hospital Administrator` role or tamper with another user's `ownerId`.
4. All patients, assessments, referrals, referral events, and audit logs strictly enforce `ownerId == request.auth.uid` (or verified admin) on reads, lists, and writes.
5. `auditLogs` and `referrals/{referralId}/events/{eventId}` are append-only immutable records (`allow update, delete: if false`).
6. Every document creation validates `createdAt == request.time` and every update validates `updatedAt == request.time` while keeping `ownerId` and `createdAt` immutable.
7. Completed referrals (`status == 'Assessment completed'`) are locked against non-admin updates.

## Dirty Dozen Adversarial Payloads
1. Unauthenticated read on `/patients/pat-1` -> DENIED
2. Unverified email (`email_verified: false`) attempting admin spoofing -> DENIED
3. Shadow field injection (`{ ...validPatient, isVerified: true }`) -> DENIED
4. Self-privilege escalation (`{ ...validUser, role: 'Hospital Administrator' }`) -> DENIED
5. Cross-tenant `ownerId` spoofing (`ownerId: 'victim-uid'`) -> DENIED
6. Oversized ID poisoning (`patientId` > 128 chars or invalid chars) -> DENIED
7. Oversized string payload (`originalTranscript` > 4000 chars) -> DENIED
8. Non-owner reading `/users/victim/private/info` -> DENIED
9. Forged client timestamp (`createdAt: '2020-01-01'`) instead of `request.time` -> DENIED
10. Updating immutable `ownerId` or `createdAt` on `/assessments/{id}` -> DENIED
11. Mutating or deleting immutable `/auditLogs/{id}` -> DENIED
12. Mutating a terminal-state referral (`status == 'Assessment completed'`) as non-admin -> DENIED
