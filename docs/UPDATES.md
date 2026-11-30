# Updates and evidence

## 28 November 2026 · Pilot bootstrap

**Status** · Ready to start TASK-01 and early hosting and media checks. The application, device rehearsal and deployment remain pending. P0/P1/P2 determine delivery order, and Group F decides acceptance. [Backlog](BACKLOG.md) · [Test plan](TEST_PLAN.md).

**Reviewed baseline.** The starting point was commit `35be74389e5296907e254644915a2bd6fa78e46a`. The project log's challenge brief, decision record, 52 stories, conventions, appendix and agreement sheet were consulted. The five project documents were checked against the tracked project log, especially the revisions to permissions, catalog and HTML5. The project log at that commit served as the reproducible functional reference. The event notes were consulted at revision `9e38b3641e25265275f3b80767ca039d7c0d3ff7`. [GitHub baseline](https://github.com/Hackado2026-GrupoF/480Academy/tree/35be74389e5296907e254644915a2bd6fa78e46a) · [Project log](bitacora/) · [Event notes](https://hackado2026-grupof.github.io/apuntes-harness-engineering/).

**Methodology.** The project applied revision `6785b67decec54adb3a5f68fe64eeda45503b100` of experimental SDD Bootstrap. D11 adapts to the existing repository. D12 preserves verifiable attribution. D13 preserves the task commit during integration into `dev`. D14 checks flow and destination viability before choosing the final provider. D15 binds Stitch to one exact project with a local fallback. [Conventions](PROJECT_CONVENTIONS.md) · [Method](https://github.com/s1vh/sdd-bootstrap-skill/tree/6785b67decec54adb3a5f68fe64eeda45503b100).

| Check performed | Result |
| --- | --- |
| Stitch ZIP | 20 HTML and 3 Markdown files. Relative paths, no directory-traversal entries or symbolic links, and valid CRC. The ZIP's conventions document matches the GitHub baseline byte for byte. SHA-256 is recorded in the [manifest](mcp/stitch.json) |
| Visual references | Export styles were rebuilt with Tailwind 3 and 20 views rendered in Chromium with the ZIP's JavaScript disabled and network access blocked. Figtree and icons loaded locally during rendering. Six external images were replaced with placeholders and sample data were generalized. Layout and decoding were verified for all 20 WebP images |
| Initial harness | `python3 scripts/check-bootstrap.py` checks local links and anchors, coverage of all 52 user stories, WebP format and inventory, Git exclusions and the static D15 contract. `git diff --check` checks the change before integration |
| Experimental SDD Bootstrap | `python3 -m unittest discover -s tests -v` in the skill checkout passed all 18 policy and Git tests. These checks verify the methodology independently of the product |
| Two candidate video sources | C02-V03 and C03-V03 redirected to WebM and returned `206 video/webm` with 1024 bytes for `Range: bytes=0-1023`. Playback, seeking and attribution on demo devices remain pending. [C02-V03](https://commons.wikimedia.org/wiki/File:Differential_(mechanical_device).webm) · [C03-V03](https://commons.wikimedia.org/wiki/File:Painting_process.webm) |
| Remote Stitch | Successful queries through Codex were reported. Asset downloads and per-resource isolation remain pending. The tracked adapter is disabled. The bootstrap did not start an MCP session. [Contract](MCP.md) |

**Proposed decisions.** Start `TASK-01` with pure functions, reserve P0 for a verifiable end-to-end flow and first try Node with durable persistence if a suitable host is identified. Apply a deterministic fallback when signals are missing, propose a technical threshold for watched status and rehearse fullscreen on the actual device. Sources distinguish hypotheses from facts. Scope, final stack and release still require human acceptance. [PRD](PRD.md) · [Architecture](ARCHITECTURE.md).

**Next handoff.** The catalog work implements [its contract](specs/catalog.md) and fixture tests. UI and playback work prepare [their components](../DESIGN.md). The deployment owner records the SPIKE-01 result and coordinates clip verification. Work requiring the remote board follows the [D15 contract](MCP.md).

For each later handoff, record date, task, requirements, branch or SHA, change made, checks and results, limitations and the first outstanding action. Record human review and acceptance when they occur.

## 28 November 2026 · TASK-01 · Catalog and ordering

REQ-02/03 and the V-03 domain test. The five My Courses groups and per-list ordering were implemented on `feat/TASK-01-catalogo` from `dev` at `f7c9cc2`. [Module](../src/lib/domain/catalogo.mjs) · [Tests](../tests/catalogo.test.mjs).

| Consumer | Interface and handoff |
| --- | --- |
| Server · TASK-02 | Resolve `mayEdit` and `hasReadGrant` for each user and course and pass one record per ID to `proyectarCatalogo(cursos)`, with authorized history and UTC dates. Attach only public card metadata in the `blocked` state. Check permissions on resource access and record the visit after authorization |
| UI · TASK-03 | Render the `{ id, group, access, action }` sequence in the supplied order. `open` points to the resource and `notice` shows `AVISO_CURSO_BLOQUEADO`. For each list, `ordenarLista(mode, unidades)` returns `id`, canonical `position`, `title`, `seen` and `visualPosition` starting at 1. Display `ordinal` before the title when present |
| Integration · TASK-05 | Use `resumirTema(videos)` to compute `seen` and `lastStartedAt` for each topic. Project again using current permissions and progress after refresh. Agree on the actual interest calculation. The provisional fallback applies when a finite score is missing in the segment ordered by interest |

Input types and output are detailed in the [ESM contract](specs/catalog.md#esm-interface). Server authorization and persistence and the integrated UI check for V-03 remain pending.

| Check performed | Result |
| --- | --- |
| `node --test tests/catalogo.test.mjs` | 10 tests passed with synthetic data and frozen inputs |
| `git diff --check` | No whitespace issues in the diff |
| `python3 scripts/check-bootstrap.py` | 131 local links, 52 traceable stories, 20 WebP references and static D15 scope verified |

## 29 November 2026 · SPIKE-01 · Hosting rehearsal

REQ-01/04 and RNF-06/08. Session, grant, progress and media spike on `feat/SPIKE-01-despliegue` from `dev` at `04b2585`. Local `main` at `49ee1c0` contains TASK-01. The spike uses its own synthetic schema and refers to an operator token by name. [Code and operation](../spikes/spike-01/README.md).

| Check performed | Result |
| --- | --- |
| Build with `adapter-node` | Passed with Node 22.16.0, SvelteKit 2.70.4, adapter 5.5.8 and `pg` client 8.23.1. The lockfile pins the rehearsal dependencies |
| `node --test tests/ensayo.test.mjs` in `spikes/spike-01` | The HTTP test passed with local PostgreSQL on PGlite 0.6.1. Observed repeatable seeding, registration with Welcome, separate sessions, denial of a student grant request, permission and progress surviving web and database restart, revocation with preserved history, and copy restoration |
| Build with `adapter-vercel` | Built with adapter 6.3.5 and runtime `nodejs22.x`. Running the packaged handler directly against PGlite confirmed registration, sessions and the `Secure` cookie. The `.vc-config.json` manifest used an invalid entry path on Windows. Remote testing will use the hosted build |
| Desktop Chrome playback | C02-V03 (960 × 540, 45.79 s) and C03-V03 (721 × 1184, 21.84 s) played from Wikimedia with seeking in both players and attribution in the spike. Checks on the judges' devices and network remain pending |
| `node --test tests/catalogo.test.mjs` | All 10 TASK-01 tests passed |
| `git diff --check` and `python3 scripts/check-bootstrap.py` | Clean diff and verified bootstrap |

**Destination and cost.** The GitHub project was listed as public and the Vercel account showed Hobby. The importer showed only the personal workspace, so the Git integration needed access to Group F's repository. Functions storage requires an external PostgreSQL database for persistence. The user authorized Neon Free for the rehearsal at €0. The public plan included 1 GB storage and 100 CU-hours per month per project. When compute or transfer quota is exhausted, Neon suspends compute until the period resets. Render Free with PostgreSQL Free remained a documented fallback, with web service sleep after 15 minutes and database expiration after 30 days. [Vercel integration](https://vercel.com/docs/git) · [Runtime](https://vercel.com/docs/functions/runtimes) · [Neon Free](https://neon.com/pricing) · [Render Free](https://render.com/docs/free)

**Provisioning verified.** `480AcademyDB-pilot` is available on Neon Free and linked to `hackado-480academy` for Production and Preview. The connection form shows branch creation only in Preview, sensitive storage enabled and an empty prefix. The user chose to keep Neon Auth for the pilot. TASK-02 must evaluate the link between identity, registration with Welcome and per-course permissions. [Neon connection guide](https://neon.com/docs/guides/vercel-managed-integration#connecting-the-database-to-a-vercel-project)

**Spike publication.** With user authorization, merge commits `7f197c9` on `dev` and `0ca9e91` on `main` were published. The user authorized Git access for the Vercel app to `Hackado2026-GrupoF/480Academy`. The repository was connected to `hackado-480academy`, and a Production deployment from `0ca9e91` was started manually with a €0 budget on Vercel Hobby and Neon Free. Vercel showed it as `Ready`. The project uses SvelteKit, Node 22, `spikes/spike-01`, installation with `npm ci --include=dev --ignore-scripts` and the hosted build with `SPIKE_ADAPTER=vercel npm run build`. [Deployed commit](https://github.com/Hackado2026-GrupoF/480Academy/commit/0ca9e91cb494515215be3dce275584ad66905e76)

On `main`, all 10 catalog tests, the Node build, the local persistence and restoration test, `git diff --check` and the bootstrap passed. The Production URL returned `200` over HTTPS and `/api` returned `401` with `Cache-Control: no-store` in the anonymous check. C02-V03 and C03-V03 played at that URL with seeking in desktop Chrome. [Production spike](https://hackado-480academy.vercel.app/)

### Remote verification with Neon

The test used HTTPS on the public Production URL with an authorized temporary token and synthetic records in the `spike01` schema. Every deployment used the same `main` SHA, `0ca9e91`. Vercel showed both rehearsal builds as `Ready` and assigned the public domain to the second before the read was repeated. [Initial rehearsal deployment](https://vercel.com/catcrok-studio/hackado-480academy/GBaDXKUMq4RneU8idHyNuodQPmSW) · [Verification redeployment](https://vercel.com/catcrok-studio/hackado-480academy/CSX2jKRMsBRT5juJywah3ofxwwWn)

| Check performed | Result |
| --- | --- |
| Setup and registration | Initialization was repeatable after saving progress. Registration returned `201` and duplicate registration returned `409`. The new student received Welcome access, and the API omitted initial progress |
| Session and permissions | Student and administrator sessions used `Secure`, `HttpOnly` and `SameSite=Strict` cookies with a one-hour lifetime. The API returned `401` without a session and `403` for a grant requested by a student or a write attempted without read access |
| Write and persistence | An administrator granted read access and the student saved 15 seconds. After redeployment, both the existing student session and a new session recovered the grant and the 15 seconds |
| Revocation | The earlier administrator session revoked read access. The API hid progress and rejected another write with `403`. Granting read access again restored access to the saved 15 seconds. Read access was revoked for the synthetic student at the end |
| Wrap-up | With user confirmation, `SPIKE_ACCESS_TOKEN` was removed from Production, the same SHA was redeployed and the temporary local file was deleted. The home page returned `200` and `/api` returned `401` for both the withdrawn token and the anonymous request. The individual URLs for the two rehearsal builds redirected to Vercel Authentication with Standard Protection active. [Final deployment](https://vercel.com/catcrok-studio/hackado-480academy/5jY3T9NGkgWmrDfVqS1e7WufTfdx) |

From the test client, the first setup took 2,361 ms and the next took 262 ms. Reads with the same session took 141 ms before redeployment and 629 ms after it. These measurements came from one sequential run.

**Handoff.** Vercel Hobby and Neon Free covered the tested technical flow on their free plans with `main` as the Production branch. TASK-02 must integrate Neon Auth and pilot permissions. To recover the spike, manually redeploy `0ca9e91` and verify the URL. The PGlite rehearsal preserves a local fallback. [Supplementary destination tests](#supplementary-destination-tests) · [Production spike](https://hackado-480academy.vercel.app/) · [Rehearsal script](TEST_PLAN.md#rehearsal-script-and-delivery-decision)

`git diff --check` and `python3 scripts/check-bootstrap.py` passed after updating this log, the backlog and ADR-01.

### Supplementary destination tests

On 29 November 2026, from 10:12:02 to 10:12:08 CET, 64 HTTPS requests were sent to the Production spike (`main` at `0ca9e91`). Eight batches of eight requests were sent with 500 ms between batches. Timing continued through receipt of each full response body. [Production spike](https://hackado-480academy.vercel.app/)

| Route | Result | p50 | p95 | Response body bytes received |
| --- | --- | --- | --- | --- |
| `/` | 32 of 32 with `200` | 147 ms | 864 ms | 72,640 |
| Anonymous `/api` | 32 of 32 with `401` and `Cache-Control: no-store` | 139 ms | 821 ms | 64 |

Observability for `hackado-480academy` showed 114 invocations, 0% errors and p75 active CPU of 20 ms for the preceding 12 hours. The client sample measured the home page and anonymous denial. API usage with a session and PostgreSQL access under representative load is still to be measured. [Functions metrics](https://vercel.com/catcrok-studio/hackado-480academy/observability/vercel-functions) · [Observability definitions](https://vercel.com/docs/observability/insights)

**Local fallback and V-10.** On Node 22.16.0, the `adapter-node` build, `node --test tests/ensayo.test.mjs` in `spikes/spike-01` and `node --test tests/catalogo.test.mjs` at the root (10 cases) passed. The local test recovered the session, grant and progress after restarting and restored a synthetic copy. The user confirmed an additional playback run. Published branches `dev` (`fff7fb7`) and `main` (`0ca9e91`) contained identical spike and catalog code. V-10 remains pending an approved P0 candidate and a rehearsal on the audience's device. [V-10 criterion](TEST_PLAN.md#rehearsal-script-and-delivery-decision)

### Recovery and load in Neon

On 29 November 2026, the Neon SQL editor was used on the `neondb` database of the `main` branch in `480AcademyDB-pilot` in AWS US East 1 (N. Virginia). The primary compute showed 0.25 CU. Rehearsal writes used temporary tables in the session schema.

| Check performed | Result |
| --- | --- |
| Logical restoration of the sample | The `id`, `rol`, `bienvenida`, `lectura` and `avance` fields for three synthetic `spike01` profiles were exported as JSON. Profiles and the session schema were reconstructed in temporary tables and imported with `jsonb_to_recordset`. The count and ordered-set fingerprint matched. The student whose grant was revoked retained 15 seconds, and the session table was restored empty. PostgreSQL released the copy tables at the end |
| Recoverable history | Backup & Restore showed a six-hour window. Time Travel retrieved a student at 09:57 CET with an active read grant and 15 seconds saved. The current query returned the same progress with permission revoked. The historical query was read-only. [Time Travel](https://neon.com/docs/postgres/backup-restore/time-travel-assist) |
| Bounded SQL load | At 10:46:50 CET, 25 cycles per session ran in four transactions, with up to four active connections verified in `pg_stat_activity`. Each cycle granted read access, wrote 15 seconds, read progress and revoked access. All 100 cycles and 400 application operations passed. Measured inside PostgreSQL, p50 per cycle ranged from 0.036 to 0.037 ms and p95 from 0.099 to 0.149 ms across sessions. All four transactions ended in `ROLLBACK`. A follow-up query confirmed the original fingerprint and release of the temporary tables |

The sole project's dashboard showed 0.05 CU-hours of compute, 0.03 GB of storage, 0.01 GB of history and 0 GB of transfer at the displayed precision before and after the run. Neon reported a lag of up to one hour. Displayed cumulative usage stayed below the Free plan's 100 monthly CU-hours and 1 GB of storage. Attributing the run's incremental usage remained pending dashboard consolidation. [Neon Free quotas](https://neon.com/blog/neon-free-plan-1-gb-per-project)

**Pilot handoff.** Measure full authenticated-flow usage under pilot load and complete V-10 with the integrated P0. The restoration rehearsal covers the synthetic spike schema. [Rehearsal script](TEST_PLAN.md#rehearsal-script-and-delivery-decision)

`git diff --check` and `python3 scripts/check-bootstrap.py` passed after recording this run.

## 29 November 2026 · P0 · Integrated candidate

The P0 flow code was integrated into `dev` starting at `4fcb155`. The shared base was `8f30d3d`. TASK-02, TASK-03 and TASK-04 were prepared in separate worktrees and integrated with merge commits. The integrated code candidate was `ac6c48e`. [P0 contracts](specs/p0.md) · [Local startup](../README.md#ejecutar-el-piloto-en-el-portátil)

| Task and owner | Commit | Result |
| --- | --- | --- |
| TASK-02 · Server | `a871ba8` | Identity and sessions, atomic registration with Welcome, migrations and repeatable seeding, and per-user, per-course and per-resource permissions. The Neon Auth SDK passed with synthetic HTTP responses |
| TASK-03 · Interface | `03396e7` | Sign-in, registration, contextual navigation, five groups, flat and topic-based courses, Welcome and forum with local references |
| TASK-04 · Player | `773cdf1` | HTML5, attribution, resume and watched state, optional question, preference and orientation-based layout |
| TASK-05 · Sol | `7ae70ef` | Connected views, assigned teacher editor, publishing, canonical order and per-list mode. Management of roles, read access and assignments with server-side checks |
| TASK-06 · Sol | `dd6f26d` | Persistent activity and questions, local seed startup, HTTP rehearsal and restore from backup |

| Verification | Observed result |
| --- | --- |
| Node 22 build with `adapter-node` and `node --test tests/*.test.mjs` | Build passed. All 28 catalog, interface, player and server tests passed |
| `node --test tests/integration/p0-http.test.mjs` | All five subcases and the parent flow test passed. Verified registration and duplicate handling, Welcome and its forum, per-resource permissions, grant and revocation, two teachers, mode and order changes, activity persistence after restart and restoration of 15 seconds from a copy |
| Desktop Chrome on loopback | My Courses reflows at 320 and 390 px. Escape closes the locked-course notice and returns focus to the card. Both formats played. Seeking moved the landscape clip from 11.6 to 22.9 seconds, and the manual watched state persisted after reload. Hiding and restoring the question on the portrait clip retained a single 343 × 563 px video, and playback time advanced during both actions |
| Local build with `adapter-vercel` | Built and generated a `nodejs22.x` function. The Windows manifest points to an entry that does not resolve in the artifact, as in SPIKE-01. Packaging verification remains for the hosted build |
| `git diff --check` and `python3 scripts/check-bootstrap.py` | Passed for the candidate and its documentation |

**TASK-11 handoff.** Verify the adapter in a hosted build, a real Neon Auth session and the `academy` schema migrations using a test copy. Container fullscreen could not be confirmed in the automated Chrome session and remains to be tested on the audience's device, along with exit from native fullscreen. Complete V-10 and measure authenticated-flow usage with the authorized version. The agreed destination is the Vercel project's Production domain. [Rehearsal script](TEST_PLAN.md#rehearsal-script-and-delivery-decision) · [Pilot URL](https://hackado-480academy.vercel.app/)

## 29 November 2026 · P0 · Protected Preview

A manual Preview of `558eeaa` from `dev` was created on Vercel Hobby with Standard Protection. The project's build was moved to the repository root and configured to use `npm run build` with SvelteKit and Node 22. The hosted build was ready in 43 s, and Chrome opened the sign-in form. An anonymous request received `302` to Vercel Authentication. The public domain returned `200` with the SPIKE-01 media rehearsal. [Vercel deployment](https://vercel.com/catcrok-studio/hackado-480academy/GcniiEo7GfsRQBGt8NPKwxjQxJ8v) · [Public domain](https://hackado-480academy.vercel.app/)

The Neon Free integration created `preview/dev` from the primary branch in `480AcademyDB-pilot`. The SQL editor confirmed that `academy` was absent from that branch's `neondb`. Migration `001-academy` and the remote seed inserts, previously run twice with PGlite, were applied in one transaction. Verification after `COMMIT` returned one migration, four synthetic profiles without linked identities, four courses, two topics, five videos, two questions, one post, five assignments and five read grants. Local authentication tables were confirmed absent. [Neon test branch](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-young-glitter-bb4xh85c)

**TASK-11 handoff.** The form returned “El acceso aún no está configurado” (Sign-in is not configured yet) for synthetic diagnostic input. The operator must check the private references for `DATABASE_URL` and `NEON_AUTH_BASE_URL` in Preview and configure `NEON_AUTH_COOKIE_SECRET` if missing. After applying the configuration to the same SHA, verify registration, a real Neon Auth session, the authenticated flow and V-10 on the audience's device. [Hosted configuration](../README.md) · [Rehearsal script](TEST_PLAN.md#rehearsal-script-and-delivery-decision)

`git diff --check` and `python3 scripts/check-bootstrap.py` passed after recording the Preview.

Redeployment of the same SHA was ready and again returned `503` with “El acceso aún no está configurado.” Neon showed Better Auth user management active on `preview/dev`. With valid synthetic configuration locally, the same test reached password validation and returned `400`. [Preview redeployment](https://vercel.com/catcrok-studio/hackado-480academy/CQS3bpNpBnPL95Tx3udXW4eXwxER)

A server warning was added to identify missing or invalid configuration when a session operation fails. The warning uses fixed references, and the form keeps the generic message. The `adapter-node` build, 29 unit tests, five HTTP flow subcases, `git diff --check` and `python3 scripts/check-bootstrap.py` passed. The diagnostic still needed to run on a new protected Preview with an authorized SHA.

Authorized Preview `98d1ce3` reproduced the `503`. The warning reported only `NEON_AUTH_COOKIE_SECRET ausente` (missing). The operator must add that sensitive reference for Preview and apply the configuration in the next approved deployment. [Diagnostic deployment on Vercel](https://vercel.com/catcrok-studio/hackado-480academy/EsPszgpnb1V4tTbPrNFRhLcBDpjF)

The hosted sign-in input was fixed to accept email and the `admin` and `docente` aliases. The server sends the corresponding synthetic email to Neon Auth, which validates the private password. All 30 unit tests, the `adapter-node` build, the five P0 HTTP subcases and direct checks of both forms on the build passed. `git diff --check` and `python3 scripts/check-bootstrap.py` also passed. Linking the test identities and verifying both sessions in Preview remained pending. [Session contract](specs/p0.md#session-and-authorization) · [Case V-02](TEST_PLAN.md)

After the operator saved the Preview session key, Vercel built and served authorized SHA `c11e492`. The form accepted both aliases. A short input for `admin` triggered length validation, and an invalid input for `docente` was denied authentication. From outside Chrome, Preview redirected to Vercel Authentication with `302`, and the public domain returned `200` with the SPIKE-01 rehearsal. [Vercel sign-in deployment](https://vercel.com/catcrok-studio/hackado-480academy/5gUMZpcDvC5TJQ83VdrMU8qrcihi)

In `preview/dev`, Neon showed the Preview domain as authorized and email registration and sign-in as active. The SQL editor confirmed the two synthetic profiles with their roles and without a linked external subject. Creating test identities, linking their subjects on that branch and checking one session per role were still pending. [Test branch](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-young-glitter-bb4xh85c)

The operator completed three test registrations in Preview for `c11e492`. Neon Auth created all three identities. The Admin Demo and Carmen Demo forms displayed “El correo ya está en uso” (Email is already in use) because profiles for their emails already existed in the seed. The query in `preview/dev` confirmed a provider identity for each and the two roles already defined, with linking still awaiting authorization. [Session contract](specs/p0.md#session-and-authorization)

Alumno Preview opened “Mis cursos” (My Courses) with a real session. The session endpoint returned `student` with `id`, `name` and `role`. The student opened Bienvenida and read “Presentaciones” in the general forum. Back in the list, Bienvenida showed as visited. Escape closed the Mecánica notice and returned focus to the card. The direct Mecánica route denied access. [Tested Preview](https://hackado-480academy-km70brigq-catcrok-studio.vercel.app/)

With operator authorization, the Admin Demo and Carmen Demo identities were linked to `admin-demo` and `docente-demo` in one `preview/dev` transaction. PostgreSQL confirmed both links. Admin Demo retained the `admin` role with a teaching assignment for Bienvenida, and Carmen Demo retained the `teacher` role with assignments for Mecánica and Pintura. PGlite previously verified that linking was repeatable and that a partial association or a different subject was rejected. [Test branch](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-young-glitter-bb4xh85c)

Signing out of Alumno Preview returned to the form. A repeat registration displayed the generic “Revisa los datos del alta” (Check your registration details), and the follow-up query confirmed one identity and one student profile for that email. Both role sessions using the aliases still needed verification. Vercel maps the two addresses used to keep those sessions separate to the same build. [Vercel deployment](https://vercel.com/catcrok-studio/hackado-480academy/5gUMZpcDvC5TJQ83VdrMU8qrcihi)

Admin Demo and Carmen Demo signed in to Preview for `c11e492`. The session endpoint returned `admin` and `teacher`, respectively. Admin Demo opened Administration and the Bienvenida editor and was denied access to the Mecánica editor. Carmen Demo opened the Mecánica editor and was denied access to Administration and the Bienvenida editor. With authorization, Alumno Preview received read access to Mecánica. A fresh load retained the grant, and another confirmed its revocation at the end of the test. [Tested Preview](https://hackado-480academy-km70brigq-catcrok-studio.vercel.app/)

In desktop Chrome, the 960 × 540 landscape clip played and resumed at 8.36 s after reload. The 721 × 1184 portrait clip played and showed the question. Hiding and restoring it preserved a single video, the same box dimensions and the paused position of 5.11 s. Fullscreen on the audience's device and V-10 remain pending. [Rehearsal script](TEST_PLAN.md#rehearsal-script-and-delivery-decision)

### Administrator role protection

The role selector omits the signed-in administrator, and the server rejects attempts to change their own role. When changing another administrator's role, the transaction requires another administrator profile with a linked identity. Migration `002-admin-protection` applies the same check when an administrator's role is updated or their profile is deleted in PostgreSQL. P0 account access excludes account deletion. Hosted verification requires applying the new version's migrations to the test branch and deploying the authorized SHA. [Contract](specs/p0.md#session-and-authorization) · [Migration](../migrations/002-admin-protection.sql)

The `adapter-node` build, 31 unit tests, five HTTP subcases, `git diff --check` and `python3 scripts/check-bootstrap.py` passed. Tests covered a database with `001-academy`, reapplying the migration, rejection of self-role changes with and without a backup, two reciprocal demotion attempts and deletion of the last linked administrator. The HTTP test verified the selector and responses of `403` for changing one's own role and `404` for the account deletion route.

With authorization, `002-admin-protection` was applied to `neondb` on `preview/dev` and the `COMMIT` was recorded. Verification confirmed both triggers were active, one administrator was linked and there was no other linked administrator profile as a backup. A test that attempted to assign the same role again received the `academy_keep_linked_admin` rejection and ended with `ROLLBACK`. [Test branch](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-young-glitter-bb4xh85c)

Vercel marked the authorized Preview for `89dccd5` ready. The new URL redirected anonymous requests to Vercel Authentication, and the public domain served SPIKE-01 with `200`. At the branch URL, Carmen Demo retained the teacher session, and the `/admin` route showed the expected denial. Signing in as Admin Demo at the new build URL was still needed to check the hosted selector. [Protection deployment](https://vercel.com/catcrok-studio/hackado-480academy/GjmAFYuHwJB2ETSMLLUx5zL2JMQL)

The operator signed in as Admin Demo on that build and confirmed that the Roles selector omitted their account. The real-session page check confirmed the omission of `admin-demo` and the presence of the other four test accounts. The selector was verified in Preview. [Verified dashboard](https://hackado-480academy-2tc90txh6-catcrok-studio.vercel.app/admin)

## 29 November 2026 · P0 · Production preparation

Merge commit `c159b52` was published to `origin/main`. Its tree matches `dev` at `a778567`, and the application files match the tested Preview at `89dccd5`. The Node 22 build with `adapter-node`, 31 unit tests, five P0 HTTP subcases, `git diff --check` and `python3 scripts/check-bootstrap.py` passed. [Promotion commit](https://github.com/Hackado2026-GrupoF/480Academy/commit/c159b5240fc70926fe20ef043a282a9fad4abd96)

`001-academy`, `002-admin-protection` and the synthetic seed were applied to `neondb` on Neon's primary branch. The follow-up query confirmed both migrations, both protection triggers active, four profiles, four courses, five videos and five read grants. The administrator and teacher profiles still needed links to Production identities. [Neon Production branch](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-proud-night-bbe2vo56)

The public domain was still serving SPIKE-01. To publish P0 with email sign-in, the remaining steps were to confirm `NEON_AUTH_COOKIE_SECRET` in Vercel Production and add the exact origin `https://hackado-480academy.vercel.app` to Better Auth on the primary branch. After deploying `c159b52`, check the form and a real session. Vercel retains deployment `0ca9e91` for domain reassignment if the media rehearsal needs recovery. Measuring authenticated-flow usage and V-10 on the audience's device remain pending. [Recoverable deployment](https://vercel.com/catcrok-studio/hackado-480academy/5jY3T9NGkgWmrDfVqS1e7WufTfdx) · [Rehearsal script](TEST_PLAN.md#rehearsal-script-and-delivery-decision)

## 29 November 2026 · P0 · Production release

The operator confirmed the three private Production references in Vercel and authorized the exact pilot origin. Better Auth was verified to show it on Neon's primary branch. Vercel deployed `c159b52` from `main`, marked the build ready in 48 s and assigned the public domain. The previous SPIKE-01 deployment, `0ca9e91`, remains available for recovery. [P0 deployment](https://vercel.com/catcrok-studio/hackado-480academy/CKS678LRoReF5uWEua1PUEZtqWGd) · [Previous deployment](https://vercel.com/catcrok-studio/hackado-480academy/5jY3T9NGkgWmrDfVqS1e7WufTfdx)

The public `/` route redirected with `307` to `/mis-cursos`, which returned `303` to `/acceso`. The form returned `200` and rendered in Chrome. The session endpoint returned `200` with `user: null` and `Cache-Control: private, no-store`. A sign-in attempt with a nonexistent synthetic identity returned `401` without a cookie. The generated deployment URL redirected an anonymous request to Vercel Authentication with `302`. [Pilot domain](https://hackado-480academy.vercel.app/)

**TASK-11 handoff.** Remaining work was to link the synthetic administrator and teacher identities in Production, rehearse real sessions there, measure authenticated-flow usage and complete V-10 on the audience's device. `git diff --check` and `python3 scripts/check-bootstrap.py` passed after recording the deployment. [Rehearsal script](TEST_PLAN.md#rehearsal-script-and-delivery-decision)

The operator registered the three synthetic administrator, teacher and student identities on Neon `main`. All three Production sign-in tests returned `401` with the saved test credentials. Better Auth logged `INVALID_EMAIL_OR_PASSWORD` on that branch. The remaining work was to restore access for those identities, verify their passwords on the public domain and link them to the seeded profiles. [Neon Production branch](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-proud-night-bbe2vo56)

### Restoring access in Production

With operator authorization, the three synthetic Neon Auth identities were replaced on `main`. PostgreSQL confirmed the new registrations and their test sessions. One transaction linked `admin-demo`, `docente-demo` and `alumna-demo` to their verified identities. The local account file was updated with the tested Production credentials. [Neon Production branch](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-proud-night-bbe2vo56)

The public form redirected to “Mis cursos” with `303` for all three profiles. The session endpoint confirmed their `admin`, `teacher` and `student` roles. All three opened the catalog with `200`. Administration returned `200` for the administrator and `403` for the teacher and student. Each test session signed out with `204`, and the session endpoint confirmed `user: null`. Measuring authenticated-flow usage and V-10 on the audience's device remain pending. [Pilot sign-in](https://hackado-480academy.vercel.app/acceso) · [Rehearsal script](TEST_PLAN.md#rehearsal-script-and-delivery-decision)

### Pilot branch synchronization

The `dev` candidate at `d2b80ba` includes release and access recovery evidence. Comparing it with `main` at `c159b52` confirmed that differences were limited to `docs/BACKLOG.md` and `docs/UPDATES.md`. All eleven local task branches were already integrated into `dev`. `git diff --check` and `python3 scripts/check-bootstrap.py` passed. If the new release has an issue, Vercel retains `c159b52` as a domain recovery point. [Reference deployment](https://vercel.com/catcrok-studio/hackado-480academy/CKS678LRoReF5uWEua1PUEZtqWGd)

## 29 November 2026 · Auxiliary branch cleanup

The Git convention requires deleting your own local auxiliary branches after verifying their integration into `dev`. `git diff --check` and `python3 scripts/check-bootstrap.py` passed. [Git and attribution](PROJECT_CONVENTIONS.md#git-and-attribution)

## 29 November 2026 · English documentation

Translated 12 Markdown documents and the descriptive text in the D15 manifest and Codex example. Renamed the catalog contract to `docs/specs/catalog.md` and updated its internal references. Kept the Spanish anchors used by both README files. The bootstrap check now covers the spike README and resolves explicitly named anchors.

`python3 scripts/check-bootstrap.py` verified 175 local links, 52 traceable stories, 20 WebP references and the static D15 scope. A broader audit checked 187 local links across all 19 Markdown files, including the historical project log. `git diff --check` passed. The translation is ready for local review on `main`.

## 30 November 2026 · P1 · Local candidate

Integrated assessments (`cb2ea9f`), video banks and observations (`21b99a2`), and the human forum (`709abc7`) into `dev` with merge commits. Profile, certificate verification and individual progress use the same course permission policy and reputation ledger. The [P1 contracts](specs/p1.md) document current assignment, revision visibility, pinned announcements, timed or manual poll closure and teacher handover. Interests are editable. Weighted recommendations for HU-23/24 await approved ranking weights and signal sufficiency.

| Check | Observed result |
| --- | --- |
| Node 22 build and focused tests | The `adapter-node` build and all 49 tests passed. Fresh and upgraded schemas preserved existing video answers and permissions. Repeating migrations and the seed preserved persisted data |
| Local HTTP | All seven subcases passed. V-06/V-07 issued one certificate after replaying the final attempt and served its minimal verification anonymously. V-08 checked a reader's current message and edit date, a handover teacher's prior versions and control of pre-existing special posts, denial after revocation, one vote, and reputation from video and forum |
| Recovery and migration rehearsal | Reopened the same session after app restart, restored a temporary local database copy and retained progress. The exact P1 migration batch and two synthetic Paint assessments applied successfully to a P0 schema in PGlite |
| Production baseline | Vercel reported `86236ac` ready and serving the public domain. The existing `preview/dev` database reported P0 migrations `001-academy` and `002-admin-protection`. [P0 recovery deployment](https://vercel.com/catcrok-studio/hackado-480academy/3Zxt8LeCotZ3fZyKTfmbSSaPsYPp) |

**Handoff.** Rehearse and verify the integrated candidate in the protected Preview. Record the hosted sessions, V-10 on the delivery domain and the actual browser and device used. [Delivery rehearsal](TEST_PLAN.md#rehearsal-script-and-delivery-decision)

### Protected Preview

Vercel marked `9208f73` ready in Preview from `dev`. On Neon `480AcademyDB-pilot`, the `preview/dev` editor confirmed `COMMIT` for migrations `003` through `006`, two imported video banks and two synthetic Paint assessments. The deployment uses the project’s existing access protection and the preview branch's `neondb`. [Vercel Preview deployment](https://vercel.com/catcrok-studio/hackado-480academy/7GKG8vYqDwwNthu5YbLwhqhdXuLP) · [Neon preview branch](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-young-glitter-bb4xh85c)

Using the existing Neon Auth session in desktop Chrome, Carmen Demo opened Paint and both teaching editors. The forum accepted an announcement and a timed poll and displayed both above discussions. Editing the announcement added a disclosure labelled with the latest edit date, which opened the previous text. Carmen Demo completed the synthetic final test with a score of 100 percent and one attempt. After signing out of the application, the verification route displayed the issued certificate within the protected Preview. [Preview branch URL](https://hackado-480academy-git-dev-catcrok-studio.vercel.app)

Admin Demo opened the administration panel with an authenticated Preview session. Paint denied course editing until Admin Demo received a temporary teaching assignment. The new assignment revealed the earlier revision of Carmen Demo's existing announcement and allowed Admin Demo to unpin it. After removing the temporary assignment, the same forum URL denied access again. Alumno Preview received read access to Paint for the learner rehearsal.

Alumno Preview signed in with Neon Auth and opened Paint through the read grant. The forum showed the announcement's current text and edit date. The body omitted the earlier version and staff publication controls. A timed poll had expired and displayed its results. The student could still post a reply and received an access denial when opening the course editor directly. The final test scored 100 percent on the first attempt. Progress showed an unknown initial assessment, the final grade and an issued certificate alongside the video completion counts.

The three roles completed the hosted Preview rehearsal. The production candidate uses the application tree from `9208f73`. Before the migration, Neon confirmed `001-academy` and `002-admin-protection` on the primary branch's `neondb`. The recovery point was `2026-11-30 02:56:03.768965 UTC`, within the six-hour history window shown in Neon. [Neon Production branch](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-proud-night-bbe2vo56)

### Production release

Neon committed `003-p1-profile`, `004-p1-assessments`, `005-p1-video-activities` and `006-p1-forum` on the primary `neondb` in one transaction. The verification query showed all six migrations, two imported video banks and two synthetic Paint assessments. The release merge `55f0944` was published to `main` with all four co-author trailers. Vercel marked that commit ready and assigned the public domain. [Production deployment](https://vercel.com/catcrok-studio/hackado-480academy/9adthCkjGjashvyqxDhBPu1CuRGY) · [Public pilot](https://hackado-480academy.vercel.app) · [P0 rollback deployment](https://vercel.com/catcrok-studio/hackado-480academy/3Zxt8LeCotZ3fZyKTfmbSSaPsYPp)

| Production check | Observed result in desktop Chrome or a fresh HTTP request |
| --- | --- |
| Evaluations and certificate | Lucía Demo scored 100 percent on the first final attempt. The application issued the certificate and showed one attempt remaining. A fresh HTTP request without a session returned `200` with verified status and the synthetic holder. The rendered certificate omitted the email. An unknown identifier returned `404` |
| Forum and course authorization | Lucía Demo created a synthetic thread and posted a reply. Both remained visible after reloading. Opening the teacher editor directly returned the access-denied screen |
| Playback, progress and reputation | The vertical Paint video played through the attention cue and reached 21.84 seconds. The answer produced one video reputation point and the first-video-answer badge in the profile. Progress showed an unknown initial assessment, a 100 percent final grade, the issued certificate and the watched video count |

**Remaining verification.** V-10 on a physical mobile device is pending. Teacher handover and revision visibility were verified in protected Preview. Poll voting, rating correction and reputation idempotency were exercised by the local suite. [Test plan](TEST_PLAN.md#rehearsal-script-and-delivery-decision)

## 30 November 2026 · P2 · Integrated candidate

Integrated analytics (`976c902`), identity (`2aac64f`) and learning (`3892b61`) with merge commits. The controlled seed and the active capture path share the same learning event store. The release includes the administration charts and account table, per-course model assignments, Google linking, encrypted account recovery, mixed question banks and the certificate request. The [P2 contract](specs/p2.md) records the changes to pupil and staff projections. The [post-pilot backlog](BACKLOG.md#post-pilot-blockchain) records the two blockchain phases.

| Check | Observed result |
| --- | --- |
| Node 22, serialized PGlite suite | All 62 direct tests passed with the Wasm compiler limited on the Windows host. Focused runs exercised old-schema upgrade, cutoff isolation, append after reset, reproducible model and grade, Google account binding, shared banks, initial lockout, both certificate rules, account backup and restoration, and scheduled forum race checks |
| Local HTTP | All seven subcases passed, eight test results including the parent. The report shows the authorized learner's scalar grade. Public verification, forum handover and the existing student and teacher restrictions passed |
| Bootstrap | The Windows `python` launcher verified 214 local links, 52 stories, 20 local WebP references and the static D15 scope. `git diff --check` passed |

**Hosted acceptance.** Vercel builds apply the additive migrations against the Neon branch assigned to that environment before compilation. Run the protected Preview and verify the release before publishing. Hosted Google, provider traffic, backup mail and the scheduler require configured private references and separate evidence. Initialization is an explicit operator action because it replaces the active analytics history. [Operations](../README.md#operar-los-datos-de-p2)

### Protected Preview and Production

Vercel marked `3da7bff` ready in protected Preview from `dev` after a 53-second build. The existing synthetic learner session opened the updated profile and registered the mint interest on a previously issued certificate. The profile showed the persisted status and direct navigation to Administration was denied. The account methods screen reported that Google linking awaited its configuration. [Preview deployment](https://vercel.com/catcrok-studio/hackado-480academy/Btzotp2J9jZHnPoasauqMNGXYL7y)

The merge `67d206a` on `main` matched the Preview application tree and retained all four co-author trailers. Vercel reported Production ready and assigned the public domain. The build used the additive migration command before compiling. A synthetic learner session opened the new profile and the published Paint course with its existing certificate, and Administration rejected the learner. The Node and Vercel adapter builds passed locally. The Vercel adapter emitted optional dependency warnings for native Postgres and Cloudflare paths. The prior P1 deployment remains the release recovery point. [Production deployment](https://vercel.com/catcrok-studio/hackado-480academy/4n2szrABJDCH8uqbPxgjztrBpQVk) · [Public pilot](https://hackado-480academy.vercel.app/) · [P1 recovery deployment](https://vercel.com/catcrok-studio/hackado-480academy/9adthCkjGjashvyqxDhBPu1CuRGY)

**Report cadence follow-up.** A further PostgreSQL check caught an ambiguous parameter when saving the cadence. The typed parameter and a new regression check passed with the other three P2 operations tests. The test covers model assignment, a due report, one notice per cutoff and suspension on removal of the model.

Vercel marked the correction merge `6af77f7` on `main` ready in Production and assigned the same public domain. The synthetic learner session reopened the catalog and its accessible course after the change. The focused operations suite passed all four tests after the correction. [Verified deployment](https://vercel.com/catcrok-studio/hackado-480academy/4keShkszres9PgzpWGVQk9KS5HgQ)

**Open checks.** Production initialization was left for the explicit administrator action. Google was unavailable in the live profile pending environment configuration. Local verification used fixtures or mocks for AI, scheduled delivery, backup mail and Neon identity deletion. Their live checks require the authorized hosted configuration. Live administrator and teacher walkthroughs and V-10 on a physical mobile device remain pending. [Operations](../README.md#operar-los-datos-de-p2) · [Test plan](TEST_PLAN.md)

### P2 · Production metrics initialization

With operator authorization, the Production administrator previewed the reset with seed `piloto-p2`. The preview counted 14 existing events and four eligible profiles across two courses. The confirmation replaced those 14 events with 300 simulated events. The existing control was below the charts. **Generar métricas sintéticas** now has a direct entry in the Administration menu and the metrics overview. The generator shows the scope of the replacement up front and keeps the preview, confirmation and result together. [Pilot generator](https://hackado-480academy.vercel.app/admin#generar-metricas) · [V-12](TEST_PLAN.md)

The Node adapter build and 11 focused test results passed. The HTTP test exercises the new entry, scoped feedback, administrator-only actions and explicit confirmation. It checks that grades, certificates and saved progress survive and that a subsequent course visit adds a captured event to the initialized history. Bootstrap verified 217 local links, 52 stories and 20 local WebP references. The diff whitespace check passed.

Vercel marked `c86e7c5` ready in protected Preview and denied Administration to the learner session. The matching application tree went live on the public domain with `7c7e0ac`. The Production administrator opened the new shortcut, saw the Production warning and previewed 301 events with the confirmation still visible at the generator anchor. The chart showed that a Welcome visit after initialization added one captured event alongside the 300 simulated events. [Preview deployment](https://vercel.com/catcrok-studio/hackado-480academy/4Vp9Xy8zeCVPzaWVWeFTmnSWFotf) · [Production deployment](https://vercel.com/catcrok-studio/hackado-480academy/FN5iKu2g8NEg7w5zFpjFcrwaPweQ)

## 30 November 2026 · Stitch v02 and profile design

Group F authorized a documentation update directly on `main`. The v02 ZIP adds a notebook canvas and dark variants. The application handoff prioritizes the desktop Administration sidebar with the published destinations from `7c7e0ac`, including the direct metrics generator link. The requested profile extension adds a default graduate silhouette and a clearer summary. Application implementation awaits Group F's review of the parallel work plan. [Design](../DESIGN.md) · [Administration](../DESIGN.md#administration-navigation) · [Profile](../DESIGN.md#profile-extension) · [V-14](TEST_PLAN.md).

The ZIP contained 20 light HTML screens, eight dark HTML screens and three Markdown files. The archive checksum, CRC, relative paths and absence of symlinks were verified. Its design and extracted requirements informed the specification. The original snapshot's checksum is preserved under `fallback.previous_snapshot`. [Manifest](mcp/stitch.json).

Tailwind 3.4.17 rebuilt the 28 stylesheets from the export's configuration data. Edge rendered with the export scripts disabled, remote requests blocked, local Figtree and Material Symbols, and eight neutral video frames in place of hosted stills. All 28 WebPs decoded. The light and dark canvases, fullscreen canvas, expanded menu and the Administration sidebar were visually checked. [Local inventory](../DESIGN.md#screens-and-local-references).

`python scripts/check-bootstrap.py` on Windows verified 239 local links, 52 traceable stories, 28 WebP references and the static D15 scope. `git diff --check` passed. The documentation diff contains no application or deployment files.

Static contrast calculations found minima of 5.69:1 for light text, 5.47:1 for dark text and 3.41:1 for control outlines across their documented surfaces. All documented semantic container pairs met 4.5:1. Rendered application contrast, input states and video overlays remain part of V-05 and V-14.

The local export supplied the design evidence for this update. Live comparison with the declared project remains pending under D15, which requires verified isolation or operator acceptance of the residual scope risk. [MCP contract](MCP.md).

## 30 November 2026 · Stitch v02 implementation

Group F approved implementation and release with the two-state appearance switch at the top right. The candidate at `83002b5` integrates appearance and profile (`2e36766`), Administration (`2c98903`), learning (`5259b55`), playback (`255fa42`) and teaching (`be6a833`). The switch reads the current browser preference before hydration, uses light mode when detection is unavailable and stores a manual choice in that browser. [Appearance](../DESIGN.md#appearance) · [Test plan](TEST_PLAN.md).

Administration uses the Stitch sidebar layout with the five destinations already in Production. The lesson player keeps a light translucent palette over the image and adopts the selected theme for cards below or beside the video. The thematic course view uses an authorized course projection for the topic list and retains one logged visit for a valid topic. Teaching surfaces keep the canonical order, existing actions, and the three individual report states. [Administration](../DESIGN.md#administration-navigation) · [Player](../DESIGN.md#player-and-attention-questions).

The default profile avatar was generated with built-in ImageGen and encoded to a 160 × 160 WebP with transparency for the 64 px and 80 px slots. [Avatar](../static/avatar-graduado.webp) · [Profile](../DESIGN.md#profile-extension).

```text
Use case: illustration-story. Asset type: small default account avatar for an educational website. Make a simple monochrome charcoal silhouette of a generic gender-neutral person from the shoulders up, facing forward, wearing a clearly recognizable square graduation cap with a small tassel. Flat filled icon-like silhouette, smooth clean shapes, no facial features, no outlines, no shading, no gradients, no text, no frame, and genuine transparent background. Center the square composition and use generous even transparent margins so it remains legible when shown as a 64-pixel circular avatar.
```

| Check | Observed result |
| --- | --- |
| Node adapter build | The complete candidate compiled successfully |
| Direct and HTTP tests | 63 direct tests and nine HTTP results passed. The HTTP checks covered access denial, scoped teaching, topic navigation and recording one authorized visit, video activity, certificate verification, forum handover, metrics preview and confirmation, and recovery |
| Bootstrap and Git whitespace | `python scripts/check-bootstrap.py` verified 245 local links, 52 stories, 28 WebP references and the static D15 scope. `git diff --check` passed |
| Edge with synthetic accounts | Confirmed initial system theme before hydration, light fallback, the top-right keyboard and pointer switch, browser persistence across navigation, reload and sign-out, the default profile silhouette, and the desktop course master–detail view. Checked the Administration sidebar in both themes, the keyboard and direct generator link, denial with other roles and reflow at 320 and 390 px |
| Teaching and playback | The teacher views passed checks in both themes at 320, 390 and 1440 px. The local rehearsal observed a persisted canonical reorder, an insufficient-data report and denial to an unassigned administrator. Playback in Edge retained the same video node, dimensions, time and pending question in all four placements and in container fullscreen. Native iOS fullscreen remains pending |

Vercel marked `b17404d` ready in protected Preview. Chrome opened the hosted sign-in page in the device's dark theme. The switch changed it to light and the choice persisted on reload. [Preview deployment](https://vercel.com/catcrok-studio/hackado-480academy/CRdo9fvp7eZES9FhPvzzkzMHM2Zx).

Production release `da6e950` on `main` retained all four co-author trailers and matched the Preview application tree. Vercel marked the release ready and assigned the public domain. An anonymous HTTPS check received `200` from `/acceso` with the appearance switch and its first-paint script, `303` from `/admin` to sign-in and `200 image/webp` from `/avatar-graduado.webp`. Signed-in role and metrics checks used the synthetic local rehearsal. The previous `7c7e0ac` deployment is the recovery point for reassigning the public domain. [Production deployment](https://vercel.com/catcrok-studio/hackado-480academy/BJDnHNZzYXG5pCdpEtu1xGkNiMji) · [Public pilot](https://hackado-480academy.vercel.app/) · [Recovery deployment](https://vercel.com/catcrok-studio/hackado-480academy/FN5iKu2g8NEg7w5zFpjFcrwaPweQ).

## 30 November 2026 · Post-pilot avatar backlog

Group F added TASK-18 for profile avatar personalization and its display on platform-issued certificates. Implementation is outside the pilot and depends on reviewing storage and delivery costs for user-uploaded images. `python scripts/check-bootstrap.py` and `git diff --check` passed. [Backlog](BACKLOG.md#post-pilot--profile-and-certificates).

## 30 November 2026 · Hosted P2 integration rehearsal

The operator added the OpenAI key in Vercel Preview. The `dev` configuration allowlists `gpt-4.1-mini` through Chat Completions and specifies the HTTPS origin for Google. Vercel deployed `e2c327f` to protected Preview. The administrator could select the OpenAI model and the initial connection check returned the generic `502`. The test used a synthetic payload. Google credentials are pending. [Preview deployment](https://vercel.com/catcrok-studio/hackado-480academy/7sZjZjzyJiKr1pQPia4hZCeuFsWh).

The administrator's test now shows the provider's HTTP status and a corresponding troubleshooting hint. It discards the provider error body and uses the existing generic feedback in teaching workflows. All 11 focused operations and identity tests passed, including the mocked provider rejection. `python scripts/check-bootstrap.py` and `git diff --check` passed. [P2 contract](specs/p2.md#provider-configuration-and-execution).

Vercel marked `aac1dee` ready in protected Preview. The real OpenAI connection check returned HTTP `429`, which requires checking the API project's available quota or rate limits. The administrator saved `gpt-4.1-mini` for the question-bank function in Welcome. The same profile is assigned to teach that course and created the assessment-only bank **Ensayo de preguntas P2** with a manual item. A successful provider response and insertion of a generated item remain pending. Google Preview uses `/acceso/google/retorno` on the `dev` domain and awaits its OAuth client. Production continues serving `da6e950`. [Preview deployment with diagnosis](https://vercel.com/catcrok-studio/hackado-480academy/A5mLssMXD5BhhWoiiWwnWNTEAJhW).

In the same Preview, the assigned teacher enabled weekly reports for Welcome after Administration assigned the patterns model. **Procesar pendientes** created one in-app notice using the local reporting pipeline. The link opened the selected cutoff, and the synthetic learner's scalar report displayed **Datos insuficientes**. Automatic dispatch and real provider-driven moderation and pattern review remain to be verified.

The operator workflow created a batch of 72 fictional students in Preview and granted reading on **Cómo observar un proceso** to all 72. The confirmed Preview reset replaced eight events with 9,322 simulated events for 77 profiles and two courses. The recalibration panel showed version 1 active and experimental on that course, with 54 fit examples and 10 validation examples for the success model. The teacher regenerated the Welcome report notice from the new history. Administration assigned the patterns model to the calibrated course for a later real provider test. [Course metrics in protected Preview](https://hackado-480academy-git-dev-catcrok-studio.vercel.app/admin?curso=pintura#metricas).

**Google Preview acceptance.** The operator configured an OAuth web client for the protected `dev` origin and saved its two credentials in Vercel Preview. Vercel marked `6116467` ready. The operator completed **Continuar con Google** with a Google-controlled address that had no academy profile. The callback opened **Mis cursos** as a student with Welcome access. The account methods screen showed Google linked and offered password enrollment. After sign-out and a second Google sign-in, the session endpoint returned the same academy profile ID and student role. Production still needs its own authorized OAuth client and live check. [Google Preview deployment](https://vercel.com/catcrok-studio/hackado-480academy/C37HbJPiBVpCcKsHDVHbe4KyKcfM) · [Identity contract](specs/p2.md#identity-batches-and-account-management).

**Google Production preparation.** Vercel Production now has `ACADEMY_GOOGLE_ORIGINS` set to the public pilot origin. The OAuth web client for the separate Production project must register `https://hackado-480academy.vercel.app/acceso/google/retorno`. The operator supplies `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` for Production, then the existing release needs a redeploy and a live sign-in check. Chrome confirmed the current public sign-in form and that it still awaits Google activation. A public Google launch also requires brand verification and a public homepage linking to terms and a privacy policy on a verified domain. The current sign-in page does not display those links. [Pilot access](https://hackado-480academy.vercel.app/acceso) · [Vercel environment configuration](https://vercel.com/docs/environment-variables/managing-environment-variables) · [Google OAuth policy](https://developers.google.com/identity/protocols/oauth2/policies).

**Google Production deployment.** The operator saved the OAuth credentials for Production. Vercel built `main` at `2e143c9` in 57 seconds and assigned the public domain. The public sign-in form displayed **Continuar con Google** alongside email and password. The button reached Google's account chooser, which accepted the authorization request and redirect URI. The operator's sign-in and the resulting academy session remain to be verified. [Production deployment](https://vercel.com/catcrok-studio/hackado-480academy/GTiRBufbUJVsBMYL5FTbeUhQj3GZ) · [Pilot access](https://hackado-480academy.vercel.app/acceso).

**Google Production acceptance.** The operator completed authorization with the test Google identity. The callback opened **Mis cursos** on the public domain as a student with Welcome access. The account methods page showed the expected email, Google linked and the option to add a password. After sign-out and a second Google sign-in, the session endpoint returned the same production profile ID and student role. [Production deployment](https://vercel.com/catcrok-studio/hackado-480academy/GTiRBufbUJVsBMYL5FTbeUhQj3GZ).

**Gemini Preview acceptance.** The operator supplied `P2_AI_GEMINI_KEY` for the free-tier Preview trial. The `dev` provider list retains OpenAI and adds `gemini-3.1-flash-lite` through Gemini's Chat Completions endpoint. Vercel marked `da7060e` ready. The administrator's connection check succeeded. The teacher generated one difficulty-1 question in **Ensayo de preguntas P2**, and a reload preserved it alongside the manually authored item in the same bank. The generated item was labeled **Generada con IA** and **Por revisar**. The administrator then ran a pattern review on the calibrated synthetic cohort in **Cómo observar un proceso**, and the saved result showed an experimental summary. A timed forum reply and private alerts are outstanding hosted checks. [Preview deployment](https://vercel.com/catcrok-studio/hackado-480academy/BD1rAmcLQ1o9jgd2eQMQdcTZHYQ9) · [Gemini compatibility](https://aistudio.google.com/docs/openai).

**Gemini Production acceptance.** The operator supplied `P2_AI_GEMINI_KEY` for Production. The Production `P2_AI_PROVIDERS` configuration lists `gemini-3.1-flash-lite` and retains OpenAI for future credential setup. Vercel redeployed `main` at `2e143c9` and assigned the public pilot domain. On that domain, **Probar modelo elegido** displayed **El modelo respondió a la comprobación.** after a synthetic request to Gemini. The model is available for assignment by course and function in **Modelos de IA**. [Production deployment](https://vercel.com/catcrok-studio/hackado-480academy/J1pQB7txgf6s5ahdCDJDPFAhnXkS) · [Administration](https://hackado-480academy.vercel.app/admin#modelos).

## 30 November 2026 · Teacher video upload

Branch `joel/alta-videos` from `dev` at `32818a6`. The assigned teacher can add a video at the end of a flat course list or of an existing topic from the course editor. The server validates title, HTTPS file URL from an authorized origin, format (`video/webm`, `video/mp4` or `video/ogg`), dimensions, duration, source page, attribution and license. `ACADEMY_VIDEO_ORIGINS` sets the authorized origins and defaults to Wikimedia. The form can read width, height and duration from the file in the browser before saving. Administrators without an assignment, other teachers and learners are denied. Welcome does not accept videos. [Editing service](../src/lib/server/edicion.mjs) · [Architecture](ARCHITECTURE.md#identity-and-permissions) · [README](../README.md#operar-los-datos-de-p2).

| Check | Observed result |
| --- | --- |
| Focused tests | `tests/edicion-videos.test.mjs` covers validation, origin configuration, flat and topic positions, learner playback after a read grant and denial without assignment. `npm test` passed 71 tests |
| Node build and HTTP | The Node adapter build passed. `npm run test:app` passed all nine results, including denial to the unassigned administrator, rejection of an unauthorized origin and the learner seeing the new video last |

**Open checks.** The form was not checked in a browser or on mobile. Creating topics in an empty thematic course, editing or removing a video and uploading files remain outside this change. Hosted environments need `ACADEMY_VIDEO_ORIGINS` only to allow origins other than Wikimedia.
## 30 November 2026 · Demonstration catalog and course administration

Administration shows publication state and opens the assigned editor from each course row. An administrator can take the assignment from the same row. The appendix import creates and publishes five courses with four topics, 18 clips and 23 reviewed questions, including an assessment-only bank per course. The initial test uses difficulty 1, the final uses up to difficulty 3 and allows two attempts. Four courses require a best final score of at least 70% for the certificate. The mechanisms course requires all videos to be watched. [Catalog contract](specs/catalog.md#course-administration) · [Appendix](bitacora/480Academy-anexo-videos-demostrativos.md).

Public range requests returned 206 with the expected video types for the 18 selected files, including the two Internet Archive MP4s. Wikimedia's video metadata provides verified 480p variants for the two drawing clips. The history films are labeled for the adult demonstration. [Wikimedia video metadata API](https://www.mediawiki.org/wiki/Extension:TimedMediaHandler/API) · [Democracy metadata](https://archive.org/metadata/democracy_1945) · [Despotism metadata](https://archive.org/metadata/Despotis1946).

The Node build, 64 direct tests and 10 HTTP tests passed. V-15 verified the draft-to-published workflow, the repeatable import, edit and read permissions, denial of unauthorized and stale deletions, and permanent removal of a course with activity and an issued certificate in a disposable database. Welcome and the adjacent course remained accessible. [V-15](TEST_PLAN.md) · [HTTP checks](../tests/integration/p0-http.test.mjs).
