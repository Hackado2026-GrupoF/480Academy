# Pilot architecture

**Status** · P0 candidate integrated and verified locally on Node 22, SvelteKit and PostgreSQL. The catalog and authorization contracts are framework-independent. [P0 contracts](specs/p0.md) · [PRD](PRD.md) · [Backlog](BACKLOG.md).

## Structure and boundaries

One web process with a responsive UI, domain services and a relational database. The browser receives views or projections limited to the user. The server checks permissions on every read and write. The browser requests videos from authorized origins through HTML5. A generative AI provider would be a separate integration, invoked on demand from the server once approved. Stitch serves as an optional engineering reference.

| Module | Responsibility and boundary |
| --- | --- |
| Identity and access | Registration, session, global role and per-resource permissions. Ensure unique email and grant Welcome access in the registration transaction. A verified Google subject or linked Neon identity resolves to the same academy profile. Verify current sessions and resource permissions on every operation |
| Courses and learning | Courses, topics, videos and canonical lists. Project the catalog using the access policy. Progress and pseudonymized observations. Deterministic ordering without network access. [Contract](specs/catalog.md) |
| Activities | Question bank and cues, assessments, forum and reputation. Verify course membership and update reputation without duplicates. Issue certificates and serve a minimal public view |
| Monitoring | Feed one active learning-event dataset from the authorized writes. Run inference against an active version. Persist manual recalibration transactionally. Scope scalar reports by course and assigned teacher |
| Presentation | Shared routes for students and teachers, and an administrator dashboard. Consume only authorized views and use the states in the [design](../DESIGN.md) |

### Identity and permissions

Recommended service model. The names illustrate entities. The first migration defines the schema.

| Data | Invariant |
| --- | --- |
| User and session | Role is `student`, `teacher` or `admin`. New accounts are `student`. Sessions are revocable. Normalized email is unique |
| Course, topic, video and order | One valid parent per unit. Courses are flat or topic-based, draft or published. An administrator creates the initial record. Publication requires a valid teaching assignment |
| Read grant and teaching assignment | Separate, unique relationships per user–course pair. Record the grant date for catalog ordering. A current assignment enables teaching only for `teacher` or `admin`. Revoking a grant preserves historical activity |
| Progress and observation | `userId/courseId/videoId` in the domain model. Persist the time, watched state and its origin. Store signals with an analytics ID separate from identity and a deduplication key |
| Assessment, attempt and certificate | Store initial and final assessments separately. Count valid final attempts transactionally, retain the best score and issue once per student–course pair. Certificates have an opaque public ID and minimal issuance data |
| Thread, reply, revision, poll and rating | Replies and revisions belong to their parent thread and course. Replies update activity on ancestors and the root. Preserve earlier message versions. Poll options and votes belong to the same poll. Record ratings and points by source with idempotent updates |
| Recalibration session, model and report | Inputs with cutoff date, version and state. Activate a model only after persisting a valid version. Parameterize reports by student and course |

| Action | Server rule |
| --- | --- |
| Read card metadata | Authenticated user and published course, or authorized editing for a draft |
| Read content and access the forum | Published course with read access, including automatic Welcome access, or a valid teaching assignment. Child routes verify the course that owns the resource |
| Edit course content, add videos from authorized HTTPS origins (`ACADEMY_VIDEO_ORIGINS`, Wikimedia by default) at the end of a list, publish, inspect forum revisions, manage special posts, rate or view an individual report | Teacher or administrator role and a current assignment to the owning course. The student in the report belongs to the course. A new assignment enables teacher actions on existing and future records. The UI uses the same decision when showing actions |
| Create course records, manage roles, grant read access, assign teachers or recalibrate | Administrator role. Role changes apply to other accounts only. Editing an administrator's role requires another administrator with a linked identity. Revoking an assignment affects that user only. A read grant remains usable after edit access is lost |
| Edit course content, publish, inspect forum revisions, manage special posts, rate or view an individual report | Teacher or administrator role and a current assignment to the owning course. The student in the report belongs to the course. A new assignment enables teacher actions on existing and future records. The UI uses the same decision when showing actions |
| Create or delete course records, manage roles, grant read access, assign teachers or recalibrate | Administrator role. Permanent course deletion requires explicit review and confirmation. The Welcome course is protected. Role changes apply to other accounts only. Editing an administrator's role requires another administrator with a linked identity. Revoking an assignment affects that user only. A read grant remains usable after edit access is lost |
| Verify a certificate | Look up an opaque public token without email in the URL or a directory. Show a record with minimal synthetic data. An invalid ID shows an unverified state |

Use a consistent response for denied operations that protects course and student privacy. Authorization applies even when the client requests the resource directly. For concurrent role or permission changes, validate integrity within the same transaction. Make seeding repeatable without deleting unrelated data. Keep privileged demo credentials in the operator's configuration under reference names such as `DEMO_ADMIN_PASSWORD` and `DEMO_TEACHER_PASSWORD`.

Migration `002-admin-protection` established the shared transaction lock for administrator role changes and deletions. The P2 account removal workflow also checks active Google-linked administrators and denies access to accounts pending removal. [P2 account operations](specs/p2.md#identity-batches-and-account-management)

### Progress and questions

Keep `resumeSeconds` within the known duration and update it at a moderate rate during playback progress, on pause and on exit. Add `seen` and its manual or automatic origin independently of the most recent position and observed intervals. **Operational proposal for TASK-04** · Automatically mark watched when playback reaches the end with at least 90% of duration covered by accumulated observed intervals. Seeking updates only the position. Test resuming, replay, connection loss and unmarking. Unmarking changes the displayed state and preserves observations. Replaying events from before unmarking does not restore the watched state. Validate this criterion with the team before closing player testing. [HTML5 ended event](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/ended_event).

Question cues link to a bank and trigger as playback advances. For the pilot, seeking or exiting native fullscreen should avoid replaying earlier cues. Select from the bank and keep at most one pending ID, visible or hidden. The server grades answers idempotently per appearance, with a cap on accumulated reputation per student and video. The question preference persists and playback continues. Keep content controls and the card separate from the media source. [Design matrix](../DESIGN.md#player-and-attention-questions).

Administrative video metadata includes `mediaUrl`, `sourceUrl`, `creator`, `titleOriginal`, `licenseUrl` and, once confirmed, duration, type and dimensions. Serve attribution alongside the player. Allow HTTPS URLs from providers in the appendix approved for the seed. The browser fetches the media directly, and the server accepts no requests to fetch arbitrary URLs. The application controls its route, and the external file retains its own access terms. Handle media errors with a retry or a switch to a reviewed clip. [Media appendix](bitacora/480Academy-anexo-videos-demostrativos.md#5-integración-y-verificación-antes-de-desplegar).

### Forum, telemetry and model

- Record `createdAt` and `lastActivityAt` per node and order siblings by latest activity, with stable ID as a tie-breaker. Manual ratings measure quality under course parameters. Serialize the first-reply bonus for each thread. Before a scheduled post, check the interval, resolution and whether the intervention has already been published on the server.
- Keep thread creation and latest activity separate from message edit dates. Store prior versions with editor attribution. Only the server's assigned-teacher projection includes their content. Retain announcement threads after unpinning. Order active polls with pinned announcements. The server checks the deadline and manual closure in the vote transaction. Read access still enables discussion on closed polls. [P1 contract](specs/p1.md#forum)
- Keep deterministic recommendations separate. Generate predictions from observations before the cutoff and train with outcomes after it. Treat missing signals as unknown. A reversible candidate is regularized regression for each defined outcome. Per-student testing, sufficiency and confidence still need definition with the team. Store the active version alongside the report. Distinguish reliability from the availability of signals. The demo uses reproducible synthetic observations.
- Protect reports by teacher and course and avoid exposing granular telemetry. Separate analytics data from identity where appropriate. For a generative integration, minimize and filter identifiers and free text. Skip transmission when the data cannot be sanitized. Label AI posts as such. Record a scheduled intervention only once its publication is observed. Label illustrative views.
- For demo diagnostics, log service errors, the action and a request correlation ID. Keep passwords, private text and identifying data out of logs. Before opening to real students, Group F must agree on certificate exposure, retention, processing and operation, especially for minors.

### P2 persistence and integration boundaries

- Versions of questions, course assessments and observed submissions make grading reproducible. The learner–course assessment lock serializes distinct submissions and content completion. A certificate may reference a qualifying attempt or a nonempty course's fully watched set. Its opaque identifier stays stable after issuance.
- PostgreSQL projects domain writes and the one-time P1 backfill into pseudonymous learning events. The analytics lock coordinates capture, reset and destructive operations. Preview uses the current enrollments and an operation fingerprint. Reset invalidates derived reports and model versions. Successful seeding and subsequent capture write to the same dataset.
- Identity, application records and external email are separate failure domains. An administrative removal checks eligibility, prepares the optional encrypted archive, and marks accounts pending. A retryable operation delivers the private link and removes linked identities before completing the application purge. Restore verifies the same format and applies records transactionally. Public verification depends on the issued certificate record. Account access also requires an authorized identity and a valid session.
- Forum and reports share a bounded scheduler. Administration assigns provider and model availability by course and purpose. Teaching assignments govern preferences and controls. The worker checks current configuration and forum state before publication. Manual execution follows the same eligibility rules.

[P2 contract and external dependencies](specs/p2.md)

<a name="adr-01--runtime-y-persistencia-para-el-lunes"></a>

## ADR-01 · Runtime and persistence for Monday

**Reversible proposal** · Node, SvelteKit with `adapter-node` and SQLite on a persistent volume in one instance. A single process simplifies integration and uses the same path on a laptop and on a preapproved host. When confirming the deployment option, the team specifies the supported version, dependencies, lockfile, session library and migrations. Pure catalog work can start immediately. [Node adapter](https://svelte.dev/docs/kit/adapter-node).

| Option | Viability and conditions |
| --- | --- |
| Node and persistent disk on a team host | First choice if an authorized host offers HTTPS, has a clear budget or quota, and supports backups. Verify sessions, writes, restart and playback. A host meeting these requirements has yet to be identified |
| Vercel Hobby and an external relational database | The free plan is limited to personal, noncommercial use. Confirm eligibility for the Group F repository, permissions, Git integration and total function and database quotas. The function runtime provides a read-only disk and temporary space, which is insufficient for durable SQLite storage. Consider only with an authorized data service and a complete rehearsal. [Hobby plan](https://vercel.com/docs/plans/hobby) · [Runtimes](https://vercel.com/docs/functions/runtimes) |
| Render Free and an authorized PostgreSQL database | The free instance idles after 15 minutes, and its local disk is ephemeral. Free PostgreSQL expires after 30 days. Evaluate cold starts, quota behavior, account terms and usage before choosing. Built-in persistent disks require a paid plan. [Free plan](https://render.com/docs/free) · [Persistent disks](https://render.com/docs/disks) |
| Laptop and local storage | Rehearsal and presentation fallback. Preserves the flow and synthetic database. External video still depends on connectivity, and the local fallback does not meet the remote delivery requirement |

Provider terms were reviewed on 28 November 2026. The pilot still needs measurements of function usage, database connections and transfer for the authenticated flow under the expected load. Minimize spending and confirm any card, charge or paid option with the owner. Test the clip on the judges' devices and network. Reconsider persistent storage and deployment strategy if concurrency or replica count increases.

**SPIKE-01 · Result on 29 November 2026.** Vercel Hobby serves the Node 22 and SvelteKit spike with `adapter-vercel` from `main` at `0ca9e91`, manually deployed from the authorized SHA. Session, permissions and progress persisted in Neon Free after redeployment. Production uses the primary branch of `480AcademyDB-pilot`, and Preview creates separate branches. Continue integrating the pilot on `dev` and publish approved candidates from `main`. TASK-02 will integrate Neon Auth and pilot permissions. The PGlite local fallback passed restoration, and Render Free with `adapter-node` remains a managed alternative. [Deployed spike](https://hackado-480academy.vercel.app/) · [Evidence](UPDATES.md#remote-verification-with-neon) · [Spike and operation](../spikes/spike-01/README.md) · [Render plans](https://render.com/docs/free)

The supplementary spike check restored a temporary copy of the synthetic profiles in Neon, queried history within an active six-hour window and completed 400 SQL operations with up to four active connections. [Recovery and load in Neon](UPDATES.md#recovery-and-load-in-neon)

**P0 candidate.** The app lives at the repository root and uses an `academy` PostgreSQL schema with versioned migrations. The Neon Auth adapter verifies identity on the server. Provisioning links the external subject to a profile and grants Welcome access in one transaction. Local sessions use synthetic data and require the server, client and database on loopback. For the authorized destination, the build must point to the repository root, and the operator applies migrations and seeds with private configuration. [P0 contracts](specs/p0.md) · [Startup and configuration](../README.md#ejecutar-el-piloto-en-el-portátil)

## ADR-02 · External dependencies

**Based on the decisions of 28 November** · Use externally hosted media files and a custom HTML5 player. Keep the reviewed clip catalog for the demo and follow the [test plan](TEST_PLAN.md). The [Stitch contract](MCP.md) defines the local copy and optional remote use. Product AI features require a separate provider and authorization. If a live provider lacks authorization or fails to respond, the human forum remains operational and the demo describes the verified scope.

## Demo recovery

Keep a seed export, a consistent copy of the synthetic database and the rehearsed SHA. Restore to a test copy before the event. The owner publishes from an authorized `main` commit, performs critical checks in a separate session and keeps a reviewed backup clip and rehearsal laptop ready. Record network, data or deployment incidents and actual outcomes in [UPDATES.md](UPDATES.md).
