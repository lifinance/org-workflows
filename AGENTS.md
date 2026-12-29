# org-workflows

Shared checks that LI.FI org rulesets require on covered repos: Bumpy's malware check and provenance check, and the agent docs guard. Whatever
lands on `main` runs inside the required workflows of every covered repo, with that repo's token.

## Layout

- `.github/workflows/`: the required workflows (`malware-check`, `bumpy-provenance`, `agent-docs-guard`); org rulesets pick the repos. `agent-docs-guard-tests.yaml` is this repo's own CI, not a required workflow.
- `tests/agent-docs-guard/`: Bash suites for the guard, whose script is inline in `agent-docs-guard.yaml`.
- `malware-check/`, `provenance/`: the composite actions those workflows call.

## Build and test

The guard has its tests here; run them from the repo root with `yq`, `jq`, `shellcheck`, `actionlint` and Node 26:

```bash
shellcheck -x -S style tests/agent-docs-guard/*.sh && actionlint .github/workflows/agent-docs-guard*.yaml
bash tests/agent-docs-guard/test-parity.sh && bash tests/agent-docs-guard/test-check.sh
```

A new `docs.budget` override in the ai-readiness `repos.yaml` needs `SCORER_DIR=<ai-readiness checkout> bash tests/agent-docs-guard/test-parity.sh --regen` and the same edit to `BUDGET_OVERRIDES` in the workflow.
Where the guard deliberately reads more than the scorer, the guard's result for that case goes in `expected-deviations.json`; `--regen` leaves it alone.

For the two Bumpy checks the source and tests live in `lifinance/bumpy`: change `src/` there, run
`bun run typecheck && bun test && bun run bundle`, and `org-workflows/malware-check/test.sh` with `osv-scanner`
installed. Then copy that repo's `org-workflows/` folder here unchanged.

## Must not change

- The guard must never fail a check: every step that can fail stays `continue-on-error` and the findings only comment.
- Never edit `malware-check/lockfile-guard.js` or `provenance/provenance.js` by hand: they are bundles.
- Pin every third-party action to a full commit SHA. Keep workflow `permissions` at `contents: read`; only the guard job also has `pull-requests: write`, to comment.
- Workflow and action paths are referenced by the org ruleset; renaming one turns every covered PR red.
