# Project conventions

**Project** · 480Academy, Group F's educational web prototype with symbolic reputation for Hackado 2026. The working documentation is in English. The interface, README files and historical project records retain their original language. The repository owner and Group F retain authority over scope, access, budget, acceptance and deployment. [PRD](PRD.md) · [Agreement sheet](bitacora/Hoja%20de%20acuerdos.pdf).

The project applies experimental SDD Bootstrap v0.2, D01–D15, to an existing GitHub repository. This project trials D11–D15. Release stages, final stack selection and hosting approval are group decisions. [Pinned experimental revision](https://github.com/s1vh/sdd-bootstrap-skill/tree/6785b67decec54adb3a5f68fe64eeda45503b100).

## Guides and sources

| Document | Responsibility |
| --- | --- |
| [README](../README.md), [AGENTS](../AGENTS.md), [CONTRIBUTING](../CONTRIBUTING.md) | Entry point, selective context loading and collaboration |
| [PRD](PRD.md), [project log](bitacora/) | Demo scope and priorities, user stories and historical sources |
| [DESIGN.md](../DESIGN.md), [references](design/stitch/) | Visual identity, interaction and Stitch design evidence |
| [Architecture](ARCHITECTURE.md), [catalog contract](specs/catalog.md), [MCP](MCP.md) | Technical boundaries, testable rules and optional access to external resources |
| [Backlog](BACKLOG.md), [tests](TEST_PLAN.md), [updates](UPDATES.md) | Dependencies, verification criteria and observed work |

Keep historical sources identifiable. When sources conflict, review the source and record the impact on scope or testing. Update affected conventions, paths, contracts and criteria in the same change. Keep the task log in the repository with enough context for another session to pick up the work.

Treat teacher handover as a current course assignment. Apply teacher actions to existing course records, including revisions, announcements and polls. When changing forum routes or projections, test current membership, access immediately after assignment and access after revocation. Follow the [P1 handover contract](specs/p1.md#course-access-and-teacher-handover) and [V-08](TEST_PLAN.md).

<a name="git-y-atribución"></a>

## Git and attribution

- The repository preserves its history. `dev` is the working integration branch. `main` is the stable line under human control. Create task branches from `dev` and review the documentation relevant to the change.
- Agents may integrate assigned, completed tasks locally with `git merge --no-ff` after running the relevant inexpensive checks. Preserve original commits, authorship and source SHAs. Record the branch, requirement or task, test results and limitations. Keep branches with unique work or pending review or verification.
- After merging your own auxiliary branch into `dev`, verify that its tip is an ancestor of `dev` and delete it locally with `git branch -d <branch>`. If integration requires resolving a conflict or other issue, keep the branch until the problem is resolved and the merge is verified.
- Publish or remove remote branches as authorized and verify the result. Promotion to `main`, history rewrites, spending and publishing the app require specific authorization. Deploy from an approved `main` commit. Use `dev` and task branches for local rehearsals.
- Record the actual author and committer. Add a trailer for each agent that contributed to the commit. For Sol, use `Co-authored-by: Sol (GPT-6.2) @ Codex <sol-480academy@agents.invalid>`. Use the same format for any subagents, with their actual identity, model and platform when known, and an unambiguous project mailbox under `.invalid`.
- Review `.gitignore` when introducing paths for credentials, caches or data. The bootstrap checks the current exclusions. Track lockfiles, migrations and reviewed synthetic fixtures when introduced.

## Harness and evidence

| Component | Application |
| --- | --- |
| Guidance | Routing through [AGENTS.md](../AGENTS.md), scoped tasks, and contracts and sources in Git |
| Initial checks | `python3 scripts/check-bootstrap.py`, `git diff --check`, local visual review and ancestry verification |
| Implementation checks | Focused unit and integration tests based on risk. Prioritize catalog invariants, per-resource roles, attempts and telemetry. Keep reproducible commands for the checks actually introduced |
| Operating limits | Human authorization for releases, deployment, spending and credentials. Verify permissions on the server during implementation. Follow the D15 contract and use local mode by default |
| Handoff | Record the requirement or task, SHA, files, observed result, limitations and first outstanding action in the PR or updates. Record the causes of recurring failures and add the smallest check that catches them |

Use the [event notes](https://hackado2026-grupof.github.io/apuntes-harness-engineering/) as a reference for guidance, checks and limits. The bootstrap provides a local check. Installing CI, hooks, branch permissions and execution rules depends on authorization and technical verification. Evaluate repository rules and tool configuration separately.

Run focused checks on completed changes. If an extensive balancing, simulation or playtesting campaign for gamification is proposed, identify a stable `dev` checkpoint and obtain explicit authorization before running it. Unit tests for reputation, security and data are routine checks. Demo acceptance records all critical checks or an exception approved by Group F.

## Secrets, data and licenses

The authorized operator is responsible for credential custody. Keep `/.secrets/`, `/secrets/`, environment files and keys out of Git. Agent access to these stores requires explicit authorization limited to the purpose. Git exclusions reduce accidental publication. Apply tool and host access restrictions. If a secret is exposed, stop the affected workflow and report it without repeating the value.

Preserve the [existing Apache 2.0 license](../LICENSE). External media retain their original licenses and attribution. The [appendix](bitacora/480Academy-anexo-videos-demostrativos.md) records provenance and outstanding checks. The board references were reconstructed as interface images from the supplied ZIP, with external material replaced. Confirm the rights to any new asset before redistribution.

For external access, record the purpose, resources, operations, secret reference, verified or unknown effective scope, evidence and local fallback. [MCP.md](MCP.md) records the observed Stitch contract. Consult sources where specific changes or risks warrant it. Keep the solution portable across agents and clients.
