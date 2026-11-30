# 480Academy · Instructions for agents

Repository for Group F's prototype for 30 November 2026. Start with the assignment and consult the relevant sections.

| Work | References |
| --- | --- |
| Scope, dependencies or first task | [PRD](docs/PRD.md) · [Backlog](docs/BACKLOG.md) |
| Interface and playback | [DESIGN.md](DESIGN.md) · [Tests](docs/TEST_PLAN.md) |
| Catalog and ordering | [Catalog contract](docs/specs/catalog.md) |
| Assessments, profiles and forum handover | [P1 contracts](docs/specs/p1.md) |
| Permissions, persistence and deployment | [Architecture](docs/ARCHITECTURE.md) |
| Collaboration and handoff | [Conventions](docs/PROJECT_CONVENTIONS.md) · [Evidence](docs/UPDATES.md) |
| Stitch reference | [MCP contract](docs/MCP.md) · [Local design](DESIGN.md#screens-and-local-references) |

- Create task branches from `dev`. Integrate completed, verified changes with a merge commit. Promotion to `main` and deployment require specific authorization. See [CONTRIBUTING.md](CONTRIBUTING.md).
- Run `python3 scripts/check-bootstrap.py` when changing documentation or design references. Run the relevant focused checks when changing code. Record results and outstanding work in [UPDATES.md](docs/UPDATES.md).
- Verify roles and permissions on the server for each user and course. Preserve the distinction between administration and assigned teaching. Use synthetic data and preserve historical documents.
- Explicit, narrowly scoped human authorization is required to open, inspect, index, copy or transmit `/.secrets/`, `/secrets/`, credentials or credential values. Keep references without values in tracked files. If a secret appears, stop the operation and report it without reproducing it.
- Use the local design by default. For remote Stitch access, consult the D15 contract, limit IDs and operations to the authorized scope, and stop if the account, resource or origin is unexpected. Configuration samples are inactive.
- Escalate discrepancies in scope, security or spending with the source and impact. Update the affected specification, test and documentation path in the same change.
