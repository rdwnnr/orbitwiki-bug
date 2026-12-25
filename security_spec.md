# Security Spec — OrbitWiki Bugis (Points, Admin Review & Rewards)

## 1. Data Invariants
- Bootstrapped Admin is strictly `riduvannur@gmail.com` with `email_verified == true` (plus optional `/admins/{uid}` docs).
- PII (`email`) is strictly isolated in `/users/{userId}/private/info` and readable only by the owner or Admin.
- Public `/users/{userId}` holds only `displayName`, `photoUrl`, `role`, `approvedPoints`, `approvedCount`, and timestamps. Regular users cannot self-assign `role: "admin"` or inflate `approvedPoints`/`approvedCount`.
- Every `/submissions/{submissionId}` created by a regular user MUST have `userId == request.auth.uid`, `status == "pending"`, `awardedPoints == 0`, `reviewNote == ""`, `reviewedBy == ""`, and server timestamps `request.time`.
- Only Admin can transition a submission from `pending` to `approved` or `rejected` and award `0..30` points.
- Once a submission reaches terminal status (`approved` or `rejected`), regular users cannot edit or delete it; only Admin may correct it.
- `/campaigns/{campaignId}` and `/settings/station` are publicly readable so visitors see the active T-shirt reward period and station logo, and writable strictly by Admin.
- All IDs match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), and every string/number field has explicit type and size bounds.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Admin Escalation**: User creates `/users/u1` with `{ role: "admin", ... }`.
2. **Self-Point Inflation on Create**: User creates `/users/u1` with `{ approvedPoints: 2211, approvedCount: 100 }`.
3. **Self-Point Inflation on Update**: User updates `/users/u1` changing `approvedPoints` from `0` to `2211`.
4. **Email Spoofing**: Caller with `email: "riduvannur@gmail.com"` and `email_verified: false` tries to approve a submission.
5. **PII Cross-Read**: User `u2` reads `/users/u1/private/info`.
6. **Submission Identity Spoofing**: User `u1` creates `/submissions/s1` with `{ userId: "u2" }`.
7. **Submission Pre-Approval**: User `u1` creates `/submissions/s1` with `{ status: "approved", awardedPoints: 20 }`.
8. **Shadow Ghost Field**: User `u1` creates `/submissions/s1` with extra field `{ isVerified: true }`.
9. **User Approving Own Submission**: User `u1` updates `/submissions/s1` changing `status` to `"approved"`.
10. **Blanket List Scrape**: User `u1` runs unscoped `list` query on `/submissions` without `where('userId', '==', 'u1')`.
11. **Non-Admin Campaign Tamper**: User `u1` updates `/campaigns/active` changing `targetPoints` to `1`.
12. **Resource Poisoning / Invalid ID**: User writes `/submissions/bad$id!...` or sets `translatedText` > 2000 chars or fake client timestamp `createdAt`.
