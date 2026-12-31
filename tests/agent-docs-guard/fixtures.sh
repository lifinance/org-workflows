#!/usr/bin/env bash
# Parity cases: each case_<name> writes one repository into the current directory. The fixtures are
# built at test time because a committed CLAUDE.md, even in a fixture, is what the guard reports.

case_none() {
  echo "# Readme" > README.md
}

case_agents_only() {
  printf '# Repo\n\nMail user@example.com, use @lifi/sdk and @types/node.\n' > AGENTS.md
}

case_claude_symlink() {
  printf '# Repo\n\nShared rules.\n' > AGENTS.md
  ln -s AGENTS.md CLAUDE.md
}

case_claude_imports_agents() {
  printf '# Repo\n\nShared rules.\n' > AGENTS.md
  printf '@AGENTS.md\n' > CLAUDE.md
}

case_two_roots_chain() {
  mkdir -p docs/deep
  printf '# Agents\n\nSee @docs/a.md for more.\n' > AGENTS.md
  printf '# Claude\n\n- @./docs/b.md\n- @AGENTS.md again\n' > CLAUDE.md
  printf '# A\n\n@deep/c.md\n' > docs/a.md
  printf '# B\n\n@../AGENTS.md and @a.md\n' > docs/b.md
  printf '# C\n\nLeaf über ünïcödé 🚀\n' > docs/deep/c.md
}

case_not_imports() {
  mkdir -p docs
  for name in fenced tilde inline indented comment html link autolink ref escaped entity bare; do
    printf '# %s\n' "$name" > "docs/$name.md"
  done
  cat > AGENTS.md <<'MD'
# Not every @ is an import

```sh
cat @docs/fenced.md
```

~~~
@docs/tilde.md
~~~

Inline `@docs/inline.md` code.

    @docs/indented.md

<!-- @docs/comment.md -->

<div>
@docs/html.md
</div>

[a link](@docs/link.md) and <https://example.com/@docs/autolink.md>

[ref]: @docs/ref.md

Escaped \@docs/escaped.md and entity &#64;docs/entity.md, and @docs/bare.md here.
MD
}

case_emphasis_and_lists() {
  mkdir -p docs
  printf '# E\n' > docs/em.md
  printf '# L\n' > docs/list.md
  printf '# Q\n' > docs/quote.md
  printf '# T\n' > docs/table.md
  cat > AGENTS.md <<'MD'
# Imports inside other nodes

*@docs/em.md*

- item @docs/list.md

> @docs/quote.md

| a | b |
|---|---|
| @docs/table.md | x |
MD
}

case_too_deep() {
  mkdir -p d
  printf '@d/1.md\n' > AGENTS.md
  for level in 1 2 3 4 5 6 7; do
    printf 'level %s\n@%s.md\n' "$level" "$((level + 1))" > "d/$level.md"
  done
}

case_cycle() {
  printf '@a.md\n' > AGENTS.md
  printf 'a\n@b.md\n' > a.md
  printf 'b\n@a.md @AGENTS.md\n' > b.md
}

case_outside() {
  printf '@../outside.md @~/home.md @/etc/passwd @../../x.md\n' > AGENTS.md
}

case_symlinks() {
  mkdir -p docs
  printf '# Real\n\nreal text\n' > docs/real.md
  ln -s real.md docs/link.md
  ln -s ../../escape.md docs/escape.md
  ln -s loop-b.md docs/loop-a.md
  ln -s loop-a.md docs/loop-b.md
  ln -s /etc/hosts docs/absolute.md
  printf '@docs/link.md @docs/real.md @docs/escape.md @docs/loop-a.md @docs/absolute.md @docs/missing.md @docs\n' > AGENTS.md
}

case_agents_is_symlink() {
  mkdir -p docs
  printf '# Moved\n\n@extra.md\n' > docs/AGENTS.md
  printf 'extra\n' > docs/extra.md
  ln -s docs/AGENTS.md AGENTS.md
}

# paths that pass through a symlinked directory, which the scorer reads with realpath
case_symlinked_dir() {
  mkdir -p real/deeper
  printf '# Guide\n\nguide text\n' > real/guide.md
  printf 'deep text\n' > real/deeper/deep.md
  printf '@../linked/deeper/deep.md\n' > real/hop.md
  ln -s real linked
  ln -s linked/guide.md CLAUDE.md
  ln -s ../linked/deeper/deep.md real/up.md
  printf '# Root\n\n@linked/guide.md @real/up.md @real/hop.md\n' > AGENTS.md
}

# the guard reads this root AGENTS.md and the scorer does not: see expected-deviations.json
case_agents_through_dir_link() {
  mkdir -p docs/v2
  printf '# Repo\n\nBuild with make.\n' > docs/v2/AGENTS.md
  ln -s v2 docs/current
  ln -s docs/current/AGENTS.md AGENTS.md
}

case_fragments_and_spaces() {
  mkdir -p docs
  printf 'fragment\n' > docs/frag.md
  printf 'spaced\n' > "docs/my file.md"
  printf '@docs/frag.md#section @docs/my\\ file.md @# @/ @\n' > AGENTS.md
}

case_encodings() {
  printf '\xef\xbb\xbf# BOM\r\n\r\nCRLF lines, Ümläute, 日本語, emoji 🙂\r\n' > AGENTS.md
  printf 'invalid \xff\xfe bytes\n' > CLAUDE.md
}

case_over_budget() {
  {
    echo "# Repo"
    echo
    echo "## Big"
    repeat 6000
    echo "## Small"
    repeat 2300
  } > AGENTS.md
}

# shellcheck disable=SC2034 # read by test-parity.sh
CASES=(
  none agents_only claude_symlink claude_imports_agents two_roots_chain not_imports emphasis_and_lists
  too_deep cycle outside symlinks agents_is_symlink fragments_and_spaces encodings over_budget
  symlinked_dir agents_through_dir_link
)
