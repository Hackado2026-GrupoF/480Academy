# 480Academy backlog

Proposed order for 30 November 2026. The initial statuses are “ready,” “planned” and “depends on validation.” Group F assigns owners and records actual progress. [PRD](PRD.md) · [Test plan](TEST_PLAN.md).

<a name="p0--recorrido-principal"></a>

## P0 · Main flow

| ID and status | Work and suggested owner | Dependencies | Acceptance |
| --- | --- | --- | --- |
| **TASK-01 · Implemented in the domain layer** | Domain. Catalog projection and fixed and adaptive ordering with pure functions and fixtures. Branch `feat/TASK-01-catalogo`. REQ-02/03 | Independent of services, the web stack and Stitch | Run the [contract](specs/catalog.md) cases with `node --test tests/catalogo.test.mjs`. Keep the contract independent and check frozen inputs, ties and projected permissions. [Results and handoff](UPDATES.md) |
| **SPIKE-01 · Remote technical flow verified** | Deployment. Identify the owner, authorized host and plan, actual limits and cost. Rehearse the technical flow for sessions, writes, restart and media. REQ-01/04, RNF-06/08 | Vercel Hobby from `main` and Neon Free. Persistence, logical restoration of the sample, history and bounded load were verified. Measuring the authenticated pilot flow under load is pending | Record plan, limits, version, retention, data protection, billing requirements, URL, results and fallback. [ADR-01](ARCHITECTURE.md#adr-01--runtime-and-persistence-for-monday) · [Evidence](UPDATES.md#remote-verification-with-neon) · [Recovery and load](UPDATES.md#recovery-and-load-in-neon) |
| **TASK-02 · Verified locally** | Backend. Session, roles, registration, per-course permissions and a repeatable seed with Welcome and accounts. REQ-01/02 | Runtime and persistence decision for remote integration. Local fixture in parallel with TASK-01 | V-01/02. Two teachers, administrator assigned to Welcome, independent read access and revocation |
| **TASK-03 · Integrated in P0** | UI. Build sign-in, header, accessible menu, catalog, locked-course notice, and flat and topic-based courses. REQ-01/03/04 | [Local design](../DESIGN.md), TASK-01. Work with agreed synthetic data in parallel with TASK-02 | V-01/03. First part visible on mobile. Actions connect to server authorization at integration |
| **TASK-04 · Tested in desktop Chrome** | Player and QA. HTML5, attribution, resume position, watched state and a reproducible optional question. Verify one landscape and one portrait clip from the appendix in parallel. REQ-04, RNF-11 | Local design. A reviewed video candidate for isolated tests. TASK-02 for persistent progress and reputation | V-04/05. Primary and backup clips load and allow seeking. The card preserves the video element, position and playback state. Persistent preference, accessible alternatives and documented fallback behavior |
| **TASK-05 · Integrated in P0** | Integration. Connect the catalog, minimal admin dashboard, assigned teacher editor, publication, per-list order and interest fallback. REQ-02/03/08 | TASK-01/02/03. Backend and UI agree on the projection contract before combining changes | V-01/02/03. A real grant moves the card into the appropriate group. An administrator without an assignment loses the teaching action. Actual interest requires decisions on weights and sufficiency |
| **TASK-06 · Local candidate verified** | Demo. Integrate seed, Welcome and its accessible general forum, flat and topic-based courses, two formats and contrasting permissions. REQ-01/03/04/06 | TASK-02/03/04/05. Media playback tested | V-01 through V-05 and V-10. Repeatable seed with fictional profiles. Local rehearsal as a fallback and a URL prepared after SPIKE-01 |

To work in parallel, keep catalog changes in `src/lib/domain/`, UI changes in routes and components, and session and data changes in server modules according to the accepted stack. Integrate the contract and focused test first to avoid concurrent changes to the same interface. Coordinate with the integrator when two tasks affect the same migration, permission or shared contract.

## P1 · Learning completion and forum

| ID | Work and acceptance | Dependencies |
| --- | --- | --- |
| TASK-07 | Minimal editable question bank, initial and final assessments, reproducible recording of attempts and progress. Complete the initial HU-27 signals with data minimization. REQ-04/05/07/08, V-04/06 | TASK-02/04/05 |
| TASK-08 | Automatic certificate after passing, profile view, minimal interests, reputation and achievements, and public verification. REQ-05/07, V-06/07 | TASK-07 and issuance with a minimal fictional profile. Interests use approved weights or retain the fallback |
| TASK-09 | Threads, nested replies, activity, manual ratings and the P1 bonus rules. Assigned teachers can view edit history and manage existing announcements and polls after handover. Other readers see the current version and edit date and can reply and vote. REQ-06, V-08. [P1 forum contract](specs/p1.md#forum) | TASK-02/06. Human participation independent of a generative provider |

## P2 · Model and integrations

| ID | Work and acceptance | Dependencies |
| --- | --- | --- |
| TASK-10 | Capture with a time cutoff, versioned estimates, manual recalibration and individual monitoring. Add the insufficient-data case. REQ-09, V-09 | TASK-04/07/09, defined outcomes and sufficiency criteria, synthetic data and compatible infrastructure |
| TASK-12 · Optional | Verify Stitch reads, ID mapping and asset retrieval, with a local fallback. CAP-DESIGN | Execution authorization, account and scope, and controls documented in [MCP.md](MCP.md). Independent of Monday's delivery |
| TASK-13 | Automated forum intervention after an interval and with data minimization. Add one verifiable AI intervention without duplicates. REQ-06/HU-18/43, V-08 | TASK-09, authorization and provider, clear intervals and data handling |
| TASK-14 · Enhancements | REQ-10 proposals, Google, blockchain, notifications and advanced administration. Prioritize according to user stories and Group F | Confirmed scope and review of external capabilities. Blockchain requires group consent and an explicit user request |

## Rehearsal and release

**TASK-11 · P0 deployed to Production from `main`.** Sessions, permissions and desktop playback were checked in Preview. All three synthetic Production profiles signed in and out on the public domain. The catalog opened for all three, and Administration enforced permissions for each role. Measuring authenticated-flow resource usage and completing V-10 on the audience's device are pending. The rehearsal requires TASK-06, the SPIKE-01 result and V-01 through V-05 and V-10 at the target, including accessibility and fallback checks. Add tests for the P1/P2 flows presented. [Preview evidence](UPDATES.md#29-november-2026--p0--protected-preview) · [Production access](UPDATES.md#restoring-access-in-production) · [Rehearsal script](TEST_PLAN.md#rehearsal-script-and-delivery-decision)

If scope needs to be reduced, keep the main flow with persistence and permissions. Record outstanding capabilities and label simulated views.
