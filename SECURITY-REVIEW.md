# Bunk Hours — security and product review

**Historical baseline.** Its four confirmed findings have since been fixed and covered by security.test.mjs. See SECURITY-AUDIT.md for the current hardening results, evidence and remaining deployment prerequisites. The old disposable failure probes were removed after their behavior was turned into passing regression checks.

Review date: 28 November 2026. Scope: local application source, disposable in-memory API probes, and the existing seven automated checks. No production deployment, real Google login, real inbox delivery, penetration test, or infrastructure audit was performed. Application behavior was not changed during this review.

## Assessment

Promising competition demo and private pilot; not ready for an unrestricted public rollout. The illustrated campus, personal scrapbook, and permanent parties form a distinctive product. The current story engine is a finite authored catalogue with preference matching, a six-chapter category pattern, and small choice-based branches. It is not an open-ended AI story engine or a validated personality model.

## Confirmed findings

### P2 — Keepsake deletion leaves its contents readable in the saved run

Location: backend.mjs, DELETE /api/entries/:id, and runView.

The endpoint deletes only the entries row. The completed run still contains its history and result, and its owner can retrieve the supposedly deleted memory through GET /api/runs/:id. The UI says the deletion cannot be undone, which misrepresents retention. This probe did not reveal another user's data; the issue is incomplete deletion and retention transparency.

Evidence: a disposable memory was completed, its entry deleted, and the body was still returned by the run endpoint. See audit-probes.mjs.

Recommendation: define whether the action deletes the memory or only removes a scrapbook card. For full deletion, erase/redact corresponding private run content and avoid copying it into later responses. Explain that an explicitly sent gift belongs to another recipient and cannot be silently erased from their account.

### P2 — Unauthenticated attempts can exhaust a victim's login quota

Location: backend.mjs, shared auth-email quota in signup/login.

The quota is keyed by the email address without the requester's IP. A different IP can spend the remaining quota with incorrect passwords; the account owner's correct password then receives 429. The effect lasts for the quota window; it is a temporary denial of access, not an account takeover.

Evidence: reproduced with two simulated IPs and a fresh in-memory account. See audit-probes.mjs.

Recommendation: design progressive, abuse-resistant throttling that protects password guessing without allowing a simple hard lockout of a targeted account. Also verify how client IPs are supplied by the real deployment proxy: the current code uses socket.remoteAddress, so a shared proxy could make many legitimate users share an IP quota. Do not trust arbitrary forwarded headers as a quick fix.

### P2 — Password hashing parameters need strengthening before public launch

Location: backend.mjs, passwordHash/passwordMatches.

Passwords have random salts and are hashed with scrypt, which is a good foundation. The implementation uses Node's defaults N=16384, r=8, p=1. OWASP's listed alternative at N=16384/r=8 uses p=5; the current work factor is lower. This is offline-cracking hardening for a possible database compromise, not evidence of a compromised password.

Recommendation: benchmark an explicit supported work factor on the actual host, encode algorithm and parameters in new hashes, and upgrade old hashes after successful login. Keep concurrency and memory limits in mind.

Sources: [Node scrypt defaults](https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback), [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt).

### P2 reliability — A legacy leave action can break resuming a personal chapter

Location: backend.mjs, POST /api/runs/:id/leave; journey.mjs, chapter start.

The leave action accepts a solo chapter run. Leaving deletes its sole member and the run; the chapter_runs row remains with a null run_id. Starting that chapter again tries to insert a duplicate assignment and returns 500. The current solo UI does not expose the leave button, so this requires an API call or another client using the legacy endpoint. It does not grant access to someone else's quest.

Recommendation: restrict the leave action to legacy shared rooms and make chapter assignment recreation handle a null run_id safely.

Evidence: reproduced with a disposable personal chapter. See audit-probes.mjs.

## Launch gaps, separate from confirmed exploits

- Email sender and Google credentials are not configured; real delivery and provider behavior remain untested. The missing email sender is correctly disclosed in the UI.
- Account email ownership is not verified. A username is a pseudonym, not proof of identity; age bands are self-reported, not verified age or eligibility controls.
- Possession of a party code currently grants immediate membership. Creator approval, blocking/reporting, and an abuse-handling process would improve a wider school/student rollout. No public chat/discovery is present, which reduces the current exposure.
- Account export/deletion, documented retention, automated backups, and a restore test are missing. Memories/capsules are not end-to-end encrypted; the database contains their plaintext.
- Production HTTPS, Secure cookies, proxy-aware rate limits, security headers under Embarko, and resource limits need live verification. No hosting security claims are inferred from local tests.

## Controls that held in the checks performed

- Cross-account private run access was denied; party membership gates private timelines.
- Public party views returned usernames without private personal names, emails, age bands, introduction answers, or another player's private history.
- CSRF/origin checks rejected the tested mutations.
- Reset tokens expire, are one-use, are stored as hashes, and revoke existing sessions after reset. Tests used a fake mail transport. Queued email payloads are encrypted separately from the reset hashes.
- Capsules omitted their contents before unlock in the tested APIs.
- SQL uses bound parameters; reviewed client output paths escape user content. No obvious SQL-injection or stored-script-injection path was identified by source inspection. This is not a claim that exhaustive injection testing was completed.

## Product feedback and recommended order

1. Resolve the four confirmed issues above, configure mail/Google, and verify the production deployment before inviting a broad audience.
2. Give parties a way to continue without permanently waiting for an inactive member. Currently every active member must finish/pass, leave, or be removed. Consider participation per chapter and catch-up play rather than pressuring people or making friends remove each other.
3. Make chapter consequences carry further forward. The six-stage structure and generic transition text currently provide a theme rather than a deeply connected plot.
4. Expand variety after a short student playtest. Two quick choices can award a keepsake without producing much creative expression. Optional short contributions and distinctive, personal final cards would create more payoff without demanding proof, public posts, or photos of strangers.
5. Use representative feedback rather than assuming a single "Gen Z" preference. Try a few school-age and college-age users and observe what they finish, find confusing, and want to share voluntarily.

The original findings above record the pre-hardening state. Run `npm test` for the current functional/security regression checks and `npm run audit:local` for the workspace/Git secret-pattern scan.
