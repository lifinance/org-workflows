# org-workflows

Shared checks that the org's required workflows call, among them Bumpy's malware and provenance checks.

| Path | What it does |
|---|---|
| `.github/workflows/malware-check.yml` | Required workflow: red on new known-malicious or vulnerable lockfile entries, on sources outside the public registry, and on Bumpy updates under the release age |
| `.github/workflows/bumpy-provenance.yml` | Required workflow: red when a commit claims to be Bumpy's and is not, or when Bumpy's commits change more than versions |
| `.github/workflows/agent-docs-guard.yaml` | Required workflow: advisory PR comment when a PR adds a `CLAUDE.md` or adds text to an old one, removes, empties or breaks an `AGENTS.md`, leaves the root one an unedited template, or grows the agent docs over the repo's budget (8,192 B by default). A PR that touches no agent docs gets no comment, also in a repo without a root `AGENTS.md`: that goes to the step summary. `FEEDBACK_CONTACT` at the top of the file names whom to tell when the comment is wrong; empty leaves the line out. Never blocks; its tests are in `tests/agent-docs-guard/` |
| `malware-check/`, `provenance/` | The actions those workflows call |

An org ruleset decides which repos run these workflows. This repo is
public because a public repo can only call workflows and actions from a public repo.

The `.js` files are bundles built in [lifinance/bumpy](https://github.com/lifinance/bumpy) with `bun run bundle`.
Change the source there and copy the bundle here; CI in `lifinance/bumpy` fails when a bundle is stale.
