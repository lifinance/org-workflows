#!/usr/bin/env bash
# The guard's byte count against the ai-readiness scorer's docs.budget check, case by case.
#
#   bash tests/agent-docs-guard/test-parity.sh            compare with expected.json
#   SCORER_DIR=<ai-readiness checkout> bash tests/agent-docs-guard/test-parity.sh --regen
#                                                          rewrite expected*.json from the scorer
#
# expected-deviations.json is kept by hand: per case, the guard's intended result where it reads more than the
# scorer. A case listed there must still have the scorer's own result in expected.json.

set -euo pipefail
shopt -s inherit_errexit nullglob

# shellcheck source=tests/agent-docs-guard/lib.sh
source "${BASH_SOURCE[0]%/*}/lib.sh"
# shellcheck source=tests/agent-docs-guard/fixtures.sh
source "$HERE/fixtures.sh"

TMP="$(mktemp -d)"
trap 'rm -rf -- "$TMP"' EXIT
install_guard "$TMP/guard"

build() {
  local repo="$TMP/cases/$1"
  new_repo "$repo"
  (cd "$repo" && "case_$1")
  commit_all "$repo" > /dev/null
  printf '%s\n' "$repo"
}

# the scorer's docs.budget evidence as { total, files: [{ path, bytes, depth }] }
scorer_count() {
  bun "$SCORER_DIR/cli/src/main.ts" score "$1" --repo lifinance/agent-docs-guard-fixture --json |
    jq -c '.results[] | select(.id == "docs.budget") | .evidence as $e | {
      total: ($e[0].message | capture("^(?<n>[0-9,]+) B") | .n | gsub(","; "") | tonumber),
      files: [$e[1:][] | select(.message | test("^[0-9,]+ B")) | {
        path,
        bytes: (.message | capture("^(?<n>[0-9,]+) B") | .n | gsub(","; "") | tonumber),
        depth: ((.message | capture("depth (?<d>[0-9]+)") | .d | tonumber) // 0)
      }]
    }'
}

if [[ "${1:-}" == "--regen" ]]; then
  : "${SCORER_DIR:?--regen needs SCORER_DIR, an ai-readiness checkout}"
  expected="{}"
  for name in "${CASES[@]}"; do
    count="$(scorer_count "$(build "$name")")"
    expected="$(jq -c --arg name "$name" --argjson count "$count" '. + { ($name): $count }' <<< "$expected")"
  done
  jq -S . <<< "$expected" > "$HERE/expected.json"
  yq -o json '.repos | to_entries | map(select(.value.thresholds["docs.budget"].max_kb != null))
    | map({ "key": .key, "value": .value.thresholds["docs.budget"].max_kb * 1024 }) | from_entries' \
    "$SCORER_DIR/repos.yaml" | jq -S . > "$HERE/expected-overrides.json"
  printf 'regenerated from %s\n' "$(git -C "$SCORER_DIR" rev-parse --short HEAD)"
  exit 0
fi

failures=0
for name in "${CASES[@]}"; do
  [[ -n "$(jq -c --arg name "$name" '.[$name] // empty' "$HERE/expected.json")" ]] ||
    fail "$name has no expectation; run with --regen"
  want="$(jq -c -s --arg name "$name" '.[1][$name] // .[0][$name]' "$HERE/expected.json" "$HERE/expected-deviations.json")"
  got="$(cd "$(build "$name")" && node "$TMP/guard/guard.ts" count HEAD)"
  if [[ "$(jq -S . <<< "$got")" != "$(jq -S . <<< "$want")" ]]; then
    printf 'MISMATCH %s: guard %s, scorer %s\n' "$name" "$got" "$want" >&2
    failures=$((failures + 1))
  fi
done
((failures == 0)) || fail "$failures case(s) differ from the scorer"

overrides="$(yq -r '.jobs.agent-docs.steps[] | select(.id == "count") | .env.BUDGET_OVERRIDES' "$WORKFLOW")"
[[ "$(jq -S . <<< "$overrides")" == "$(jq -S . "$HERE/expected-overrides.json")" ]] ||
  fail "BUDGET_OVERRIDES differs from the scorer's repos.yaml overrides: $overrides"

printf 'test-parity: ok (%s cases)\n' "${#CASES[@]}"
