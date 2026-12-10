# ZUNE ACTS — Phase 1 Security Audit
Audit date: 2026-12-09
Status: Read-only review. No production or Supabase changes made.

## Scope
Seller dashboard service guard, API client, Seller Portal login/setup Edge Function, seller-facing pages, Supabase migration inventory and GitHub Actions.

## Findings and recommendations

### P1 — Harden public Seller Portal authentication rate limiting
The deployed Seller Portal authentication endpoint has verify_jwt=false by design because store-name lookup, OTP verification and Seller login begin before a user session exists. The reviewed flow uses owner-email verification, OTP, bcrypt password hashes and a database-backed rate limiter.

The IP component currently prefers x-forwarded-for before cf-connecting-ip. Forwarded headers can be client-controlled in some deployment paths.

Remediation: use the trusted edge-provided client IP first; treat forwarded IP only as a sanitized fallback when the hosting layer guarantees it. Keep store-name/action rate limits and fail-closed behavior. Add tests for spoofed headers, OTP replay, repeated password failures and store-name enumeration.

### P1 — Preserve seller identity and ownership checks
All Seller data operations must continue to derive the owner from the verified session and current approved seller identity, never from a client-supplied owner ID. Keep the Seller service guard and database row ownership checks in place.

### P2 — Complete live-data authorization tests
Add integration coverage proving one seller cannot read or mutate another seller's products, orders, inventory, payout methods, messages or store settings. Verify suspended/removed sellers and revoked sessions are denied.

### P2 — CI least privilege
The seller-dashboard-checks workflow should declare minimal token permissions (contents: read), like the primary validation workflow. Pin third-party actions to reviewed SHAs where practical.

### Positive controls observed
- Public login endpoint has explicit OTP and password authentication paths.
- Rate limiting is backed by a database RPC and fails closed on RPC error.
- Seller password hashes use bcrypt.
- Browser code uses the Supabase publishable key, not a service-role key.

## Required validation before merge/deployment
1. Run seller route, syntax and auth regression tests.
2. Test OTP setup/reset, login, password upgrade, lockout and session refresh.
3. Test seller A versus seller B data isolation.
4. Verify Admin access remains supported without introducing a separate Admin login option.

No SQL was applied, no Edge Function was deployed, and no production data was changed during this audit.