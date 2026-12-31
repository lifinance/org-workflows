#!/usr/bin/env bash
# The guard's verdict and comment for a base and a head commit.

set -euo pipefail
shopt -s inherit_errexit nullglob

# shellcheck source=tests/agent-docs-guard/lib.sh
source "${BASH_SOURCE[0]%/*}/lib.sh"

TMP="$(mktemp -d)"
trap 'rm -rf -- "$TMP"' EXIT
install_guard "$TMP/guard"

run_check() {
  (cd "$1" && REPO="${REPO:-lifinance/example}" HEAD_SHA="$2" \
    BUDGET_OVERRIDES='{ "lifinance/lifi-infrastructure": 16384 }' GUIDE_URL=https://example.com/guide \
    node "$TMP/guard/guard.ts" check "$TMP/result.json")
  { read -r STATUS; BODY="$(cat)"; } < <(jq -r '.status, .body' "$TMP/result.json")
  SUMMARY_NOTES="$(jq -r '.summaryNotes // ""' "$TMP/result.json")"
}

# scenario <name> <base setup> <head change>: each step is a command run inside the repository
scenario() {
  local repo="$TMP/$1"
  new_repo "$repo"
  (cd "$repo" && "$2")
  commit_all "$repo" > /dev/null
  (cd "$repo" && "$3")
  run_check "$repo" "$(commit_all "$repo")"
}

# merged <name> <setup> <PR change> <base change>: the base moves on after the branch is cut, then the
# PR is merged onto it, as GitHub builds the pull_request merge commit
merged() {
  local repo="$TMP/$1"
  new_repo "$repo"
  (cd "$repo" && "$2")
  commit_all "$repo" > /dev/null
  git -C "$repo" checkout -q -b pr
  (cd "$repo" && "$3")
  commit_all "$repo" > /dev/null
  git -C "$repo" checkout -q -
  (cd "$repo" && "$4")
  commit_all "$repo" > /dev/null
  git -C "$repo" merge -q --no-ff --no-edit pr
  run_check "$repo" "$(git -C "$repo" rev-parse HEAD)"
}

big() {
  {
    printf '# Repo\n\n## Deploy\n'
    repeat $(($1 - 300))
    printf '## Tests\n'
    repeat 273
  } > AGENTS.md
}

with_sub() { big 1000; mkdir sub; }

big_8135() { big 8135; }
big_8405() { big 8405; }
scenario grows-over big_8135 big_8405
[[ "$STATUS" == findings ]] || fail "growing over budget: $STATUS"
[[ "$BODY" == *"grow from 8,135 B to 8,405 B: 213 B over this repo's 8,192 B budget"* ]] || fail "bytes over: $BODY"
[[ "$BODY" == *"<code>AGENTS.md</code> › <code>Deploy</code>: 8,"* ]] || fail "largest section: $BODY"
[[ "$BODY" == *"(https://example.com/guide)"* ]] || fail "guide link: $BODY"

big_with_ops() { big 7000; mkdir docs; repeat 1500 > docs/ops.md; }
import_ops() { printf '@docs/ops.md\n' >> AGENTS.md; }
scenario import-pushes-over big_with_ops import_ops
[[ "$STATUS" == findings && "$BODY" == *"<code>docs/ops.md</code> 1,500 B (imported)"* ]] ||
  fail "an @ import counts toward the budget: $STATUS $BODY"

big_7000() { big 7000; }
big_7600() { big 7600; }
scenario soft big_7000 big_7600
[[ "$STATUS" == note && "$BODY" == *"grow to 7,600 B, 592 B left of this repo's 8,192 B budget"* ]] ||
  fail "soft note above 7,500 B: $STATUS $BODY"

big_7400() { big 7400; }
scenario below-soft big_7000 big_7400
[[ "$STATUS" == clean ]] || fail "no note below 7,500 B: $STATUS"

big_9000() { big 9000; }
big_8800() { big 8800; }
scenario over-but-shrinking big_9000 big_8800
[[ "$STATUS" == clean && "$BODY" == *"no larger than at base"* ]] || fail "shrinking but still over: $STATUS $BODY"

big_12000() { big 12000; }
REPO=lifinance/lifi-infrastructure scenario override big_9000 big_12000
[[ "$STATUS" == clean && "$BODY" == *"16,384 B budget"* ]] || fail "per-repo override: $STATUS $BODY"

big_15500() { big 15500; }
REPO=lifinance/lifi-infrastructure scenario override-soft big_9000 big_15500
[[ "$STATUS" == note ]] || fail "soft note scales with the override: $STATUS"

big_1000() { big 1000; }
add_claudes() { mkdir -p "apps/a<b>@team" docs; echo x > "apps/a<b>@team/CLAUDE.md"; echo y > docs/Claude.md; }
scenario claude-added big_1000 add_claudes
[[ "$STATUS" == findings ]] || fail "added CLAUDE.md: $STATUS"
[[ "$BODY" == *"<code>apps/a&lt;b&gt;&#64;team/CLAUDE.md</code>"* && "$BODY" == *"<code>docs/Claude.md</code>"* ]] ||
  fail "every added CLAUDE.md in any case, escaped: $BODY"

with_sub_agents() { with_sub; echo x > sub/AGENTS.md; }
link_both() { ln -s AGENTS.md CLAUDE.md; ln -s AGENTS.md sub/CLAUDE.md; }
scenario claude-link with_sub_agents link_both
[[ "$STATUS" == findings && "$BODY" == *"adds <code>CLAUDE.md</code>, <code>sub/CLAUDE.md</code>, a link to the"* ]] ||
  fail "a CLAUDE.md link to the AGENTS.md beside it is a finding: $STATUS $BODY"

link_parent() { ln -s ../AGENTS.md sub/CLAUDE.md; }
scenario claude-link-elsewhere with_sub link_parent
[[ "$STATUS" == findings && "$BODY" == *"adds <code>sub/CLAUDE.md</code>. Agent"* ]] ||
  fail "a CLAUDE.md link to another directory's AGENTS.md is a finding: $STATUS $BODY"

with_claude_in_a() { big 1000; mkdir a; echo x > a/CLAUDE.md; }
move_a() { git mv a b; }
scenario claude-renamed with_claude_in_a move_a
[[ "$STATUS" != findings ]] || fail "a moved CLAUDE.md is not a new one: $STATUS $BODY"

move_a_and_copy() { git mv a b; mkdir c; echo x > c/CLAUDE.md; }
scenario claude-moved-and-copied with_claude_in_a move_a_and_copy
[[ "$STATUS" == findings && "$BODY" == *"adds <code>c/CLAUDE.md</code>. Agent"* ]] ||
  fail "one removal excuses only one addition: $STATUS $BODY"

with_stub_package() { big 1000; mkdir -p pkgs/a; repeat 200 > pkgs/a/AGENTS.md; echo @AGENTS.md > pkgs/a/CLAUDE.md; }
swap_package() { git rm -rq pkgs/a; mkdir -p pkgs/c; echo c > pkgs/c/AGENTS.md; echo @AGENTS.md > pkgs/c/CLAUDE.md; }
scenario claude-stub-new-package with_stub_package swap_package
[[ "$STATUS" == findings && "$BODY" == *"adds <code>pkgs/c/CLAUDE.md</code>. Agent"* ]] ||
  fail "a stub beside a different AGENTS.md is not a move: $STATUS $BODY"

move_package() { git mv pkgs/a pkgs/b; }
scenario claude-stub-package-renamed with_stub_package move_package
[[ "$STATUS" != findings ]] || fail "a renamed package keeps its CLAUDE.md: $STATUS $BODY"

rename_and_edit_package() { git mv pkgs/a pkgs/b; echo more >> pkgs/b/AGENTS.md; }
scenario claude-stub-package-renamed-edited with_stub_package rename_and_edit_package
[[ "$STATUS" != findings ]] || fail "a renamed package keeps its CLAUDE.md when its AGENTS.md changes too: $STATUS $BODY"

move_package_and_copy_agents() { git mv pkgs/a pkgs/z; mkdir c; cp pkgs/z/AGENTS.md c/AGENTS.md; }
scenario claude-stub-package-renamed-agents-copied with_stub_package move_package_and_copy_agents
[[ "$STATUS" != findings ]] || fail "a renamed package keeps its CLAUDE.md when its AGENTS.md is copied elsewhere: $STATUS $BODY"

with_stub_package_and_single() { with_stub_package; mkdir single; echo @AGENTS.md > single/CLAUDE.md; }
move_both_single_first() { git mv pkgs/a pkgs/z; git mv single pkgs/c; }
move_both_package_first() { git mv pkgs/a pkgs/b; git mv single pkgs/y; }
for order in single_first package_first; do
  scenario "claude-two-stubs-moved-$order" with_stub_package_and_single "move_both_$order"
  [[ "$STATUS" != findings ]] || fail "two moved stubs pair up whatever the path order ($order): $STATUS $BODY"
done

with_two_templated() { big 1000; mkdir a b; echo same > a/AGENTS.md; echo same > b/AGENTS.md; echo @AGENTS.md > a/CLAUDE.md; }
stub_to_b() { git mv a/CLAUDE.md b/CLAUDE.md; }
scenario claude-stub-to-twin with_two_templated stub_to_b
[[ "$STATUS" == findings && "$BODY" == *"adds <code>b/CLAUDE.md</code>. Agent"* ]] ||
  fail "a stub moved beside another AGENTS.md shadows it: $STATUS $BODY"

with_stub_package_a() { big 1000; mkdir a; echo '# Package a' > a/AGENTS.md; echo @AGENTS.md > a/CLAUDE.md; }
move_pair_and_fill_a() {
  mkdir z
  git mv a/CLAUDE.md z/CLAUDE.md
  git mv a/AGENTS.md z/AGENTS.md
  mkdir a/AGENTS.md
  echo '# Generated docs' > a/AGENTS.md/README.md
}
scenario claude-pair-moved-directory-takes-old-path with_stub_package_a move_pair_and_fill_a
[[ "$STATUS" != findings ]] ||
  fail "a moved pair is not new when a directory takes the old AGENTS.md path: $STATUS $BODY"

with_similar_packages() {
  big 1000
  mkdir a b
  {
    printf '# Package instructions\n\n'
    for section in Build Test Release Troubleshooting; do
      printf '## %s\nFollow the handbook for %s.\n\n' "$section" "$section"
    done
    printf 'Package owner: team alpha\n'
  } > a/AGENTS.md
  sed 's/team alpha/team bravo/' a/AGENTS.md > b/AGENTS.md
  echo @AGENTS.md > a/CLAUDE.md
}
move_similar_packages_and_stub() {
  mkdir z
  git mv a z/alpha
  git mv b z/bravo
  git mv z/alpha/CLAUDE.md z/bravo/CLAUDE.md
}
scenario claude-stub-to-similar-sibling with_similar_packages move_similar_packages_and_stub
[[ "$STATUS" == findings && "$BODY" == *"adds <code>z/bravo/CLAUDE.md</code>. Agent"* ]] ||
  fail "a stub landing beside a similar package's own moved AGENTS.md shadows it: $STATUS $BODY"

away_from_agents() { mkdir -p b; git mv pkgs/a/CLAUDE.md b/CLAUDE.md; }
scenario claude-moved-away with_stub_package away_from_agents
[[ "$STATUS" != findings ]] || fail "a CLAUDE.md moved where no AGENTS.md is shadows nothing new: $STATUS $BODY"

move_a_to_root() { git mv a/CLAUDE.md CLAUDE.md; }
scenario claude-moved-beside-agents with_claude_in_a move_a_to_root
[[ "$STATUS" == findings && "$BODY" == *"adds <code>CLAUDE.md</code>. Agent"* ]] ||
  fail "a CLAUDE.md moved beside an AGENTS.md shadows it: $STATUS $BODY"

link_missing() { ln -s AGENTS.md sub/CLAUDE.md; }
scenario claude-link-dangling with_sub link_missing
[[ "$STATUS" == findings && "$BODY" == *"adds <code>sub/CLAUDE.md</code>. Agent"* ]] ||
  fail "a CLAUDE.md link to a missing AGENTS.md is a finding: $STATUS $BODY"

with_claude() { big 1000; echo x > CLAUDE.md; }
touch_readme() { echo more > README.md; }
remove_claude() { git rm -q CLAUDE.md; }
merged base-deleted-claude with_claude touch_readme remove_claude
[[ "$STATUS" != findings ]] || fail "a CLAUDE.md the base deleted is not this PR's: $STATUS $BODY"

with_two_imports() {
  big 4000
  mkdir docs
  repeat 100 > docs/a.md
  repeat 100 > docs/b.md
  printf '@docs/a.md\n@docs/b.md\n' >> AGENTS.md
}
grow_b() { repeat 2100 > docs/b.md; }
grow_a() { repeat 3100 > docs/a.md; }
merged base-grew with_two_imports grow_b grow_a
[[ "$STATUS" == findings && "$BODY" == *"grow from 7,222 B to 9,222 B"* ]] ||
  fail "the PR's growth on top of the moved base crosses the budget: $STATUS $BODY"

with_link_in_a() { big 1000; mkdir a b; echo x > b/AGENTS.md; ln -s AGENTS.md a/CLAUDE.md; }
move_link_to_b() { git mv a/CLAUDE.md b/cLaUdE.md; }
scenario claude-link-moved with_link_in_a move_link_to_b
[[ "$STATUS" == findings && "$BODY" == *"<code>b/cLaUdE.md</code>"* ]] || fail "a moved link points somewhere new: $STATUS $BODY"

break_agents() { rm AGENTS.md; ln -s missing.md AGENTS.md; }
scenario agents-unreadable big_9000 break_agents
[[ "$STATUS" == findings && "$BODY" == *"unreadable"* ]] || fail "a dangling root AGENTS.md is a finding: $STATUS $BODY"

with_broken_agents() { big 1000; rm AGENTS.md; ln -s missing.md AGENTS.md; }
drop_agents() { rm AGENTS.md; }
scenario agents-broken-deleted with_broken_agents drop_agents
[[ "$STATUS" == findings && "$BODY" == *"deletes the root"* ]] || fail "deleting a broken root AGENTS.md is a finding: $STATUS $BODY"

with_claude_file() { big 1000; mkdir a; printf 'AGENTS.md' > a/CLAUDE.md; }
file_to_link() { git rm -q a/CLAUDE.md; mkdir b; echo x > b/AGENTS.md; ln -s AGENTS.md b/CLAUDE.md; }
scenario claude-file-to-link with_claude_file file_to_link
[[ "$STATUS" == findings && "$BODY" == *"<code>b/CLAUDE.md</code>"* ]] || fail "a new link is never a moved file: $STATUS $BODY"

emoji_heading() { big 8135; printf '## %s🚀🚀🚀\n' "$(repeat 99 | head -c 98)" >> AGENTS.md; }
scenario emoji-heading big_8135 emoji_heading
[[ "$STATUS" == findings && "$BODY" == *"x🚀…"* ]] || fail "a heading is cut between characters: $STATUS $BODY"

grow_and_add_claude() { big 7600; mkdir sub; echo x > sub/Claude.md; }
scenario soft-with-claude big_7000 grow_and_add_claude
[[ "$STATUS" == findings && "$BODY" == *"592 B left"* ]] || fail "a new CLAUDE.md keeps the soft note: $STATUS $BODY"

long_heading() { big 8135; printf '## %s\n' "$(repeat 300)" >> AGENTS.md; }
scenario long-heading big_8135 long_heading
[[ "$BODY" != *"$(repeat 150)"* && "$BODY" == *"$(repeat 100 | head -c 99)…"* ]] || fail "a long heading is cut: $BODY"

url_heading() { big 8300; printf '## See https://evil.example and www.evil.example\n' >> AGENTS.md; }
scenario url-heading big_8135 url_heading
[[ "$STATUS" == findings && "$BODY" == *$'See https:\u200b//evil.example and www\u200b.evil.example</code>:'* ]] ||
  fail "a URL in a heading must not autolink: $BODY"


with_long_claude() { big 1000; mkdir a; printf 'Line %s of the rules.\n' 1 2 3 4 5 6 7 8 > a/CLAUDE.md; }
move_and_edit() { git mv a b; echo 'Line 9 of the rules.' >> b/CLAUDE.md; }
scenario claude-renamed-edited with_long_claude move_and_edit
[[ "$STATUS" == findings && "$BODY" == *"adds text to <code>b/CLAUDE.md</code> (+21 B)"* && "$BODY" != *"PR adds <code>"* ]] ||
  fail "a CLAUDE.md moved and edited is an existing file: $STATUS $BODY"

with_long_stub_package() {
  big 1000
  mkdir -p pkgs/a
  repeat 200 > pkgs/a/AGENTS.md
  { echo @AGENTS.md; printf 'Package rule %s.\n' 1 2 3 4 5 6 7 8; } > pkgs/a/CLAUDE.md
}
move_package_edit_claude() { git mv pkgs/a pkgs/b; echo 'Package rule 9.' >> pkgs/b/CLAUDE.md; }
scenario claude-package-renamed-claude-edited with_long_stub_package move_package_edit_claude
[[ "$STATUS" == findings && "$BODY" == *"adds text to <code>pkgs/b/CLAUDE.md</code>"* && "$BODY" != *"PR adds <code>"* ]] ||
  fail "a package moved with an edited CLAUDE.md keeps it: $STATUS $BODY"

move_edit_and_add_similar() {
  git mv pkgs/a pkgs/b
  printf 'Package rule %s, reworded.\n' 1 2 3 >> pkgs/b/CLAUDE.md
  mkdir x
  { git show HEAD:pkgs/a/CLAUDE.md; echo 'Package rule 9.'; } > x/CLAUDE.md
}
move_edit_and_copy() { git mv pkgs/a pkgs/b; echo 'Package rule 9.' >> pkgs/b/CLAUDE.md; mkdir x; git show HEAD:pkgs/a/CLAUDE.md > x/CLAUDE.md; }
for change in move_edit_and_add_similar move_edit_and_copy; do
  scenario "claude-move-competes-$change" with_long_stub_package "$change"
  [[ "$STATUS" == findings && "$BODY" == *"adds <code>x/CLAUDE.md</code>. Agent"* && "$BODY" == *"adds text to <code>pkgs/b/CLAUDE.md</code>"* ]] ||
    fail "a package moved with its AGENTS.md keeps its CLAUDE.md against a closer new copy ($change): $STATUS $BODY"
done

with_two_long_stub_packages() {
  big 1000
  mkdir -p pkgs/a pkgs/c
  printf 'Package a.\n' > pkgs/a/AGENTS.md
  printf 'Package c.\n' > pkgs/c/AGENTS.md
  for pkg in a c; do { echo @AGENTS.md; printf 'Package rule %s.\n' 1 2 3 4 5 6 7 8; } > "pkgs/$pkg/CLAUDE.md"; done
}
move_and_edit_both() {
  git mv pkgs/a pkgs/b
  git mv pkgs/c pkgs/d
  echo 'Rule for c.' >> pkgs/b/CLAUDE.md
  echo 'Rule for a.' >> pkgs/d/CLAUDE.md
}
scenario claude-two-packages-moved-edited with_two_long_stub_packages move_and_edit_both
[[ "$BODY" == *"adds text to <code>pkgs/b/CLAUDE.md</code>"* && "$BODY" != *"PR adds <code>"* ]] || fail "two packages moved with edited CLAUDE.md files keep them: $STATUS $BODY"

with_long_readme() { big 1000; mkdir a; printf 'Line %s of the readme.\n' 1 2 3 4 5 6 7 8 > a/README.md; }
readme_to_claude() { git mv a/README.md a/CLAUDE.md; echo 'Line 9 of the readme.' >> a/CLAUDE.md; }
scenario claude-renamed-from-readme with_long_readme readme_to_claude
[[ "$STATUS" == findings && "$BODY" == *"adds <code>a/CLAUDE.md</code>. Agent"* ]] ||
  fail "a file renamed to CLAUDE.md is a new CLAUDE.md: $STATUS $BODY"

only_readme() { echo readme > README.md; }
# the root AGENTS.md reaches its file through a directory link, as docs/current -> v2
agents_via() { mkdir -p docs/v2; printf '# Repo\n\nBuild with make.\n' > docs/v2/AGENTS.md; ln -s "$1" docs/current; ln -s docs/current/AGENTS.md AGENTS.md; }
via_v2() { agents_via v2; }
via_up() { agents_via ../docs/./v2; }
for target in v2 up; do
  scenario "agents-via-dir-link-$target" only_readme "via_$target"
  [[ "$STATUS" == clean && "$BODY" == *"the root \`AGENTS.md\` is in place"* && "$BODY" == *"(25 B)"* ]] ||
    fail "a root AGENTS.md through a directory link ($target) is read and counted: $STATUS $BODY"
done


via_outside() { agents_via ../../outside; }
via_absolute() { agents_via /tmp; }
via_dangling() { agents_via v3; }
via_dotdot() { agents_via missing/../v2; }
via_file_dotdot() { agents_via v2/AGENTS.md/..; }
via_loop() { agents_via loop; ln -s current docs/loop; }
for target in outside absolute dangling dotdot file_dotdot loop; do
  scenario "agents-via-dir-link-$target" only_readme "via_$target"
  [[ "$STATUS" == findings && "$BODY" == *"no readable root \`AGENTS.md\`"* ]] ||
    fail "a root AGENTS.md through a directory link ($target) is missing: $STATUS $BODY"
done

edit_claude() { echo 'Run y.' >> CLAUDE.md; }
scenario claude-kept with_claude edit_claude
[[ "$BODY" == *"adds text to <code>CLAUDE.md</code> (+7 B)"* && "$BODY" != *"PR adds <code>"* ]] || fail "an existing CLAUDE.md is not new: $STATUS $BODY"

remove_agents() { rm AGENTS.md; }
scenario agents-deleted big_1000 remove_agents
[[ "$STATUS" == findings && "$BODY" == *"deletes the root \`AGENTS.md\`"* ]] || fail "deleted AGENTS.md: $STATUS $BODY"

readme() { echo readme > README.md; }
grow_readme() { echo more >> README.md; }
scenario no-docs readme grow_readme
[[ "$STATUS" == clean && "$BODY" != *"root \`AGENTS.md\`"* && "$SUMMARY_NOTES" == *"no readable root \`AGENTS.md\`"* ]] ||
  fail "a code-only PR in a repo without a root AGENTS.md gets no comment: $STATUS $BODY $SUMMARY_NOTES"
[[ "$SUMMARY_NOTES" != *"deletes the root"* ]] || fail "missing is not deleted: $SUMMARY_NOTES"
add_nested_agents() { mkdir sub; echo x > sub/AGENTS.md; }
scenario no-docs-touched readme add_nested_agents
[[ "$STATUS" == findings && "$BODY" == *"no readable root \`AGENTS.md\`"* && -z "$SUMMARY_NOTES" ]] ||
  fail "a PR that touches agent docs in a repo without a root AGENTS.md gets the comment: $STATUS $BODY $SUMMARY_NOTES"

break_link() { ln -s nowhere AGENTS.md; }
scenario broken-link readme break_link
[[ "$STATUS" == findings && "$BODY" == *"no readable root \`AGENTS.md\`"* ]] || fail "a PR that adds a broken AGENTS.md link gets the comment: $STATUS $BODY"
with_broken_link() { readme; break_link; }
scenario broken-link-already with_broken_link grow_readme
[[ "$STATUS" == clean && "$SUMMARY_NOTES" == *"it is a link to <code>nowhere</code>"* ]] ||
  fail "an AGENTS.md link that was broken before is not this PR's change: $STATUS $BODY $SUMMARY_NOTES"
with_agents_link() { readme; mkdir docs; echo x > docs/main.md; ln -s docs/main.md AGENTS.md; }
delete_link_target() { git rm -q docs/main.md; }
scenario broken-link-by-target with_agents_link delete_link_target
[[ "$STATUS" == findings && "$BODY" == *"This PR leaves the root \`AGENTS.md\` unreadable"* ]] ||
  fail "a PR that deletes the file behind the root AGENTS.md gets the comment: $STATUS $BODY"

edit_readme() { echo more >> README.md; }
with_legacy_claude() { big 1000; echo x > CLAUDE.md; }
scenario claude-remains-untouched with_legacy_claude edit_readme
[[ "$STATUS" == clean && "$BODY" != *"still has"* && "$SUMMARY_NOTES" == *"still has <code>CLAUDE.md</code>"* ]] ||
  fail "an existing CLAUDE.md the PR leaves alone goes to the step summary only: $STATUS $BODY $SUMMARY_NOTES"

grow_over_by_import() { repeat 9000 > docs/ops.md; }
with_legacy_and_ops() { with_legacy_claude; mkdir docs; echo x > docs/ops.md; echo @docs/ops.md >> AGENTS.md; }
scenario claude-remains-other-finding with_legacy_and_ops grow_over_by_import
[[ "$STATUS" == findings && "$BODY" != *"still has"* && "$SUMMARY_NOTES" == *"still has <code>CLAUDE.md</code>"* ]] ||
  fail "another finding does not bring the CLAUDE.md note into the comment: $STATUS $BODY $SUMMARY_NOTES"

edit_agents() { echo more >> AGENTS.md; }
add_sub_agents() { mkdir sub; echo x > sub/AGENTS.md; }
with_legacy_and_second() { with_legacy_claude; mkdir sub; echo x > sub/CLAUDE.md; }
delete_second() { git rm -q sub/CLAUDE.md; }
rename_second() { git mv sub other; }
reword_second() { echo y > sub/CLAUDE.md; }
for change in reword_second edit_agents add_sub_agents delete_second rename_second; do
  scenario "claude-remains-$change" with_legacy_and_second "$change" 2> /dev/null || fail "$change did not run"
  [[ "$BODY" == *"still has <code>CLAUDE.md</code>"* && -z "$SUMMARY_NOTES" ]] ||
    fail "a PR that touches an agent doc gets the CLAUDE.md note ($change): $STATUS $BODY"
done

with_stub() { big 1000; echo @AGENTS.md > CLAUDE.md; }
with_link() { big 1000; ln -s AGENTS.md CLAUDE.md; }
with_import_and_rules() { big 1000; printf '# Claude\n\n@AGENTS.md\n\nRun yarn.\n' > CLAUDE.md; }
real_rules() { rm CLAUDE.md; printf '# Claude rules\n\nUse bazel, never make.\n' > CLAUDE.md; }
stub_plus_rules() { rm CLAUDE.md; printf '@AGENTS.md\n\nUse bazel, never make.\n' > CLAUDE.md; }
link_elsewhere() { rm CLAUDE.md; echo x > other.md; ln -s other.md CLAUDE.md; }
for pair in stub:real_rules stub:stub_plus_rules stub:link_elsewhere link:real_rules link:link_elsewhere import_and_rules:real_rules; do
  scenario "claude-pointer-lost-$pair" "with_${pair%:*}" "${pair#*:}"
  [[ "$STATUS" == findings && "$BODY" == *"This PR turns <code>CLAUDE.md</code> from a pointer"* && "$BODY" != *"still has"* ]] ||
    fail "a CLAUDE.md that stops pointing at AGENTS.md is a finding ($pair): $STATUS $BODY"
done

link_to_stub() { rm CLAUDE.md; echo @AGENTS.md > CLAUDE.md; }
scenario claude-pointer-kept with_link link_to_stub
[[ "$STATUS" == note && "$BODY" == *"still has <code>CLAUDE.md</code>"* ]] || fail "a link that becomes a stub still points at AGENTS.md: $STATUS $BODY"

only_claude() { printf '# Claude rules\n\nRun yarn.\n' > CLAUDE.md; }
scenario agents-added-beside-claude only_claude big_1000
[[ "$STATUS" == findings && "$BODY" == *"puts an \`AGENTS.md\` file beside <code>CLAUDE.md</code>"* && "$BODY" != *"still has"* ]] ||
  fail "an AGENTS.md added beside an old CLAUDE.md is a finding: $STATUS $BODY"

only_stub() { echo @AGENTS.md > CLAUDE.md; }
scenario agents-added-beside-stub only_stub big_1000
[[ "$STATUS" == note ]] || fail "an AGENTS.md added beside a stub that reads it is not shadowed: $STATUS $BODY"

empty_agents() { : > AGENTS.md; }
blank_agents() { printf '  \n\t\n\n' > AGENTS.md; }
bom_agents() { printf '\xef\xbb\xbf\n' > AGENTS.md; }
for blank in empty blank bom; do
  scenario "agents-$blank" big_1000 "${blank}_agents"
  [[ "$STATUS" == findings && "$BODY" == *"leaves the root \`AGENTS.md\` empty"* && "$BODY" != *"short"* ]] ||
    fail "an AGENTS.md with only white space counts as missing ($blank): $STATUS $BODY"
done
scenario agents-empty-already empty_agents edit_readme
[[ "$STATUS" == clean && "$SUMMARY_NOTES" == *"no readable root \`AGENTS.md\`: the file is empty"* ]] ||
  fail "an AGENTS.md that was empty before is not this PR's change: $STATUS $BODY $SUMMARY_NOTES"
[[ "$(heredoc GUARD_TS)" != *"even if short"* && "$(heredoc GUARD_TS)" != *"even a short one"* ]] || fail "no wording invites an empty file"

template() { printf '%s\n# service-name\n' '<!-- ai-readiness:template: adapt this file to the repo, then delete this line. -->' > AGENTS.md; }
template_late() { printf '# title\n\n  # ai-readiness:template adapt me\n' > AGENTS.md; }
for kind in template template_late; do
  scenario "agents-$kind" readme "$kind"
  [[ "$STATUS" == findings && "$BODY" == *"still the unedited template"* ]] || fail "the unadapted template is a finding ($kind): $STATUS $BODY"
done
# shellcheck disable=SC2016 # backticks are markdown
template_mention() { printf '# Repo\n\nSee # ai-readiness:template and `ai-readiness:template`.\n//ai-readiness:template\n#ai-readiness:template\n' > AGENTS.md; }
scenario agents-template-mention readme template_mention
[[ "$STATUS" == clean ]] || fail "a mention of the template marker is not the marker line: $STATUS $BODY"
scenario agents-template-already template edit_readme
[[ "$STATUS" == clean && "$SUMMARY_NOTES" == *"still the unedited template"* ]] ||
  fail "a template the PR leaves alone goes to the step summary only: $STATUS $BODY $SUMMARY_NOTES"

vendor_1500() { local i; for i in {1..1500}; do mkdir -p "third_party/some-vendored-package-$i"; echo "$i" > "third_party/some-vendored-package-$i/CLAUDE.md"; done; }
scenario claude-1500 big_1000 vendor_1500
[[ "$STATUS" == findings && "$BODY" == *" and 1,480 more."* ]] || fail "20 paths and the rest as a number: $STATUS ${BODY:0:3000}"
[[ "$(grep -o '<code>third' <<< "$BODY" | wc -l)" -eq 20 ]] || fail "20 paths are listed: ${BODY:0:3000}"
vendor_1500_base() { big 1000; vendor_1500; }
scenario claude-1500-remain vendor_1500_base edit_agents
[[ "$STATUS" == note && "$BODY" == *" and 1,480 more."* ]] || fail "remaining files are capped too: $STATUS ${BODY:0:3000}"

# every list full of long names that grow sixfold when escaped, plus long headings and a long contact
long_dir() { local pad; printf -v pad '%*s' 200 ''; printf '%s/%s/%s%s' "$1" "${pad// /|}" "${pad// /|}" "$2"; }
long_base() {
  local i dir
  big 1000
  for i in {1..25}; do
    for kind in keep stub shadow newlink grown emptied oldlink; do
      dir="$(long_dir "$kind" "$i")"
      mkdir -p "$dir"
      [[ "$kind" == shadow ]] || echo "$i" > "$dir/AGENTS.md"
      echo "rules $i" > "$dir/CLAUDE.md"
      [[ "$kind" != stub ]] || echo @AGENTS.md > "$dir/CLAUDE.md"
      [[ "$kind" != oldlink ]] || ln -sf CLAUDE.md "$dir/AGENTS.md"
    done
  done
}
long_change() {
  local i dir section
  for i in {1..25}; do
    echo "own rules $i" > "$(long_dir stub "$i")/CLAUDE.md"
    echo "$i" > "$(long_dir shadow "$i")/AGENTS.md"
    ln -sf CLAUDE.md "$(long_dir newlink "$i")/AGENTS.md"
    echo more rules >> "$(long_dir grown "$i")/CLAUDE.md"
    : > "$(long_dir emptied "$i")/AGENTS.md"
    for kind in added addedlink addedreversed; do
      dir="$(long_dir "$kind" "$i")"
      mkdir -p "$dir"
      case "$kind" in
        added) echo "new $i" > "$dir/CLAUDE.md" ;;
        addedlink) echo "$i" > "$dir/AGENTS.md"; ln -s AGENTS.md "$dir/CLAUDE.md" ;;
        *) echo "new $i" > "$dir/CLAUDE.md"; ln -s CLAUDE.md "$dir/AGENTS.md" ;;
      esac
    done
    echo "@$(long_dir added "$i")/CLAUDE.md" >> AGENTS.md
  done
  printf -v section '%*s' 200 ''
  for i in 1 2 3; do printf '\n## %s\n' "${section// /[}"; repeat 3000; done >> AGENTS.md
}
FEEDBACK_CONTACT="$(repeat 5000)" scenario comment-limit long_base long_change
for part in "This PR adds <code>added/" "a link to the" "(<code>added" "This PR turns" "puts an \`AGENTS.md\` file beside" "This PR makes" "adds text to" "empty or unreadable" "still has <code>emptied" "still has <code>oldlink" "Counted:"; do
  [[ "$BODY" == *"$part"* ]] || fail "the longest comment has every part ($part): ${BODY:0:3000}"
done
(($(LC_ALL=C wc -c <<< "$BODY") < 65000)) || fail "the longest comment fits GitHub's limit: $(LC_ALL=C wc -c <<< "$BODY")"

reverse_link() { git mv AGENTS.md CLAUDE.md; ln -s CLAUDE.md AGENTS.md; }
scenario agents-link-to-claude big_1000 reverse_link
[[ "$STATUS" == findings && "$BODY" == *"adds <code>CLAUDE.md</code> (<code>AGENTS.md</code> is a link to it)"* && "$BODY" == *"replace the link with the content, then delete"* ]] ||
  fail "an AGENTS.md that is a link to a new CLAUDE.md gets its own advice: $STATUS $BODY"
reverse_docs() { mkdir docs; git mv AGENTS.md docs/CLAUDE.md; ln -s docs/CLAUDE.md AGENTS.md; }
scenario agents-link-to-docs-claude big_1000 reverse_docs
[[ "$BODY" == *"<code>docs/CLAUDE.md</code> (<code>AGENTS.md</code> is a link to it)"* ]] || fail "a root AGENTS.md linked to a nested CLAUDE.md: $STATUS $BODY"
reverse_link_only() { ln -s CLAUDE.md AGENTS.md; }
reverse_existing() { rm AGENTS.md; ln -s CLAUDE.md AGENTS.md; }
scenario agents-becomes-link-to-claude with_legacy_claude reverse_existing
[[ "$STATUS" == findings && "$BODY" == *"This PR makes <code>AGENTS.md</code> a link to <code>CLAUDE.md</code>. "* && "$BODY" == *"replace the link with the content"* ]] ||
  fail "an AGENTS.md that becomes a link to an old CLAUDE.md is a finding: $STATUS $BODY"
with_reversed() { echo rules > CLAUDE.md; ln -s CLAUDE.md AGENTS.md; }
scenario agents-link-to-claude-already with_reversed edit_claude
[[ "$STATUS" == note && "$BODY" == *"replace the link with the content"* && "$BODY" != *"delete the file"* ]] ||
  fail "the note for an old reversed link does not break AGENTS.md: $STATUS $BODY"
scenario agents-link-added-to-old-claude only_claude reverse_link_only
[[ "$STATUS" == findings && "$BODY" == *"This PR makes <code>AGENTS.md</code> a link to <code>CLAUDE.md</code>. "* && "$BODY" != *"moves the"* ]] ||
  fail "a new AGENTS.md link to an old CLAUDE.md is named as such: $STATUS $BODY"
own_agents() { rm AGENTS.md; big 1000; }
scenario agents-link-replaced with_reversed own_agents
[[ "$STATUS" == findings && "$BODY" == *"puts an \`AGENTS.md\` file beside <code>CLAUDE.md</code>"* && "$BODY" != *"still has"* ]] ||
  fail "an AGENTS.md that stops being a link to CLAUDE.md is now shadowed by it: $STATUS $BODY"
stub_and_own_agents() { own_agents; echo @AGENTS.md > CLAUDE.md; }
scenario agents-link-replaced-stub with_reversed stub_and_own_agents
[[ "$STATUS" == note ]] || fail "a CLAUDE.md that became a pointer shadows nothing: $STATUS $BODY"

with_link_from_a() { big 1000; mkdir a b; echo rules > b/CLAUDE.md; ln -s ../b/CLAUDE.md a/AGENTS.md; }
edit_b() { echo y >> b/CLAUDE.md; }
scenario agents-link-from-other-folder with_link_from_a edit_b
[[ "$STATUS" == note && "$BODY" == *"<code>b/CLAUDE.md</code> (<code>a/AGENTS.md</code> is a link to it)"* && "$BODY" == *"in a different folder from the link"* ]] ||
  fail "an AGENTS.md link from another folder is named: $STATUS $BODY"
link_from_c() { mkdir c; ln -s ../b/CLAUDE.md c/AGENTS.md; }
scenario agents-link-from-third-folder with_link_from_a link_from_c
[[ "$STATUS" == findings && "$BODY" == *"This PR makes <code>c/AGENTS.md</code> a link to <code>b/CLAUDE.md</code>"* ]] ||
  fail "a second link to the same CLAUDE.md is this PR's: $STATUS $BODY"
with_link_via_folder() { mkdir v1; echo rules > v1/CLAUDE.md; ln -s v1 current; ln -s current/CLAUDE.md AGENTS.md; }
edit_v1() { echo y >> v1/CLAUDE.md; }
scenario agents-link-via-folder with_link_via_folder edit_v1
[[ "$STATUS" == note && "$BODY" == *"<code>v1/CLAUDE.md</code> (<code>AGENTS.md</code> is a link to it)"* ]] ||
  fail "an AGENTS.md link through a linked folder is named: $STATUS $BODY"
move_linked_a() { git mv a b; }
with_reversed_in_a() { big 1000; mkdir a; echo rules > a/CLAUDE.md; ln -s CLAUDE.md a/AGENTS.md; }
scenario agents-link-moved with_reversed_in_a move_linked_a
[[ "$STATUS" == note && "$BODY" == *"still has <code>b/CLAUDE.md</code> (<code>b/AGENTS.md</code> is a link to it)"* ]] ||
  fail "a link that moved with its CLAUDE.md is not new: $STATUS $BODY"

lower_agents() { git mv AGENTS.md agents.md; }
scenario agents-lower big_1000 lower_agents
[[ "$STATUS" == findings && "$BODY" == *"under the name <code>agents.md</code>"* && "$BODY" == *"\`git mv agents.md AGENTS.md\`"* && "$BODY" != *deletes* ]] ||
  fail "a rename to agents.md prints the git mv: $STATUS $BODY"
agents_folder() { rm AGENTS.md; mkdir AGENTS.md; echo x > AGENTS.md/intro.md; }
scenario agents-folder big_1000 agents_folder
[[ "$STATUS" == findings && "$BODY" == *"with a folder of that name"* ]] || fail "a folder named AGENTS.md is named as the cause: $STATUS $BODY"
scenario agents-broken-link-cause big_1000 break_agents
[[ "$STATUS" == findings && "$BODY" == *"a link to <code>missing.md</code>, which does not lead to a file"* ]] || fail "a broken link names its target: $STATUS $BODY"

packages() { local i; big 1000; for ((i = 1; i <= $1; i++)); do mkdir -p "old/p$i"; { printf 'Rule %s.\n' 1 2 3 4 5 6 7 8; echo "Package $i."; } > "old/p$i/CLAUDE.md"; done; }
packages_50() { packages 50; }
packages_51() { packages 51; }
move_packages() { local file; git mv old new; for file in new/*/CLAUDE.md; do sed 's/Rule 8/Edit 8/' "$file" > tmp; mv tmp "$file"; done; }
scenario claude-move-51 packages_51 move_packages
[[ "$STATUS" == findings && "$BODY" == *"More than 50 \`CLAUDE.md\` files"*"moves were not matched"* && "$BODY" == *"This PR adds"*" and 31 more"* ]] ||
  fail "above 50 files moves are not matched, and the comment says so: $STATUS $BODY"
scenario claude-move-50 packages_50 move_packages
[[ "$STATUS" == note && "$BODY" != *"not matched"* ]] || fail "50 moved files are still matched: $STATUS $BODY"
# diffs <name>: how many git diff calls the check makes
diffs() {
  mkdir -p "$TMP/count"
  # shellcheck disable=SC2016 # the stand-in expands them
  printf '#!/usr/bin/env bash\n[[ "$1" != diff ]] || echo x >> "%s"\nexec "%s" "$@"\n' "$TMP/count/log" "$(command -v git)" > "$TMP/count/git"
  chmod +x "$TMP/count/git"
  : > "$TMP/count/log"
  PATH="$TMP/count:$PATH" run_check "$TMP/$1" "$(git -C "$TMP/$1" rev-parse HEAD)"
  wc -l < "$TMP/count/log"
}
documented() { local i; packages 40; for i in {1..40}; do { printf 'Shared %s.\n' 1 2 3 4 5 6 7 8; echo "Package $i."; } > "old/p$i/AGENTS.md"; done; }
move_documented() { local file; move_packages; for file in new/*/AGENTS.md; do echo edited >> "$file"; done; }
scenario claude-move-documented documented move_documented
[[ "$STATUS" == note && "$BODY" != *"not matched"* ]] || fail "40 edited packages are matched: $STATUS $BODY"
(($(diffs claude-move-documented) <= 100)) || fail "a package that keeps its folder name is matched first"
move_renamed() { local i; move_documented; for i in {1..40}; do mv "new/p$i" "new/q$((41 - i))"; done; }
scenario claude-move-too-many-diffs documented move_renamed
[[ "$STATUS" == findings && "$BODY" == *"Too many \`CLAUDE.md\` files were moved and edited at once, so moves were not matched"* && "$BODY" == *" and 20 more"* ]] ||
  fail "the number of diffs is capped, and the comment says so: $STATUS $BODY"
(($(diffs claude-move-too-many-diffs) <= 1001)) || fail "at most 1,000 pairs are diffed"

FEEDBACK_CONTACT='#ai-help' scenario contact big_1000 add_claudes
[[ "$BODY" == *$'\n\nWrong or unclear? Tell #ai-help.' ]] || fail "the comment ends with the contact: $BODY"
FEEDBACK_CONTACT='#ai-help' scenario contact-clean big_1000 edit_readme
[[ "$STATUS" == clean && "$BODY" == *$'\n\nWrong or unclear? Tell #ai-help.' ]] || fail "a resolved comment ends with the contact: $BODY"
scenario contact-empty big_1000 add_claudes
[[ "$BODY" != *"Wrong or unclear"* ]] || fail "no contact, no line: $BODY"
[[ "$(yq '.env.FEEDBACK_CONTACT | tag + .' "$WORKFLOW")" == '!!str' ]] || fail "FEEDBACK_CONTACT is a value at the top of the workflow, empty until someone is named"
[[ "$(yq '[.. | select(tag == "!!map" and has("FEEDBACK_CONTACT"))] | length' "$WORKFLOW")" == 1 ]] || fail "FEEDBACK_CONTACT is set in one place"
[[ "$(yq '.on | has("workflow_call")' "$WORKFLOW")" == false ]] || fail "only the ruleset runs the guard"
[[ "$(yq '.concurrency.group' "$WORKFLOW")" != *github.workflow* ]] || fail "the concurrency group does not depend on a workflow name"

with_packages() { big 1000; mkdir pkg; echo x > pkg/AGENTS.md; echo rules > pkg/CLAUDE.md; }
with_import_package() { with_packages; printf '@AGENTS.md\n\nRun yarn.\n' > pkg/CLAUDE.md; }
add_rules() { repeat 6000 | sed 's/x/ /3' >> pkg/CLAUDE.md; }
for base in with_packages with_import_package; do
  scenario "claude-grows-$base" "$base" add_rules
  [[ "$STATUS" == findings && "$BODY" == *"This PR adds text to <code>pkg/CLAUDE.md</code> (+6,000 B)"* && "$BODY" != *"still has"* ]] ||
    fail "rules added to an old CLAUDE.md are this PR's change ($base): $STATUS $BODY"
done
with_typo() { with_packages; printf 'Set the enviroment first.\nThen run the tests and read the log.\n' > pkg/CLAUDE.md; }
fix_typo() { printf 'Set the environment first.\nThen run the tests and read the log.\n' > pkg/CLAUDE.md; }
add_final_newline() { printf '\n' >> pkg/CLAUDE.md; }
to_crlf() { printf 'Set the enviroment first.\r\nThen run the tests and read the log.\r\n' > pkg/CLAUDE.md; }
reflow() { printf 'Set the enviroment first.\nThen run the tests\n\nand read the log.\n' > pkg/CLAUDE.md; }
fix_typo_and_wrap() { printf 'Set the environment first.\nThen run the tests\nand read the log.\n' > pkg/CLAUDE.md; }
add_pointer_line() { printf '\n@AGENTS.md\n' >> pkg/CLAUDE.md; }
for edit in fix_typo add_final_newline to_crlf reflow fix_typo_and_wrap add_pointer_line; do
  scenario "claude-$edit" with_typo "$edit"
  [[ "$STATUS" == note && "$BODY" == *"still has <code>pkg/CLAUDE.md</code>"* && "$BODY" != *"adds text"* ]] ||
    fail "an edit that adds no rule is only noted ($edit): $STATUS $BODY"
done
add_short_rule() { echo 'Use bun.' >> pkg/CLAUDE.md; }
extend_line() { printf 'Set the enviroment first, never push to main and always ask before you deploy.\nThen run the tests and read the log.\n' > pkg/CLAUDE.md; }
replace_line() { printf 'Set the enviroment first.\nNever push to main, always ask before you deploy.\n' > pkg/CLAUDE.md; }
join_and_add() { printf 'Set the enviroment first. Then run the tests and read the log.\nNever push to main.\n' > pkg/CLAUDE.md; }
for edit in add_short_rule extend_line replace_line join_and_add; do
  scenario "claude-$edit" with_typo "$edit"
  [[ "$STATUS" == findings && "$BODY" == *"This PR adds text to <code>pkg/CLAUDE.md</code>"* ]] ||
    fail "a rule added on a new or an existing line is this PR's change ($edit): $STATUS $BODY"
done
with_table() { with_packages; printf '> Read this page first and then run it.\n\n|a|b|\n|-|-|\n|x|[y](https://a.example/1)|\n' > pkg/CLAUDE.md; }
align_table() { printf '> Read this page first and then run it.\n\n| a                              | b |\n| ------------------------------ | - |\n| x                              | [y](https://a.example/1) |\n' > pkg/CLAUDE.md; }
rewrap_quote() { printf '> Read this page first\n> and then run it.\n\n|a|b|\n|-|-|\n|x|[y](https://a.example/1)|\n' > pkg/CLAUDE.md; }
change_link() { printf '> Read this page first and then run it.\n\n|a|b|\n|-|-|\n|x|[y](https://a.example/a/much/longer/path/to/the/same/page/of/the/docs)|\n' > pkg/CLAUDE.md; }
for edit in align_table rewrap_quote change_link; do
  scenario "claude-$edit" with_table "$edit"
  [[ "$STATUS" == note && "$BODY" != *"adds text"* ]] || fail "a layout or link edit is only noted ($edit): $STATUS $BODY"
done
to_pointer() { echo @AGENTS.md > pkg/CLAUDE.md; }
scenario claude-becomes-pointer with_packages to_pointer
[[ "$STATUS" == note && "$BODY" == *"still has <code>pkg/CLAUDE.md</code>"* ]] || fail "a CLAUDE.md that becomes a pointer gains no rules: $STATUS $BODY"
shrink_claude() { echo r > pkg/CLAUDE.md; }
scenario claude-shrinks with_packages shrink_claude
[[ "$STATUS" == note && "$BODY" == *"into an \`AGENTS.md\` in the same folder (create it if needed)"* ]] || fail "a shorter CLAUDE.md is only noted: $STATUS $BODY"

empty_nested() { : > pkg/AGENTS.md; }
unlink_nested() { rm pkg/AGENTS.md; ln -s nowhere pkg/AGENTS.md; }
only_nested() { big 1000; mkdir pkg; echo x > pkg/AGENTS.md; }
for change in empty_nested unlink_nested; do
  scenario "nested-$change" only_nested "$change"
  [[ "$STATUS" == findings && "$BODY" == *"leaves <code>pkg/AGENTS.md</code> empty or unreadable"* ]] || fail "a nested AGENTS.md without content is a finding ($change): $STATUS $BODY"
done
delete_nested() { git rm -q pkg/AGENTS.md; }
scenario nested-deleted only_nested delete_nested
[[ "$STATUS" == clean ]] || fail "a deleted nested AGENTS.md is fine: $STATUS $BODY"
only_nested_empty() { only_nested; empty_nested; }
scenario nested-empty-already only_nested_empty edit_readme
[[ "$STATUS" == clean ]] || fail "a nested AGENTS.md that was empty before is not this PR's change: $STATUS $BODY"

mention_heading() { { echo; echo '## Ask @octocat or @lifinance/ai-devs, see #1'; repeat 900; } >> AGENTS.md; }
scenario heading-mention big_8135 mention_heading
[[ "$BODY" == *"› <code>Ask &#64;octocat or &#64;lifinance/ai-devs, see &#35;1</code>: "* ]] ||
  fail "a heading is code, where GitHub links no user, team or issue: $STATUS $BODY"

reversed_name() { mkdir $'x\xe2\x80\xaegnp\xe2\x81\xa6' && echo x > $'x\xe2\x80\xaegnp\xe2\x81\xa6/CLAUDE.md'; }
scenario bidi-path big_1000 reversed_name
[[ "$BODY" == *"<code>x gnp /CLAUDE.md</code>"* ]] || fail "text direction characters do not reach the comment: $STATUS $BODY"

# an unknown commit is an error, never a clean result
if (cd "$TMP/no-docs" && HEAD_SHA=0000000000000000000000000000000000000000 \
  node "$TMP/guard/guard.ts" check "$TMP/error.json" 2> /dev/null); then
  fail "an unreadable base must fail the count"
fi
[[ ! -e "$TMP/error.json" ]] || fail "a failed count must not write a result"

# comment step: a first clean run has nothing to resolve, so its summary must not say "Resolved"
mkdir -p "$TMP/bin"
printf '#!/usr/bin/env bash\necho "[]"\n' > "$TMP/bin/gh"
chmod +x "$TMP/bin/gh"
yq -r '.jobs.agent-docs.steps[] | select(.name == "Comment on the PR") | .run' "$WORKFLOW" > "$TMP/comment.sh"
[[ -s "$TMP/comment.sh" ]] || fail "no comment step"
jq -n '{ status: "clean", summary: "1 B at head", body: "### Agent docs check\n\nResolved: no new" }' > "$TMP/clean.json"
: > "$TMP/summary.md"
PATH="$TMP/bin:$PATH" RESULT="$TMP/clean.json" RUNNER_TEMP="$TMP" GITHUB_STEP_SUMMARY="$TMP/summary.md" \
  MARKER='<!-- agent-docs-guard -->' REPO=lifinance/example PR=1 bash "$TMP/comment.sh" > /dev/null
[[ "$(cat "$TMP/summary.md")" == *"No findings: 1 B at head."* && "$(cat "$TMP/summary.md")" != *Resolved* ]] ||
  fail "a first clean run's summary: $(cat "$TMP/summary.md")"

comment_step() {
  : > "$TMP/summary.md"
  PATH="$TMP/bin:$PATH" RESULT="$1" RUNNER_TEMP="$TMP" GITHUB_STEP_SUMMARY="$TMP/summary.md" \
    MARKER='<!-- agent-docs-guard -->' REPO=lifinance/example PR=1 bash "$TMP/comment.sh" > /dev/null
}
printf '#!/usr/bin/env bash\n[[ "$*" == *--paginate* ]] && echo "[]" || echo "$*" >> "%s"\n' "$TMP/posted" > "$TMP/bin/gh"
jq -n '{ status: "clean", summary: "1 B at head", body: "Resolved", summaryNotes: "- Note: still has" }' > "$TMP/quiet.json"
comment_step "$TMP/quiet.json"
[[ ! -e "$TMP/posted" && "$(cat "$TMP/summary.md")" == *"- Note: still has"* ]] ||
  fail "a summary note posts no comment: $(cat "$TMP/posted" "$TMP/summary.md")"
jq -n '{ status: "note", summary: "1 B at head", body: "Body", summaryNotes: "" }' > "$TMP/note.json"
comment_step "$TMP/note.json"
[[ -s "$TMP/posted" && "$(cat "$TMP/summary.md")" != *"Not in the PR comment"* ]] || fail "a note is still posted: $(cat "$TMP/summary.md")"

printf 'test-check: ok\n'
