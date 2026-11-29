## Current change: username accounts

Username/password signup and cross-device login are implemented without requiring Google or mail. Age bands remain private and server-enforced. Google is removed from account screens. All 19 tests pass. Uploaded to Embarko on 29 November 2026. Public API advertises username registration; live signup and login screens verified. Client URL is versioned to bypass the previous cached screen.

## 29 November 2026 — pending live update

- Implemented automatic device dark mode and the Explore library; fixed selected-card routing and pending Google-return navigation.
- 18 automated tests pass; mobile dark/light and selected-story completion passed in an isolated local browser.
- Full library: 15 quests for adult college accounts; six school quests and the time capsule for school/younger accounts. Checks are enforced on the server.
- Embarko Public access was enabled with explicit user approval. Google setup and the actual updated-source upload are still pending; browser control became unresponsive.

# Build status

## Security hardening update

- All four confirmed findings from the earlier review are fixed. SECURITY-AUDIT.md is the current report.
- Versioned stronger scrypt hashes with legacy upgrades; IP/email throttle isolation; encrypted private content, pending votes and run state; complete private keepsake-history redaction; safe chapter resume.
- Strict CSP/security headers, same-origin API policy, trusted-proxy IP validation, bounded request size/time/hash concurrency and private-file allowlists.
- Production email verification for social features; generic accepted signup responses; existing email/reset/provider setup remains pending real credentials and live testing.
- Sixteen automated test cases pass. Live browser security checks passed for stored XSS text, cross-account access, deletion, CORS, headers and exposed files.
- Secret-pattern scan has no matches; npm metadata audit has zero package vulnerabilities. Git has no commits yet, so there is no historical Git content to inspect.
- Use `npm run package:release` to prepare the 18-file source package, excluding secrets and user data.

## Implemented and checked

- Bunk Hours vector logo, favicon, and account navigation.
- Account and Google-ready login screens in the approved dreamy design.
- SQLite accounts, secure password hashing, session cookies, CSRF, and email-reset links replacing recovery keys.
- Public usernames with private optional names, private age bands and school/college context; 13+ support.
- Three-question introduction with optional learning from completed quests and choices; private memory text is excluded.
- Fifteen authored experiences, including school-friendly creative and friendship chapters.
- Personal chapter timelines and permanent private parties; no category/time picker in the main experience.
- Separate private runs for party members, asynchronous completion/pass, automatic shared chapter progression, persisted timelines and invitation management.
- A visitor sample story that works without registration.
- Solo and shared-phone modes plus private rooms across devices.
- Shared choices, tie resolution, resume after reload, and saved account-backed keepsakes.
- Server-enforced personal capsules, gifts to accepted friends, and postcard export.

## External configuration remaining

- Google OAuth client ID, secret, consent screen, and registered callback URL. No live Google sign-in can be verified without these.
- Resend API key and a verified sender address. The user chose to prepare this connection without configuring a sender yet. Email delivery has been tested with a fake mail transport, not a real inbox.
- Embarko deployment and HTTPS production origin, followed by live persistence and provider checks.

## Follow-up product scope

- Optional AI-authored variations beyond the working authored adaptive paths.
- Photos and uploads, with a private storage policy, size limits and metadata handling.
- Live verification/reset email delivery testing once the prepared mail connection is configured.
- Account linking between Google and an existing password account.
- Automated backup and account export/deletion workflows before wider rollout.

The standalone HTML is a visual preview. The functioning app runs through its server.

## Verification

- Seven automated checks pass, including one-use reset tokens, session revocation, username privacy, school recommendations and asynchronous party progression.
- Live browser checks passed for username signup, age selection, three-question introduction, two-member permanent party creation/joining, individual chapter completion, chapter-two unlock and reload persistence.
- Party screens fit 320/390/768/1440-pixel widths. Missing email configuration is shown truthfully in the UI.
- Live browser checks passed for two independent accounts, friend acceptance, joining a room, shared votes, matching endings, scrapbook reload, and sign-out/sign-in.
- The final visitor demo and 320/390/768/1440-pixel login layouts passed browser checks.
- Disposable QA accounts were removed after the browser checks.
- Current local app: http://localhost:4180. It has not been deployed to Embarko.
