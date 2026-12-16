# org-workflows

Shared checks that the org's required workflows call, among them Bumpy's malware and provenance checks.

| Path | What it does |
|---|---|
| `.github/workflows/malware-check.yml` | Required workflow: red on new known-malicious or vulnerable lockfile entries, on sources outside the public registry, and on Bumpy updates under the release age |
| `.github/workflows/bumpy-provenance.yml` | Required workflow: green for a pure Bumpy version bump. Every other PR, people's included, stays red until a person with write access approves its head commit and the check is re-run. Always red when a commit claims to be Bumpy's and is not |
| `malware-check/`, `provenance/` | The actions those workflows call |
| `diff-gate/` | Action for dependency catch-up PRs, called by a repo's own workflow: red on a new supply-chain exception, a version under the release age, or an unnamed new direct dependency |

An org ruleset decides which repos run the two workflows. This repo is
public because a public repo can only call workflows and actions from a public repo.

The `.js` files are bundles built in [lifinance/bumpy](https://github.com/lifinance/bumpy) with `bun run bundle`.
Change the source there and copy the bundle here; CI in `lifinance/bumpy` fails when a bundle is stale.
