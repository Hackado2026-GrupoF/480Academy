# Monday verification and rehearsal

The V rows are **planned application tests**. The [update log](UPDATES.md) distinguishes them from the document checks the bootstrap can run today. Record the SHA, environment, device, command or steps, result, outstanding work and human review. [PRD](PRD.md) · [Backlog](BACKLOG.md).

| Case | Expected evidence | Scope |
| --- | --- | --- |
| V-01 · Registration and seed | Register a unique email, prevent duplicate registration, sign in to My Courses and open the text-based Welcome course with its forum. Run the seed twice and verify the same accounts and Welcome access, without exposing passwords | REQ-01/06 |
| V-02 · Roles | In Preview, sign in with trial aliases `admin` and `docente` and the private passwords of their linked identities. Grant and revoke read access. Assign two teachers to one course, remove one assignment and retain the other. Change a role and re-evaluate the permission. Verify that the role selector omits the current account, the action rejects changes to its own role, account deletion is unavailable through the API and operations on administrators retain another linked administrator. Check routes and APIs to verify that students and teachers cannot elevate their privileges, that an unassigned administrator cannot edit or view reports, and that the assigned administrator can edit Welcome | REQ-02/08 |
| V-03 · Order | Five groups, visited Welcome transition, grant and revocation, unique IDs, ties, and fixed and adaptive modes per list. A locked course shows a notice without exposing content or recording a visit. A teacher edits the canonical order. The [pure unit test](../tests/catalogo.test.mjs) was verified in TASK-01. UI comparison is pending | REQ-03 |
| V-04 · Media | Check attribution, loading, progress, pause and resume, seeking, completion, and marking and unmarking watched independently of history. Verify MIME type, effective range requests, codec, redirects and time to first frame on devices. Compare landscape and portrait clips and repeat with a backup | REQ-04, RNF-08/11 |
| V-05 · Interaction | Only one pending question. Show, hide, restore, answer and disable it with stable dimensions and the same video element in the same viewport. Time advances during playback and holds while paused. Change orientation without losing context. Check exiting fullscreen, keyboard, touch, visible controls, contrast and reduced motion | REQ-04, RNF-09/11/12 |
| V-06 · Assessment | Skip the initial assessment and leave the result unknown. Make two final attempts, keep the best score, reject a third attempt and duplicate retries. Test without a playback prerequisite. Distinguish score, progress and issuance | REQ-05/08 |
| V-07 · Certificate and profile | Passing issues a certificate once. Copy the link and verify it while signed out with a synthetic holder. Test an invalid token and verify that the view omits email. The profile shows the user's own interests, progress and reputation | REQ-05/07 |
| V-08 · Forum | A nested reply updates the branch and root. Ratings can be corrected and stay idempotent. Replies to one's own thread and self-ratings earn no points. Check revision visibility, teacher-only special posts, active pinning, one vote per reader and manual and timed closure. Verify that a newly assigned teacher can manage records created before the assignment, and repeat after revocation. If AI is enabled in P2, check interval, unresolved state, deduplication, minimization and labeling | REQ-06 |
| V-09 · Model | Test finite and missing data, a time cutoff without outcome leakage, versioned inference and successful version changes. Failure preserves the active model. Assigned teachers can see individual reports. Students and unassigned administrators lack access. Use contrasting synthetic observations and verify that estimates come from the model | REQ-07/09 |
| V-10 · Delivery | Repeat P0 at the authorized HTTPS destination with a new session and the audience's device. Verify that a grant persists after restart, the URL is reachable, roles are correct, media works and a local fallback is ready. Repeat any P1/P2 flows in the accepted demo scope. Record evidence and the release SHA | REQ-01 through REQ-09 as applicable |

<a name="matriz-de-reproducción"></a>

## Playback matrix

Test small viewports and reflow at 320 and 390 px, desktop keyboard controls and a real demo phone. Target desktop Chrome or Chromium, Chrome on Android and Safari on iOS where available. Record browser version, inline mode, container fullscreen, native fullscreen and whether rotation is manual. The WebP mockups provide design references. Browser compatibility requires device tests.

| Combination | V-05 result |
| --- | --- |
| Landscape video in landscape area | Right overlay with operable controls. Hide and restore from the edge or with a button |
| Landscape video in portrait area | Card below the video area. No cropping |
| Portrait video in portrait area | Bottom overlay above the controls. Hide and restore from below or with a button |
| Portrait video in landscape area | Side card outside the video if it fits. Suspend the question if space is insufficient |
| Container fullscreen and exclusive native fullscreen | Prefer container fullscreen. Native fullscreen suspends custom UI. Exiting restores state without a burst of questions. Manual rotation is available as a fallback |

For V-04, try C02-V03 as the short landscape clip and C03-V03 as the portrait candidate. C01 and C03 provide seed material, with C02 for a quick check. When choosing another source from the appendix, consider licensing, actual dimensions, download and availability. Check the question cue and place it before the end. Include attribution for every video and keep downloaded media out of Git. [Appendix candidates and verification](bitacora/480Academy-anexo-videos-demostrativos.md#4-selección-mínima-para-el-seeding-y-la-demo).

<a name="guion-de-ensayo-y-decisión-de-entrega"></a>

## Rehearsal script and delivery decision

1. **Before Monday.** Identify the deployment owner and destination. Choose a primary and backup clip that play on the intended network and devices. Seed synthetic data and prepare separate student and administrator sessions plus a teacher account. Rehearse database restoration and retain the SHA and notes. If Group F adopts the plan, set the demo scope at the end of the Sunday 29 November rehearsal.
2. **Main flow.** The student registers and visits Welcome. Select the locked card and read the notice. Grant read access in the administrator session. Refresh and open the course in the student session. Play the video, hide or answer the question, and mark it or resume it to show the change in ordering. As an assigned teacher, change a list's mode and verify that an unassigned administrator cannot modify it.
3. **Verified optional flows.** Open the final assessment, show issuance and verify the URL while signed out. In the forum, reply to an existing thread and show the change in activity and reputation. Publish a pinned announcement and an active poll, vote as a reader and edit a message. Assign a second teacher and have them open the previous version from the latest edit date, unpin the announcement and close the existing poll. Confirm that an ordinary reader sees the latest message and date, and can still reply after closure. Show individual progress as an assigned teacher. If live inference is available, show a result with confidence and an insufficient-data case.
4. **Go/no-go.** Once P0 has been rehearsed locally and the destination evaluated, Group F decides the scope, commit and authorization. Validate V-10 at the approved version's URL before announcing delivery. If network issues arise, present the rehearsed local app and state which part of deployment is pending. If external media fail, use another authorized clip. If every clip fails, explain the state using static references and record playback as unverified. Label simulated views.

Verify the local candidate with `npm run build`, `npm test` and `npm run test:app`. The HTTP test registers a synthetic profile, uses separate student, administrator and teacher sessions, restarts the app and verifies a restore. Verify the hosted Neon Auth session and device fullscreen with the authorized candidate. [P0 evidence](UPDATES.md#29-november-2026--p0--integrated-candidate)

The repository owner records the outcome and exceptions in [UPDATES.md](UPDATES.md). Focused local tests can run before release approval. The acceptance rehearsal records the actual destination and the status of human promotion approval.
