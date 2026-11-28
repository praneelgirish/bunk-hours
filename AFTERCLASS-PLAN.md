# Afterclass — draft build plan

Status: renamed Bunk Hours. The latest approved flow uses public usernames, private age bands and optional personal names, a short introduction, automatic chapter recommendations and permanent asynchronous parties. Fifteen authored quests include school-friendly activities. Recovery keys were replaced by email-reset links; the user chose to prepare the provider connection for later configuration. BUILD-STATUS.md and README.md describe the current implementation and remaining external setup; the original planning notes below are historical.

## Product

A universal campus experience combining adventures, branching college stories, and memories or gifts. An illustrated symbolic campus leads into a personal scrapbook passport. Humour, friendship, and adventure dominate; approximately one third of starting experiences focus on appreciation, values, or remembrance.

## First complete journey

Open the campus → choose solo or friends → choose category, interests, and available time → start an experience → make choices or contribute → receive a responsive next step → finish with a stamp, ending card, or keepsake → save it to the passport.

The campus is symbolic, not a navigation map. Students do not need to disclose their college or location.

## Screens

1. Campus home: illustrated destinations and a clear start button.
2. Session setup: category, interests, duration, and solo/group mode.
3. Private room lobby: invitation link/code, nicknames, participants, and start controls.
4. Quest player: current step, choices, contributions, votes, progress, and skip/replace controls.
5. Result: stamp, story ending, gift postcard, or sealed capsule.
6. Passport: completed experiences, keepsakes, and capsules with unlock dates.

## Launch content and adaptation

- Nine authored starting scenarios: three adventures, three branching stories, three memories/gifts. Six playful and three thoughtful.
- Each experience has a defined category, duration, allowed step types, and a satisfying ending.
- Store interests, previous choices, contributions, and completed steps as explicit session state.
- Use authored branches for reliable progression; add AI variations for clues, dialogue, and optional prompts when useful.
- Validate generated output before displaying it. Never let generated text directly change room permissions or stored state.
- If AI fails, continue with an authored step and explain briefly when a requested personalised variation could not be produced.
- Groups can skip a prompt, replace a physical challenge, or end early with their progress saved.

## Friends

- One phone: a shared session with turn-taking prompts.
- Separate phones: private invitation, nicknames, shared steps, votes, and contributions.
- The server is authoritative for room membership, progression, and vote outcomes.
- Define one contribution/vote per participant per step; host resolves tied votes.
- Poll for room updates initially; restore the latest state after reconnecting.
- Do not add public discovery or general-purpose chat to the first release.

## Memories and persistence

- Persist rooms, session progress, passport entries, and capsules on the server.
- Guest sessions start without registration. Clearly explain that the device's access must be retained; account recovery is a separate design decision.
- Enforce capsule unlock dates on the server and protect their contents before release; a demo preview uses separate sample content.
- Personal entries are private by default. Share only explicitly selected result content.
- Support deletion of personal contributions and entries. Explain any effect on shared keepsakes before confirming deletion.
- Bound upload types and sizes; protect uploaded content and exclude precise location metadata from shared image exports.
- Gifts are personal digital keepsakes, with no purchases required.

## Technical approach to verify before implementation

- One web app with a frontend, server routes, and persistent storage.
- Confirm Embarko runtime, durable storage, upload, and AI access requirements before selecting dependencies.
- Keep AI credentials on the server. Apply input validation, room access checks, request limits, and bounded generation costs.
- Accessible controls, readable text, reduced-motion support, and mobile layouts throughout.

## Build order

1. Design the mobile campus, quest player, and passport using one complete sample story.
2. Build solo progression and save/reload using authored content.
3. Add all three categories, capsule timing, keepsakes, and the nine starting scenarios.
4. Add same-phone turn-taking and separate-phone rooms, votes, persistence, and reconnection.
5. Add validated AI personalisation with authored fallbacks.
6. Verify complete mobile journeys, room isolation, vote handling, capsule access, uploads, and failure recovery.
7. Deploy to Embarko, verify the live app, retain the deployment, and prepare the entry video and submission links.

## Acceptance and competition demonstration

- A first-time visitor can finish a sample experience without registration.
- Two devices can join a private room and reach the same result without duplicate progression.
- Previous choices affect later steps while preserving category and coherent endings.
- Reloading restores saved progress; temporary AI/network failures do not erase contributions.
- Capsule contents cannot be fetched before their unlock time.
- Another room or guest cannot access private entries.
- Core screens work on a phone and with keyboard navigation.
- Video opens on a memorable choice/result, demonstrates adaptation and friendship, and includes the real Embarko deployment process.

## Decisions for design review

- Visual palette and typography, reviewed through a small screen preview.
- Exact nine starter scenarios and their endings.
- AI access and any running cost, disclosed in INR before paid services are enabled.
- Guest recovery and the expected lifespan of rooms and uploads.
