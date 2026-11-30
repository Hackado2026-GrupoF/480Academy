# 480Academy · Pilot requirements

**Delivery goal** · Deploy a functional web prototype before the presentation on Monday, 30 November 2026. The first priority is to support learning on mobile and show which observations a teacher can use to help a student. The demo uses synthetic data and expects fewer than 100 users. Group F decides scope and acceptance. The Hackado team and judges test the prototype. [Challenge brief](bitacora/480Academy-enunciado.md) · [Decision record](bitacora/480Academy-memoria-decisiones.md).

## Sources and scope

The challenge brief sets the objectives and constraints. The decision record and the 28 November user stories specify behavior and retain their original priorities. [DESIGN.md](../DESIGN.md) applies the UI/UX agreements and resolves differences with Stitch. The media appendix provides candidate clips for validation. The handwritten agreement sheet records early arrangements and hypotheses. [User stories](bitacora/480Academy-user-stories.md) · [Design conventions](bitacora/480Academy-design-conventions.md) · [Media appendix](bitacora/480Academy-anexo-videos-demostrativos.md) · [Agreement sheet](bitacora/Hoja%20de%20acuerdos.pdf).

- **Student.** Browse without prerequisites, resume videos, opt into feedback, participate in the forum and view your own results. Passing the final assessment earns a personal certificate.
- **Assigned teacher.** Learn through the same account. Edit, publish, moderate and view individual reports for assigned courses.
- **Administrator.** Manage accounts, roles, creation of course records, permissions and model runs. Administrators also need a teaching assignment for each course they teach.
- **Third party.** Verify a certificate through its public URL.
- **Pilot limits.** One responsive website with externally hosted media, low costs, no payments and no real data. Reputation is symbolic. The pilot demonstrates workflows. Educational impact will be evaluated in a later phase with suitable data.

## Traceable requirements

REQ identifiers group the user stories in the project log. The full HU criteria still apply. The last column shows Monday's proposed delivery order. The HU priorities retain their original meaning.

| ID | Capability and acceptance evidence | Stories | Order |
| --- | --- | --- | --- |
| REQ-01 | Email registration creates a student profile and grants Welcome access atomically. Sign-in opens My Courses. Repeatable seeding creates demo accounts and explicitly assigns the initial administrator to Welcome | HU-01/02/03/08/35 | P0 |
| REQ-02 | Administrators create course records, change roles and grant or revoke independent read and edit permissions. Two teachers can edit the same course. An administrator without an assignment is denied teaching actions and reports. The dashboard and API enforce the same policy | HU-02/05/42/44/50/51/52 | P0 |
| REQ-03 | One deduplicated catalog with five ordered groups. Locked courses show a notice without recording a visit or granting access. Flat and topic-based courses. Canonical fixed mode with ordinals and adaptive mode without ordinals, configurable per list. Deterministic interest sorting with fallback. See the [contract](specs/catalog.md) | HU-06/08/23/36/37/39/42/49/52 | P0. Editable interests in P1 |
| REQ-04 | HTML5 plays authorized external clips and preserves aspect ratio and progress. An optional question from a bank appears without pausing or resizing the video. Keep the latest pending question, show feedback and honor the preference. Marking a video as watched generates no telemetry. Test orientation-based layouts on devices | HU-07/09/10/26/27/36/37/38 | P0. More signals and question-bank editing in P1 |
| REQ-05 | The initial assessment is optional and remains unknown if skipped. The optional final assessment allows up to two attempts and keeps the best score. Passing issues one certificate per student and course, with a URL that can be verified without signing in. Display progress, score and issuance separately | HU-12/13/14/26/32/33 | P1 |
| REQ-06 | Course forums and a general Welcome forum. Post, reply and propagate the latest activity to the root. Assigned teachers can inspect message revisions, manage pinned announcements and close polls, including items created before assignment. Readers see current messages with their edit dates, reply and vote. Manual ratings from 0 to 10 update reputation idempotently. Identifiable AI replies follow a configurable interval and resolution check | HU-08/16/17/18/21/36/40/43 | P0 forum access. P1 human forum and [teacher handover](specs/p1.md#course-access-and-teacher-handover). P2 live AI |
| REQ-07 | The basic profile shows reputation and where points came from, persistent level and achievements, progress and editable interests. Issue and verify certificates with minimal data. Only assigned teachers can view individual student reports | HU-21/23/24/26/28/32/33/36 | P1. Prediction in P2 |
| REQ-08 | Assigned teachers can change order and mode, edit and publish, and maintain assessments and question banks by video, segment or topic. Permissions and canonical editing apply regardless of the order shown to students | HU-05/10/12/42/49 | P0 publishing and minimal configuration. P1 editing banks and assessments |
| REQ-09 | Extract observed signals with a time cutoff. Authorized manual recalibration creates a reusable version and retains the previous version if it fails. Routine inference runs separately. Individual reports distinguish observed facts, estimates of engagement and success, and confidence, or show “Datos insuficientes” (Insufficient data). Weekly by default | HU-27/28/29/35/44/48 | P2 |
| REQ-10 | Improvements and optional features follow their original priorities. Reviewable AI assistance, stated confidence, expanded moderation, adjustable cadence, expanded profile, integrations and history. Consider Google, course badges, email and blockchain after the main flow | HU-04/11/15/19/20/22/25/30/31/34/41/45/46/47 | After P0. Blockchain awaits agreement |

[RNF-01 through RNF-13](bitacora/480Academy-user-stories.md#4-requisitos-no-funcionales) cover mobile-first design, server-side permissions, privacy, telemetry, costs, external hosting, accessibility and separation of recommendations, predictions and generative AI. The prototype uses HTTPS at the evaluation destination, keeps privileged credentials outside Git and identifies synthetic data as such. Cameras, microphones, physical sensors and aggregate learning analytics are outside the pilot scope. External content retains its attribution and license.

## Monday's demo flow and acceptance criteria

| Stage | Demo and evidence | If incomplete |
| --- | --- | --- |
| **P0 · Main flow** | At the agreed destination, register a student, open Welcome and the general forum, show a locked course, grant read access as an administrator and reopen it as a student. Play an authorized HTML5 clip, answer or hide the question without interrupting playback, then resume or mark the video and observe the list order. Show at least one real action by an assigned teacher and show the same action denied to an administrator without an assignment | Resolve before expanding scope. If the URL is unavailable, use the local rehearsal as a presentation fallback and record the hosted delivery requirement as unmet |
| **P1 · Learning completion and forum** | Pass the final assessment and open the certificate URL in a private window. In the forum, verify reply activity, reputation and teacher handover of an existing announcement, poll and edited message. Show observed progress and teacher editing of assessments and question banks | Show verified flows only and record outstanding user stories in the delivery record |
| **P2 · Experimental monitoring and AI** | If Group F confirms the scope, run inference and recalibration on synthetic data and show an AI forum reply. Explicitly show the experimental result, confidence and the insufficient-data state | Show observed facts. Label any illustrative state as a simulated demo. A prepared reply or a placeholder number is insufficient for HU-18 or HU-48 |

P0 is the proposed minimum for a functional demo. Any reduction of the 38 essential stories requires approval. Complete P0 before adding P1 and P2. Group F decides and records the presented scope, destination and acceptance. The [delivery test](TEST_PLAN.md) covers both the main flow and the fallback.

## Open decisions and dependencies

| Topic | Bootstrap proposal | Owner and timing |
| --- | --- | --- |
| Deployment and cost | One process with durable persistence. Verify the plan, account and URL before committing to an external environment | Repository or deployment owner appointed by Group F · SPIKE-01 |
| Watched status | See the pilot proposal in [Architecture](ARCHITECTURE.md#progress-and-questions). Persist observed evidence and UI state separately | Learning lead · before closing TASK-04 |
| Interest | Deterministic fallback from TASK-01. Agree on weights, signal sufficiency and product criteria before enabling actual interest-based ordering | Group F · TASK-05 |
| Forum and prediction | P1 uses the [pilot rating and bonus rules](specs/p1.md#forum). AI intervention intervals, prediction outcomes, variables, sufficiency and the meaning of confidence are pending. Use synthetic cases and report limitations | Teaching and data · TASK-10/13 |
| Certificate | Conventional verification with a fictional holder. Agree on handling of missing data and corrections before using real data | Group F · TASK-08 |
| Design | Local references are sufficient for implementation. Validate opacity, menu geometry, gestures and states on demo devices | Design and QA · TASK-04/11. Separate remote review · TASK-12 |
