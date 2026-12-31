# org-workflows

Shared checks that the org's required workflows call, among them Bumpy's malware and provenance checks.

| Path | What it does |
|---|---|
| `.github/workflows/malware-check.yml` | Required workflow: red on new known-malicious or vulnerable lockfile entries, on sources outside the public registry, and on Bumpy updates under the release age |
| `.github/workflows/bumpy-provenance.yml` | Required workflow: red when a commit claims to be Bumpy's and is not, or when Bumpy's commits change more than versions |
| `.github/workflows/agent-docs-guard.yaml` | Required workflow: advisory PR comment when a PR adds a `CLAUDE.md` or gives an old one its own rules, leaves the root `AGENTS.md` missing, empty or an unedited template, or grows the agent docs over the repo's budget (8,192 B by default). The optional `feedback-contact` input (callers through `workflow_call` only) names whom to tell when the comment is wrong. Never blocks; its tests are in `tests/agent-docs-guard/` |
| `malware-check/`, `provenance/` | The actions those workflows call |

An org ruleset decides which repos run these workflows. This repo is
public because a public repo can only call workflows and actions from a public repo.

The `.js` files are bundles built in [lifinance/bumpy](https://github.com/lifinance/bumpy) with `bun run bundle`.
Change the source there and copy the bundle here; CI in `lifinance/bumpy` fails when a bundle is stale.
