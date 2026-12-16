# org-workflows

Shared checks that LI.FI org rulesets require on covered repos: Bumpy's malware check and provenance check. Whatever
lands on `main` runs inside the required workflows of every covered repo, with that repo's token.

## Layout

- `.github/workflows/`: the two required workflows; org rulesets pick the repos.
- `malware-check/`, `provenance/`: the composite actions those workflows call.
- `diff-gate/`: composite action for dependency catch-up PRs; no required workflow calls it.

## Build and test

There is no build or test here. The source and tests live in `lifinance/bumpy`: change `src/` there, run
`bun run typecheck && bun test && bun run bundle`, and `org-workflows/malware-check/test.sh` with `osv-scanner`
installed. Then copy that repo's `org-workflows/` folder here unchanged.

## Must not change

- Never edit `malware-check/lockfile-guard.js`, `provenance/provenance.js` or `diff-gate/diff-gate.js` by hand: they are
  bundles.
- Pin every third-party action to a full commit SHA. Keep workflow `permissions` at `contents: read`.
- Workflow and action paths are referenced by the org ruleset; renaming one turns every covered PR red.
