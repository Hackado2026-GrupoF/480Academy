# Contributing to 480Academy

Choose a task from the [backlog](docs/BACKLOG.md), review its acceptance criteria and create a short-lived branch from the current `dev`. If a task introduces a shared contract, coordinate inputs, outputs and tests with the people working on dependent modules.

```sh
git fetch origin
git switch dev
git pull --ff-only origin dev
git switch -c feat/TASK-01-catalogo
```

In a fresh clone, `git switch dev` can set up tracking of `origin/dev`. Check your branch before editing. See [AGENTS.md](AGENTS.md) and the [project conventions](docs/PROJECT_CONVENTIONS.md).

1. Keep changes focused and check the affected cases. For this documentation baseline, run `python3 scripts/check-bootstrap.py` and `git diff --check`.
2. Record the task, requirement, commands and observed results in the PR or [UPDATES.md](docs/UPDATES.md). Document limitations and leave handoff context for outstanding work.
3. Integrate verified changes locally with `git merge --no-ff <branch>` on `dev`. For remote collaboration, publish to authorized branches and use a PR targeting `dev` with a merge commit when review is needed. Verify that your merged branch's SHA is an ancestor before deleting it locally. Keep branches belonging to others or needed by an open PR.
4. Review release proposals with Group F. Promotion from `dev` to `main` and deployment require explicit authorization. Record the stable SHA, critical checks and recovery instructions.

When a repeatable check fails, fix the cause and consider adding the smallest check that would catch the regression. Use the repository and concrete evidence to recover context between sessions.
