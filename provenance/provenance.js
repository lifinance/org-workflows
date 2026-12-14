// @bun
// src/cli/provenance.ts
import { readFileSync } from "fs";

// src/constants.ts
var ORG = process.env.BUMPY_ORG ?? "lifinance";
var BRANCH_PREFIX = "bumpy/";
var BOT_LOGIN = "lifi-bumpy[bot]";

// src/github.ts
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function github(token, base = "https://api.github.com") {
  async function request(method, path, body) {
    const url = path.startsWith("http") ? path : `${base}${path}`;
    for (let attempt = 0;; attempt++) {
      const res = await fetch(url, {
        method,
        headers: {
          authorization: `Bearer ${token}`,
          accept: "application/vnd.github+json",
          "x-github-api-version": "2022-11-28",
          "user-agent": "bumpy"
        },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      const text = await res.text();
      const retryable = res.status >= 500 || res.status === 429 || res.status === 403 && /rate limit/i.test(text);
      if (retryable && attempt < 4) {
        const wait = Number(res.headers.get("retry-after") ?? 0) * 1000 || 2 ** attempt * 1000;
        await sleep(Math.min(wait, 60000));
        continue;
      }
      let json = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        json = null;
      }
      return { status: res.status, json, text, link: res.headers.get("link") };
    }
  }
  return {
    get: (path) => request("GET", path),
    post: (path, body) => request("POST", path, body),
    patch: (path, body) => request("PATCH", path, body),
    delete: (path) => request("DELETE", path),
    async all(path, pick = (p) => p) {
      const out = [];
      let next = path + (path.includes("?") ? "&" : "?") + "per_page=100";
      while (next) {
        const res = await request("GET", next);
        if (res.status !== 200)
          throw new Error(`GET ${next}: ${res.status}`);
        out.push(...pick(res.json));
        next = res.link?.match(/<([^>]+)>;\s*rel="next"/)?.[1] ?? null;
      }
      return out;
    }
  };
}
async function fileText(api, repo, path, ref) {
  const res = await api.get(`/repos/${repo}/contents/${path}${ref ? `?ref=${encodeURIComponent(ref)}` : ""}`);
  if (res.status === 404)
    return null;
  if (res.status !== 200 || typeof res.json?.content !== "string")
    throw new Error(`read ${repo}/${path}: ${res.status}`);
  return Buffer.from(res.json.content, "base64").toString("utf8");
}

// src/provenance.ts
var bumpyBot = (userId) => ({ login: BOT_LOGIN, email: `${userId}+${BOT_LOGIN}@users.noreply.github.com` });
var commitOf = (c) => ({
  sha: c.sha,
  authorEmail: c.commit.author?.email ?? "",
  committerEmail: c.commit.committer?.email ?? "",
  authorLogin: c.author?.login ?? null,
  verified: c.commit.verification?.verified === true
});
var WRITE_ROLES = new Set(["admin", "maintain", "write"]);
var canWriteFrom = (p) => WRITE_ROLES.has(p?.role_name) || WRITE_ROLES.has(p?.permission);
var reviewOf = (r, canWrite) => ({
  id: r.id,
  login: r.user?.login ?? "",
  isBot: r.user?.type !== "User",
  state: r.state,
  commitId: r.commit_id ?? "",
  submittedAt: r.submitted_at ?? "",
  canWrite
});
async function listChanges(api, repo, baseSha, headSha) {
  const out = { files: [], first: true };
  const commits = await api.all(`/repos/${repo}/compare/${baseSha}...${headSha}`, (p) => {
    if (out.first)
      out.files = (p.files ?? []).map((f) => ({ filename: f.filename, status: f.status }));
    out.first = false;
    return p.commits ?? [];
  });
  return { commits: commits.map(commitOf), files: out.files };
}
var LOCKFILES = new Set(["package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock", "go.sum", "Cargo.lock"]);
var VERSION_FILES = new Set(["go.mod", "Cargo.toml", ".nvmrc", ".node-version"]);
var DOCKER = /^(Dockerfile|Containerfile)([.-].*)?$|\.(dockerfile|Dockerfile)$|^(docker-)?compose([.-].*)?\.ya?ml$/;
var PNPM_WORKSPACE = "pnpm-workspace.yaml";
var WORKFLOW = /(?:^|\/)\.github\/workflows\/[^/]+\.ya?ml$|(?:^|\/)action\.ya?ml$/;
var PYTHON = /^(?:pyproject\.toml|Pipfile|setup\.cfg|\.python-version)$|^[\w-]*requirements(?:[-.]\w+)?\.(?:txt|pip)$/;
var DEP_SECTIONS = new Set(["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]);
var VERSION_VALUE = /^(?:npm:[@a-z0-9._/-]+@)?[\^~<>=|*xX .\-+a-zA-Z0-9]*$/;
var aliasTarget = (v) => typeof v === "string" ? /^npm:(@?[^@]+)@/.exec(v)?.[1] ?? null : null;
var base = (p) => p.slice(p.lastIndexOf("/") + 1);
var isTokenFile = (path) => {
  const b = base(path);
  return VERSION_FILES.has(b) || DOCKER.test(b) || b === PNPM_WORKSPACE || PYTHON.test(b) || WORKFLOW.test(path);
};
var GITHUB_COMMITTER = "noreply@github.com";
var claimsBumpy = (c, bot) => c.authorEmail === bot.email || c.committerEmail === bot.email || c.authorLogin === bot.login || c.authorEmail === GITHUB_COMMITTER || !c.verified && c.committerEmail === GITHUB_COMMITTER;
var isBumpys = (c, bot) => c.verified && c.authorLogin === bot.login && c.authorEmail === bot.email && (c.committerEmail === bot.email || c.committerEmail === GITHUB_COMMITTER);
function manifestProblems(m) {
  if (m.base === null || m.head === null)
    return [`${m.path}: added or removed`];
  let a, b;
  try {
    a = JSON.parse(m.base);
    b = JSON.parse(m.head);
  } catch {
    return [`${m.path}: not valid JSON`];
  }
  const problems = [];
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!DEP_SECTIONS.has(key)) {
      if (JSON.stringify(a[key]) !== JSON.stringify(b[key]))
        problems.push(`${m.path}: changes ${key}, outside the dependency lists`);
      continue;
    }
    const before = a[key] ?? {};
    const after = b[key] ?? {};
    const names = new Set([...Object.keys(before), ...Object.keys(after)]);
    for (const name of names) {
      if (!(name in before) || !(name in after)) {
        problems.push(`${m.path}: ${key} adds or removes ${name}`);
      } else if (before[name] !== after[name]) {
        if (!(typeof after[name] === "string" && VERSION_VALUE.test(after[name]))) {
          problems.push(`${m.path}: ${key}.${name} is not a registry version`);
        } else if (aliasTarget(before[name]) !== aliasTarget(after[name])) {
          problems.push(`${m.path}: ${key}.${name} now installs a different package`);
        }
      }
    }
  }
  return problems;
}
var versionShape = (line) => line.replace(/\b(sha256|sha512):[0-9a-f]{64,128}\b/g, "<digest>").replace(/@[0-9a-f]{40}\b/g, "@<sha>").replace(/\bv?\d+(?:\.\d+)*(?:-[0-9A-Za-z.]+)?(?:\+[0-9A-Za-z.]+)?\b/g, "<version>").trimEnd();
var GO_REQUIREMENT = /^\s*(?:require\s+)?[A-Za-z0-9._~\-/]+ v[0-9][0-9A-Za-z.+\-]*(?:\s+\/\/ indirect)?\s*$/;
var DOCKER_VERSION_LINE = /^\s*(?:FROM|ARG|ENV)\s|^\s*image\s*:/i;
var DOCKER_SETTING = /^\s*(?:ARG|ENV)\s/i;
var SETTING_NAME = /(?:^|\s)([A-Za-z_][A-Za-z0-9_]*)(?==|\s|$)/g;
var VERSION_NAME = /(?:^|_)(?:VERSION|VER|TAG|DIGEST|SHA|RELEASE|IMAGE)(?:_|$)/i;
var USES_LINE = /^\s*(?:-\s+)?uses\s*:/;
var PY_REQUIREMENT = /(?:===?|[<>]=?|~=|!=|\^|~)\s*v?\d|=\s*["'][\^~<>=!]*\s*\d|^\s*\d[\w.+-]*\s*$/;
var settingNames = (l) => [...l.replace(DOCKER_SETTING, " ").matchAll(SETTING_NAME)].map((m) => m[1]);
function stripReleaseAgeExclude(text) {
  const out = [];
  let inside = false;
  for (const line of text.split(`
`)) {
    if (/^minimumReleaseAgeExclude\s*:/.test(line)) {
      inside = true;
      continue;
    }
    if (inside && (line.trim() === "" || /^\s/.test(line) || /^-\s/.test(line)))
      continue;
    inside = false;
    out.push(line);
  }
  return out;
}
function otherProblems(f) {
  if (f.base === null || f.head === null)
    return [`${f.path}: added or removed`];
  const b = base(f.path);
  let before = f.base.split(`
`);
  let after = f.head.split(`
`);
  if (b === PNPM_WORKSPACE) {
    before = stripReleaseAgeExclude(f.base);
    after = stripReleaseAgeExclude(f.head);
  }
  before = before.filter((l) => l.trim() !== "");
  after = after.filter((l) => l.trim() !== "");
  const removed = new Map;
  for (const l of before)
    removed.set(l, (removed.get(l) ?? 0) + 1);
  const added = [];
  for (const l of after) {
    const n = removed.get(l) ?? 0;
    if (n > 0)
      removed.set(l, n - 1);
    else
      added.push(l);
  }
  const gone = [...removed].flatMap(([l, n]) => Array(n).fill(l));
  const goneShapes = new Map;
  for (const l of gone)
    goneShapes.set(versionShape(l), (goneShapes.get(versionShape(l)) ?? 0) + 1);
  const problems = [];
  const unmatched = [];
  for (const l of added) {
    const s = versionShape(l);
    const n = goneShapes.get(s) ?? 0;
    if (n > 0)
      goneShapes.set(s, n - 1);
    else
      unmatched.push(l);
  }
  const leftover = [...goneShapes].flatMap(([s, n]) => Array(n).fill(s));
  const allowed = (l) => b === "go.mod" && GO_REQUIREMENT.test(l);
  const lineRule = WORKFLOW.test(f.path) ? USES_LINE : PYTHON.test(b) && b !== ".python-version" ? PY_REQUIREMENT : null;
  if (lineRule) {
    for (const l of added) {
      if (!lineRule.test(l))
        problems.push(`${f.path}: changes a line that holds no dependency version: ${l.trim().slice(0, 120)}`);
    }
  }
  if (DOCKER.test(b)) {
    for (const l of added) {
      const settings = DOCKER_SETTING.test(l) ? settingNames(l) : [];
      if (!DOCKER_VERSION_LINE.test(l) || settings.some((n) => !VERSION_NAME.test(n))) {
        problems.push(`${f.path}: changes a line that holds no image or version: ${l.trim().slice(0, 120)}`);
      }
    }
  }
  for (const l of unmatched)
    if (!allowed(l))
      problems.push(`${f.path}: adds a line that is not a version change: ${l.trim().slice(0, 120)}`);
  for (const l of leftover)
    if (!allowed(l))
      problems.push(`${f.path}: removes a line that is not a version change: ${l.trim().slice(0, 120)}`);
  return problems;
}
var DECISIONS = new Set(["APPROVED", "CHANGES_REQUESTED", "DISMISSED"]);
var isPerson = (r, bot) => !r.isBot && r.login !== bot.login && !r.login.endsWith("[bot]");
function headApprovers(reviews, headSha, bot, baseChangedAt) {
  if (!headSha)
    return [];
  const latest = new Map;
  for (const r of [...reviews].sort((a, b) => a.id - b.id)) {
    if (DECISIONS.has(r.state))
      latest.set(r.login.toLowerCase(), r);
  }
  return [...latest.values()].filter((r) => approvesHead(r, headSha, bot, baseChangedAt) && r.canWrite).map((r) => r.login);
}
var approvesHead = (r, headSha, bot, baseChangedAt) => r.state === "APPROVED" && r.commitId === headSha && isPerson(r, bot) && Date.parse(r.submittedAt) > baseChangedAt;
var BASE_CHANGES = new Set(["base_ref_changed", "automatic_base_change_succeeded"]);
async function personApprovals(api, repo, prNumber, raw, headSha, bot) {
  const warnings = [];
  let baseChangedAt = Infinity;
  try {
    const events = await api.all(`/repos/${repo}/issues/${prNumber}/events`);
    baseChangedAt = Math.max(0, ...events.filter((e) => BASE_CHANGES.has(e.event)).map((e) => Date.parse(e.created_at)));
    if (Number.isNaN(baseChangedAt))
      baseChangedAt = Infinity;
  } catch (err) {
    warnings.push(`cannot read when the base branch last changed (${err.message}); no approval counts`);
  }
  const canWrite = new Map;
  for (const r of raw) {
    const login = r.user?.login ?? "";
    if (canWrite.has(login) || !approvesHead(reviewOf(r, false), headSha, bot, baseChangedAt))
      continue;
    let ok = false;
    try {
      const res = await api.get(`/repos/${repo}/collaborators/${encodeURIComponent(login)}/permission`);
      if (res.status === 200)
        ok = canWriteFrom(res.json);
      else
        warnings.push(`cannot read ${login}'s permission (${res.status}); their approval does not count`);
    } catch (err) {
      warnings.push(`cannot read ${login}'s permission (${err.message}); their approval does not count`);
    }
    canWrite.set(login, ok);
  }
  return { reviews: raw.map((r) => reviewOf(r, canWrite.get(r.user?.login ?? "") === true)), baseChangedAt, warnings };
}
async function baseMoved(api, repo, prNumber, baseRef) {
  let res;
  try {
    res = await api.get(`/repos/${repo}/pulls/${prNumber}`);
  } catch (err) {
    return `cannot read the PR's current base (${err.message}); no approval counts`;
  }
  const live = res.json?.base?.ref;
  if (res.status !== 200 || typeof live !== "string")
    return `cannot read the PR's current base (${res.status}); no approval counts`;
  return live === baseRef ? null : `the PR's base changed since this run's event: retarget to ${baseRef}, approve again and re-run`;
}
async function decideProvenance(api, repo, prNumber, baseRef, input) {
  const first = checkProvenance({ ...input, reviews: [], baseChangedAt: 0 });
  if (first.ok)
    return { result: first, warnings: [] };
  let raw;
  try {
    raw = await api.all(`/repos/${repo}/pulls/${prNumber}/reviews`);
  } catch (err) {
    return { result: first, warnings: [`cannot read the reviews (${err.message}); no approval counts`] };
  }
  const moved = await baseMoved(api, repo, prNumber, baseRef);
  if (moved)
    return { result: { ...first, problems: [...first.problems, moved] }, warnings: [] };
  const { reviews, baseChangedAt, warnings } = await personApprovals(api, repo, prNumber, raw, input.headSha, input.bot);
  return { result: checkProvenance({ ...input, reviews, baseChangedAt }), warnings };
}
function checkProvenance(input) {
  const problems = [];
  const e = input.expected;
  if (e && input.commits.length !== e.commits) {
    problems.push(`the API listed ${input.commits.length} of ${e.commits} commits; rerun the check, or a person checks a PR this large`);
  }
  const last = input.commits.at(-1)?.sha;
  if (last !== input.headSha) {
    problems.push(`the listed commits end at ${last?.slice(0, 7) ?? "nothing"}, not head commit ${input.headSha.slice(0, 7)}; rerun the check`);
  }
  for (const c of input.commits) {
    if (claimsBumpy(c, input.bot) && !isBumpys(c, input.bot)) {
      problems.push(`commit ${c.sha.slice(0, 7)} claims to be Bumpy's but is not a verified commit by Bumpy's App`);
    }
  }
  const onBumpyBranch = input.headRef.startsWith(BRANCH_PREFIX);
  if (!onBumpyBranch) {
    if (input.prAuthor === input.bot.login)
      problems.push(`Bumpy's App opened this PR from ${input.headRef}, outside ${BRANCH_PREFIX}`);
    for (const c of input.commits) {
      if (isBumpys(c, input.bot))
        problems.push(`commit ${c.sha.slice(0, 7)} is Bumpy's, on ${input.headRef}, outside ${BRANCH_PREFIX}`);
    }
  }
  const bumpyOnly = onBumpyBranch && input.commits.length > 0 && input.commits.every((c) => isBumpys(c, input.bot));
  const content = [];
  if (bumpyOnly) {
    if (e && input.files.length !== e.files)
      content.push(`the API listed ${input.files.length} of ${e.files} files; a person checks a PR this large`);
    const submodules = new Set(input.submodulePaths);
    for (const f of input.files) {
      const b = base(f.filename);
      if (f.status === "removed" || f.status === "renamed")
        content.push(`${f.filename}: ${f.status}`);
      else if (b !== "package.json" && !LOCKFILES.has(b) && !isTokenFile(f.filename) && !submodules.has(f.filename)) {
        content.push(`${f.filename}: not a manifest or lock file`);
      }
    }
    for (const m of input.manifests)
      content.push(...manifestProblems(m));
    for (const o of input.others)
      content.push(...otherProblems(o));
  }
  if ((!bumpyOnly || content.length > 0) && headApprovers(input.reviews, input.headSha, input.bot, input.baseChangedAt).length === 0) {
    problems.push(...content);
    const why = bumpyOnly ? "Bumpy's commits change more than versions" : onBumpyBranch ? `a commit on this ${BRANCH_PREFIX} branch is not a verified Bumpy commit` : `this PR is not a Bumpy version bump`;
    problems.push(`${why}, and no person with write access has approved head commit ${input.headSha.slice(0, 7)}${Number.isFinite(input.baseChangedAt) && input.baseChangedAt > 0 ? " since the base branch last changed" : ""}: a person must approve the head commit, then re-run this check`);
  }
  return { ok: problems.length === 0, problems, bumpyOnly };
}

// src/cli/env.ts
function need(name) {
  const v = process.env[name];
  if (!v) {
    console.error(`${name} is not set`);
    process.exit(2);
  }
  return v;
}

// src/cli/provenance.ts
var event = JSON.parse(readFileSync(need("GITHUB_EVENT_PATH"), "utf8"));
var pr = event.pull_request;
var repo = event.repository.full_name;
var api = github(need("GITHUB_TOKEN"));
var user = await api.get(`/users/${encodeURIComponent(BOT_LOGIN)}`);
if (user.status !== 200 || typeof user.json?.id !== "number") {
  console.log(`::error::cannot resolve ${BOT_LOGIN} (${user.status}); provenance stays red until it can`);
  process.exit(1);
}
var bot = bumpyBot(user.json.id);
var { commits, files } = await listChanges(api, repo, pr.base.sha, pr.head.sha);
var change = async (f) => ({
  path: f.filename,
  base: f.status === "added" ? null : await fileText(api, repo, f.filename, pr.base.sha),
  head: f.status === "removed" ? null : await fileText(api, repo, f.filename, pr.head.sha)
});
var manifests = [];
var others = [];
for (const f of files) {
  if (f.filename === "package.json" || f.filename.endsWith("/package.json"))
    manifests.push(await change(f));
  else if (isTokenFile(f.filename))
    others.push(await change(f));
}
var gitmodules = await fileText(api, repo, ".gitmodules", pr.base.sha) ?? "";
var submodulePaths = [...gitmodules.matchAll(/^\s*path\s*=\s*(.+?)\s*$/gm)].map((m) => m[1]);
var { result, warnings } = await decideProvenance(api, repo, pr.number, pr.base.ref, {
  headRef: pr.head.ref,
  headSha: pr.head.sha,
  prAuthor: pr.user?.login ?? "",
  bot,
  commits,
  files,
  manifests,
  others,
  submodulePaths,
  expected: { commits: pr.commits, files: pr.changed_files }
});
for (const w of warnings)
  console.log(`::warning::${w}`);
for (const p of result.problems)
  console.log(`::error::${p}`);
console.log(result.ok ? "provenance ok" : `provenance red: ${result.problems.length} problems`);
process.exit(result.ok ? 0 : 1);
