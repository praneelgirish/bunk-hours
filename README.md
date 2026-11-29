# Bunk Hours

A single-process Node app with a dreamy campus, accounts, shared quests, and a private scrapbook. Use a current patched Node 24 or 26 LTS release; there are no third-party npm dependencies.

## Run

Run `npm start`, then open http://localhost:4173. Copy `.env.example` to `.env` to configure a different port or Google sign-in. `APP_ORIGIN` must match the exact address used in the browser, including its port. The current development preview uses http://localhost:4180 because an earlier design server occupies 4173.

The full app needs its running server. `node make-preview.mjs` generates `afterclass-preview.html` as a portable visual preview only; file URLs cannot provide authentication, persistent accounts, or multiplayer.

Run `npm test` for security/functional regression checks, `npm run audit:local` for a local workspace/Git secret scan and `npm run package:release` to prepare the allowlisted deployment folder. Deploy the contents of `release/`, not the whole working directory. See SECURITY-AUDIT.md for exact verified scope and remaining production checks.

## Implemented

- Paper-plane logo and responsive account, introduction, chapter timeline, permanent party, and scrapbook screens.
- Public unique usernames, private optional personal names, self-reported age bands (13–15, 16–17, 18+), and school/college context. No date of birth is collected. Ages below 13 are not supported in this version.
- Username/password accounts (no email required), legacy email/password accounts, public friend codes, HttpOnly sessions, CSRF checks, rate limits, salted scrypt password hashes, sign-out, and email password-reset links. Recovery keys have been removed. Google passwords are never collected.
- Google OAuth authorization-code flow with PKCE, browser-bound state, nonce, and RSA-signed ID-token checks (issuer, audience, expiry). The Google button has been removed from the account screens; the legacy server integration remains optional.
- Fifteen authored quests in three categories, including school-friendly photo bingo, mini-movie prompts, fictional group-chat mysteries, playlist memories, and friendship notes.
- Three introduction questions establish changeable play preferences. Optional learning uses completed quests and authored choices, never private memory text.
- Personal and party chapter timelines recommend a next step automatically, with no category/time selection form. A six-chapter arc alternates exploration, fictional stories, and memories; preferences, history and the youngest member's context guide the next quest. Current adaptation is authored and rule-based.
- Permanent private parties for up to 12 members. Each person completes their own private part asynchronously. The shared story advances after every current member finishes or passes; players do not need to be online together. Invitations can be rotated and the creator can remove members.
- A playable sample story for visitors before they register.
- Earlier real-time rooms remain compatible with existing saved links; the main interface now uses permanent parties.
- Account-backed saved progress, filterable scrapbook, personal time capsules enforced on the server, text keepsakes, downloadable SVG postcards, friend requests, and gifts sent only to accepted friends.

## Connect Google sign-in

1. In your Google Cloud project, configure the OAuth consent screen and create a Web application OAuth client.
2. Register the exact callback address: `APP_ORIGIN/auth/google/callback`. For the current local preview, use `http://localhost:4180/auth/google/callback`.
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the private `.env` file locally, or in Embarko's server environment for production. Never put the secret in frontend code, an upload, or a chat message.
4. Restart the app. If the Google app is in testing mode, add the intended testers in Google Cloud.
5. An existing email/password account is not automatically merged with a Google identity. Use its original login method. This prevents unverified local accounts from taking over Google identities.

Google setup guide: https://developers.google.com/identity/protocols/oauth2/web-server

## Connect password-reset email

The user requested preparing the email connection without setting up a provider yet. The current local app therefore reports that reset email is unavailable; it does not claim an email was sent.

1. Set up Resend and verify a sender domain/address in your own account.
2. Put `RESEND_API_KEY` and `MAIL_FROM` in the private `.env` file or deployed environment, then restart the server. Do not paste API keys into a chat.
3. Request a reset from the login screen and verify delivery to your inbox and spam folder using a real test account.

Reset links are random, expire in 15 minutes and work once. Only token hashes are stored in the reset table. Queued email payloads are encrypted using a key derived from the private email-provider key, retried up to three times, and removed after acceptance or expiry. Delivery failures are logged without emails or tokens. Request responses do not reveal whether an email has an account. Resetting a password revokes existing sessions and requires a fresh sign-in. A pending reset link is not invalidated just because another request arrives.

New username/password accounts work in HTTPS production without Google or an email service. Passwords remain required on every device. Email verification still applies to legacy email registrations. New signup uses a generic accepted response, with no immediate login; verify the 24-hour link and sign in. Registration needs a configured sender, or users can use a configured Google identity. Local HTTP development keeps immediate signup for the unconfigured preview. Verification and password-reset links are purpose-bound and cannot be interchanged.

Provider instructions: https://resend.com/docs/api-reference/emails/send-email

## Storage and deployment

The SQLite file and its WAL files live inside `DATA_DIR`, or `./data` locally. Email, password hashes, memberships, and private memories stay on the server. Google is an identity provider; the app does not put these files in Google Drive. Capsule contents are omitted from all API responses until unlock. Entry bodies, saved run state and pending vote answers are encrypted with AES-256-GCM; account metadata remains ordinary SQLite data. This is not end-to-end or full-disk encryption.

Provide a base64-encoded 32-byte `DATA_ENCRYPTION_KEY` through deployment secrets, or retain the auto-generated private `DATA_DIR/bunk-hours.data-key`. Losing or replacing the key makes encrypted content unreadable. Back up the original key separately from the database; do not upload either as source. Existing plaintext content migrates transactionally. A wrong key causes startup to fail without rewriting data. POSIX permissions are restricted; check Windows/deployment ACLs separately.

For Embarko: upload the source, `package.json`, HTML, CSS, logo, and `campus-dreamscape.jpg`. Use `npm start`; the app binds `0.0.0.0` and reads `PORT`. Set an HTTPS `APP_ORIGIN`, `NODE_ENV=production`, and optional Google credentials. Embarko supplies `DATA_DIR`. Do not upload `.env`, `data`, `.git`, logs, test screenshots, or the original unoptimised artwork. No Dockerfile is needed. Embarko currently does not back up persistent data; arrange backups before relying on it for irreplaceable memories.

Only set `TRUSTED_PROXY_IPS` after confirming the platform's exact proxy addresses. Unknown forwarded-IP headers are ignored. Confirm the deployed platform preserves the required security headers: Embarko documents replacing application CSP headers, so the strict local policy is not a verified production guarantee.

Official hosting/storage requirements: https://embarko.ai/docs/deploy and https://embarko.ai/docs/data

## Checks and limits

`npm test` exercises authentication, CSRF, room isolation and voting, friends, gifts, persistence across restart, password recovery, capsule secrecy/unlock, authored quest termination, and Google token/state verification with signed fixtures. Live browser checks also cover two independent accounts and rooms, reload persistence, logout/login, and mobile login layouts.

Current adaptation uses authored story paths and preference matching. Free-form AI generation, photo uploads, and automated database backups are not enabled. Email verification, reset email and Google sign-in are implemented but need their real credentials and live provider checks. Permanent parties do not have a 30-day expiry; earlier temporary rooms do. Quests allow skipping, do not require public posting or photos of people, and avoid trespassing, embarrassing dares or filming strangers.

## Free challenge launch

The launch uses Google for new accounts when no email sender is configured in production. The signup screen omits the unavailable email form; existing password users can still sign in. Password reset links are hidden until mail is configured. Google credentials and a live callback check remain required; this change does not connect a real Google account. No paid email service or purchased domain is required for this route.

## Competition pilot deployment

Pilot URL: https://bunk-hours-praneel.embarko.app

First deployment: 28 November 2026. The live no-account sample was played to its ending on mobile. Private source/environment/database paths returned 404. Google signup is prepared but not yet connected; registration is intentionally unavailable until configured. The initial temporary app expires 29 November 2026 at 16:09 IST unless claimed into the user workspace. The deployment claim response is kept outside Git.

Embarko supplies APP_NAME, from which the server derives its exact HTTPS origin when APP_ORIGIN is absent. An explicit APP_ORIGIN overrides this. It never derives the trusted origin from a request header. Embarko app identity is pinned in embarko.json for later updates.

## 29 November: story access and automatic dark mode

The app now follows the device light/dark preference, including inputs, account pages, quests, parties and scrapbook. Theme colours are declared for browser chrome. No account preference or manual switch is needed.

Explore lists all 15 quests for adult college accounts. School/younger accounts receive the six school quests plus the personal time capsule; the server enforces this for direct starts and room joins. Recommended personal/party chapters still advance normally. Opening an Explore story creates a personal side story without changing the current party chapter. Featured quest cards now open the chosen quest instead of all redirecting to the timeline. After Google sign-in, returning users resume a pending selected story.

Verification: 18 automated tests pass. In an isolated 390px browser, dark and light colours switched correctly with no horizontal overflow, all 15 adult cards appeared, and a selected fest story completed and saved its result.

Deployment status at this update: the owning Embarko workspace was reached and Public access was enabled with the user's explicit approval. Hosted Google credentials were absent. The user selected streamig396@gmail.com as a different support contact; Google setup is paused before exposing the personal account address. Browser control stopped responding during the deployed-source download, so this tested update has not yet been uploaded and live Google sign-in has not been verified. Do not describe the full live app as ready until those steps pass.

## Current account flow

Create an account with a public username, private age band (13+), and password of 12–128 characters. Sign in on another device using the same username and password to restore saved stories, parties and scrapbook. No Google setup or email provider is needed. Password reset is unavailable for accounts without email; use a password manager. Existing email/password accounts can still sign in using their email.

Verification: 19 automated tests pass, including HTTPS username signup without mail, logout, fresh-session login, restored story and party access, wrong-password rejection and private access checks. This update must be uploaded before it changes the live app.

Live update: uploaded to the existing public Embarko app on 29 November 2026. Verified the username registration flag and refreshed signup/login screens. No live customer account was created during this deployment check.
