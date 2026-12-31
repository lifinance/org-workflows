#!/usr/bin/env bash
# Shared by the agent docs guard tests: extracts the guard from the workflow and builds fixture repos.

ROOT="$(cd "${BASH_SOURCE[0]%/*}/../.." && pwd)"
readonly ROOT
readonly WORKFLOW="$ROOT/.github/workflows/agent-docs-guard.yaml"
# shellcheck disable=SC2034 # read by the sourcing tests
readonly HERE="$ROOT/tests/agent-docs-guard"

fail() {
  printf 'FAIL: %s\n' "$*" >&2
  exit 1
}

heredoc() {
  yq -r '.jobs.agent-docs.steps[] | select(.id == "count") | .run' "$WORKFLOW" |
    awk -v tag="$1" '$0 ~ "<<'\''" tag "'\''$" { on = 1; next } $0 == tag { on = 0 } on'
}

install_guard() {
  local dir="$1"
  mkdir -p "$dir"
  heredoc GUARD_TS > "$dir/guard.ts"
  heredoc PACKAGE_JSON > "$dir/package.json"
  heredoc PACKAGE_LOCK > "$dir/package-lock.json"
  local file
  for file in guard.ts package.json package-lock.json; do
    [[ -s "$dir/$file" ]] || fail "no $file in the count step"
  done
  (cd "$dir" && npm ci --no-audit --no-fund --ignore-scripts > /dev/null)
}

new_repo() {
  mkdir -p "$1"
  git -C "$1" init -q
  git -C "$1" config user.email fixture@example.com
  git -C "$1" config user.name fixture
  git -C "$1" config commit.gpgsign false
}

commit_all() {
  git -C "$1" add -A
  git -C "$1" commit -q --allow-empty -m fixture
  git -C "$1" rev-parse HEAD
}

# repeat <bytes>: that many bytes of text, newline included
repeat() {
  local pad
  printf -v pad '%*s' "$(($1 - 1))" ''
  printf '%s\n' "${pad// /x}"
}
