# Bunk Hours — hardening audit

Date: 28 November 2026. Scope: local source, full functional/security test suite, pattern-based workspace/Git secret scan, npm dependency metadata audit, allowlisted release package, and browser tests against the running local app. Production hosting, real Google authentication, real email delivery, operating-system ACLs, backup storage and distributed denial-of-service resistance are outside the verified scope.

## Result

The four findings from SECURITY-REVIEW.md have been addressed. Sixteen automated test cases pass. Browser checks covered stored XSS text, cross-account access, deletion, file exposure, CORS, security headers, account creation and onboarding. No security certificate or zero-vulnerability guarantee is implied.

## Requested controls and implementation

| Request | Result |
| --- | --- |
| Hide API keys and environment values | Provider credentials remain server-only. Environment files, key files, databases and logs are ignored by Git and excluded from release packaging. No configuration-dump API exists. Public feature-enabled flags contain no secrets. |
| Hide/protect admin routes | No admin routes or administrator account exist. Party creator permissions are checked on the server. Knowing or changing endpoint names does not grant access. |
| Proper authentication | Salted, versioned scrypt hashes; opaque hashed session tokens; HttpOnly/SameSite cookies; Secure cookies on HTTPS; session limits; CSRF and exact-origin checks; password reset session revocation. |
| Correct user access | Private data is scoped to the authenticated account. Party membership and creator permissions are enforced for reads and mutations. Forged owner IDs/roles do not change privileges. |
| Sanitize forms / protect XSS | Plain-text validation, Unicode normalization, size bounds, rejection of unsafe control characters, contextual HTML/XML output escaping, and a strict CSP. Legitimate characters are preserved rather than silently stripping prose. |
| Rate limiting | Request/read/write quotas; source-IP and source-IP/email login limits; bounded password-hashing concurrency; token-check limits; reset/verification limits and Retry-After responses. A different IP can no longer exhaust a victim's email-only quota. |
| Secure endpoints / CORS | JSON content/type and body-size checks; fixed supported methods; same-origin mutations and CSRF checks; foreign Origin requests rejected; no wildcard CORS or cross-origin credential grant. |
| Proxy safety | Forwarded IP headers are ignored unless the direct peer is in an explicit exact-IP allowlist. The last untrusted hop is used, not the leftmost client-supplied value. |
| Security headers | CSP, frame denial, nosniff, no-referrer, same-origin opener/resource policies, restricted browser permissions and no-store. HTTPS adds HSTS. |
| Disable debug | No debug/inspector flag in the app start command, no debug/admin routes, no response stack traces or SQL error details, and no provider-secret/token logging. Server-side failure messages are deliberately generic. |
| Update dependencies | No third-party npm dependencies. A lockfile is present; npm metadata audit reports zero vulnerabilities. Runtime engine ranges permit supported Node 24/26 LTS major versions. Use a current patched LTS build in production; npm audit does not audit the Node executable. |
| Remove unneeded content / exposed files | Removed the obsolete campus SVG, edit script and old failure probes. HTTP serves only explicitly named public assets. The release package contains only 18 application inputs; documentation, tests, screenshots, environment/data/key/Git files are excluded. |
| Secure database | Bound SQL parameters, foreign-key constraints, private directory/file creation on POSIX, restrictive process umask, secure_delete and WAL checkpointing after migration. Private entry bodies, saved run state and pending vote answers use authenticated AES-256-GCM encryption bound to their row context. |
| Password hashing | New format records scrypt N=16384, r=8, p=5 with random 16-byte salts and constant-time comparisons. Old salt:hash records are upgraded after successful login. Hash concurrency is capped to limit memory pressure. |
| Check Git for secrets | Pattern scan found no high-confidence matches. This repository currently has zero commits and zero tracked files, so there is no historical content to inspect. Ignore rules were checked for environment, database and encryption-key paths. No secret values are printed or transmitted by the scanner. |

## Confirmed findings now closed

1. **Keepsake deletion:** private run history is redacted and its private stored content cleared when the matching entry is deleted. Shared-room copies are hidden from the deleting user's run view; copies deliberately shared with other people are not silently erased from their accounts. The confirmation explains this boundary.
2. **Targeted login lockout:** email-only quota was replaced with IP/email quotas. A separate-IP owner can still log in after incorrect attempts from another IP. Generic global/IP resource limits still apply.
3. **Password work factor:** explicit stronger, versioned scrypt parameters replaced defaults, including legacy-hash upgrades and protection against a password-change/login race.
4. **Broken personal chapter:** legacy leave actions are restricted to shared rooms. A pre-existing null chapter assignment can be recreated safely.

## Additional hardening

- Production signup returns the same generic accepted response for a fresh eligible email and an existing email when a fresh public username is used. It does not return account data or log in the new account automatically. Public username conflicts remain visible by design.
- In production (or with an HTTPS app origin), email verification is required for social features. Verification links are purpose-bound, one-use and expire after 24 hours. Reset links cannot be reused as verification links. Verified Google identities satisfy this requirement.
- Email registration refuses to proceed in production if no verification sender is configured. Local development retains immediate sign-up so the unconfigured local preview remains usable. This exception must not be used for public hosting.
- Existing encrypted content is authenticated on startup. A wrong key fails startup without rewriting saved content. Legacy plaintext content migrates inside a transaction; tests cover restart persistence and rejection of a wrong key.
- Private account metadata such as email addresses is still stored in ordinary SQLite columns. Application content encryption is not whole-volume encryption or end-to-end encryption. Server operators holding the key can decrypt content.

## Verification evidence

- `npm test`: 16 passing test cases, including authentication, Google signed fixtures, reset/verification separation, ownership, party progression, deletion, throttle isolation, migration, encryption tampering, headers, exposed-file probes and CORS.
- `npm run audit:local`: workspace text and all reachable Git commits scanned; zero high-confidence matches. The scanner uses explicit patterns and is not equivalent to an independent professional secrets audit.
- `npm audit --offline --omit=dev --json`: zero package vulnerabilities; zero third-party dependency packages.
- `npm run package:release`: 18 allowlisted application files; no runtime secrets, user data or developer artifacts included.
- Browser checks used disposable isolated accounts: modern sign-up/onboarding worked under CSP; a stored `<img ... onerror=...>` party name rendered literally; another account received 404 for a private run; deletion removed the test memory from its run API; hidden file paths returned 404; a foreign Origin received 403 without a CORS grant.
- Existing functional coverage includes responsive layouts and party progression. No claim of exhaustive fuzzing, load testing or real-provider verification is made.

## Production prerequisites and remaining risks

1. Configure the real verified email sender and Google OAuth client through server environment secrets. Confirm real inbox delivery, callback URLs, revocation and provider failure handling.
2. Verify actual deployed HTTPS, cookies, reverse-proxy IP behavior and response headers. Embarko's documented platform CSP replaces an app-provided CSP, so the local strict policy must not be assumed to survive deployment unchanged. Confirm an equally restrictive deployed policy or resolve the hosting limitation before claiming equivalent protection.
3. Prefer `DATA_ENCRYPTION_KEY` in a deployment secret store. The local fallback creates `DATA_DIR/bunk-hours.data-key` with private POSIX permissions. Keep keys separate from database backups and preserve the original key: losing it makes encrypted content unreadable. Rotation requires a deliberate re-encryption migration; do not simply replace the key.
4. Verify Windows/deployed OS ACLs, backups and a restore exercise. Private file modes are not a guarantee about Windows ACLs or full-host compromise. No external backup destination was provisioned.
5. Account export/deletion and school-community approval/block/report features remain product/privacy follow-up work. Party codes are private invitations, not identity verification; age bands are self-reported.
6. Production scale limits and edge-level abuse protection still need deployment-specific testing. Local rate limits are not a distributed-DDoS guarantee.

## References

- [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt)
- [OWASP browser headers](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html)
- [Node supported releases](https://nodejs.org/en/about/previous-releases)
- [Embarko deployment requirements and platform CSP](https://embarko.ai/docs/deploy)
