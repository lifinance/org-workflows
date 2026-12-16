// @bun
// src/cli/provenance.ts
import { readFileSync } from "fs";

// src/lockfile-guard.ts
var GO_TOOLCHAIN = new Set(["stdlib", "toolchain"]);
var ALLOWED_HOSTS = new Set(["registry.npmjs.org", "registry.yarnpkg.com"]);
var CARGO_REGISTRIES = new Set(["registry+https://github.com/rust-lang/crates.io-index", "sparse+https://index.crates.io/"]);

// src/lockfile-entries.ts
var depNames = (...maps) => maps.flatMap((m) => m && typeof m === "object" ? Object.keys(m) : []);
var npm = (p) => ({ kind: "npm", ...p });
var LOCKFILE_FORMATS = {
  "package-lock.json": (t) => npm(npmEntries(t)),
  "npm-shrinkwrap.json": (t) => npm(npmEntries(t)),
  "pnpm-lock.yaml": (t) => npm(pnpmEntries(t)),
  "yarn.lock": (t) => npm(/^__metadata:/m.test(t) ? berryEntries(t) : yarnEntries(t)),
  "bun.lock": (t) => npm(bunEntries(t)),
  "go.sum": (t) => ({ kind: "hash", entries: goSumEntries(t) }),
  "Cargo.lock": (t) => ({ kind: "hash", entries: cargoEntries(t) })
};
var baseName = (p) => p.slice(p.lastIndexOf("/") + 1);
var toLf = (text) => text.replace(/\r\n?/g, `
`);
var formatOf = (path) => {
  const parse = Object.hasOwn(LOCKFILE_FORMATS, baseName(path)) ? LOCKFILE_FORMATS[baseName(path)] : undefined;
  return parse && ((text) => parse(toLf(text)));
};
var isCheckedLockfile = (path) => formatOf(path) !== undefined;
var str = (v) => typeof v === "string" && v !== "" ? v : null;
var REGISTRY_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
function splitSpec(spec) {
  const at = spec.indexOf("@", 1);
  if (at <= 0)
    return null;
  return { name: spec.slice(0, at), range: spec.slice(at + 1) };
}
var aliasTarget = (name, range) => range.startsWith("npm:") ? splitSpec(range.slice(4))?.name ?? name : name;
var aliasIf = (out, where, installed, name, parent) => {
  if (installed !== name)
    out.push(parent === undefined ? { where, installed, name } : { where, installed, name, parent });
};
var siteIf = (out, where, installed, name) => {
  if (installed !== name)
    out.push({ where, installed, name, site: true });
};
var DEP_MAPS = ["dependencies", "optionalDependencies", "peerDependencies"];
var depAliases = (out, where, parent, owner) => {
  for (const field of DEP_MAPS) {
    for (const [installed, v] of Object.entries(owner?.[field] ?? {})) {
      if (typeof v === "string" && v.startsWith("npm:"))
        aliasIf(out, `${where}.${field}.${installed}`, installed, aliasTarget(installed, v), parent);
    }
  }
};
var aliasPair = (a) => `${a.installed} ${a.name}`;
var aliasConfirmKey = (a) => a.parent === undefined ? null : `${a.parent} ${aliasPair(a)}`;
var EXPLICIT_KEY = /^( *)\? (.*)$/;
function parseYaml(text) {
  const lines = text.split(`
`);
  const out = [];
  for (let i = 0;i < lines.length; i++) {
    const m = EXPLICIT_KEY.exec(lines[i]);
    if (!m) {
      out.push(lines[i]);
      continue;
    }
    const indent = m[1];
    const raw = m[2].trimEnd();
    const quote = /^['"]/.exec(raw)?.[0];
    if (quote && (raw.length < 2 || !raw.endsWith(quote)))
      throw new Error(`explicit YAML key on line ${i + 1} spans lines`);
    out.push(`${indent}${quote ? raw : JSON.stringify(raw)}:`);
    const next = lines[i + 1];
    if (next !== undefined && (next.trimEnd() === `${indent}:` || next.startsWith(`${indent}: `))) {
      out.push(`${indent}  ${next.slice(indent.length + 2)}`);
      i++;
    }
  }
  const left = out.findIndex((l) => /^\s*\?(\s|$)/.test(l));
  if (left >= 0)
    throw new Error(`explicit YAML key on line ${left + 1} is not supported`);
  return Bun.YAML.parse(out.join(`
`));
}
var installedName = (key) => {
  const last = [...key.matchAll(/(?:^|\/)node_modules\//g)].at(-1);
  return last ? key.slice(last.index + last[0].length) : null;
};
function npmEntries(text) {
  const doc = JSON.parse(text);
  const entries = [];
  const aliases = [];
  if (doc?.packages && typeof doc.packages === "object") {
    for (const [key, e] of Object.entries(doc.packages)) {
      const installed = installedName(key);
      if (installed === null || !e || typeof e !== "object" || e.link)
        continue;
      const name = str(e.name) ?? installed;
      const version = typeof e.version === "string" ? e.version : "";
      entries.push({
        where: key,
        name,
        version,
        resolved: str(e.resolved),
        integrity: str(e.integrity),
        deps: depNames(e.dependencies, e.optionalDependencies, e.peerDependencies)
      });
      siteIf(aliases, key, installed, name);
      depAliases(aliases, key, `${name}@${version}`, e);
    }
  }
  const walk = (deps, prefix) => {
    if (!deps || typeof deps !== "object")
      return;
    for (const [key, e] of Object.entries(deps)) {
      if (!e || typeof e !== "object")
        continue;
      const where = `${prefix}node_modules/${key}`;
      const ver = typeof e.version === "string" ? e.version : "";
      const alias = ver.startsWith("npm:") ? splitSpec(ver.slice(4)) : null;
      entries.push({
        where,
        name: alias?.name ?? key,
        version: alias?.range ?? ver,
        resolved: str(e.resolved),
        integrity: str(e.integrity),
        deps: depNames(e.requires)
      });
      siteIf(aliases, where, key, alias?.name ?? key);
      depAliases(aliases, where, `${alias?.name ?? key}@${alias?.range ?? ver}`, { dependencies: e.requires });
      walk(e.dependencies, `${where}/`);
    }
  };
  walk(doc?.dependencies, doc?.packages ? "v1 " : "");
  return { entries, aliases };
}
function pnpmKey(key) {
  const k = key.replace(/^\//, "").replace(/\(.*$/, "");
  const at = /^((?:@[^/@]+\/)?[^/@]+)@(.+)$/.exec(k);
  if (at)
    return { name: at[1], version: at[2] };
  const slash = /^((?:@[^/@]+\/)?[^/@]+)\/([^/]+)$/.exec(k);
  return slash ? { name: slash[1], version: slash[2].replace(/_.*$/, "") } : null;
}
function pnpmRefTarget(ref, v5) {
  if (/^(link|file|workspace|git|github|https?):/.test(ref) || ref.includes("://"))
    return null;
  const r = ref.startsWith("/") ? ref : (v5 ? ref.replace(/_.*$/, "") : ref).replace(/^npm:/, "");
  return pnpmKey(r)?.name ?? null;
}
var PNPM_DEP_FIELDS = ["dependencies", "devDependencies", "optionalDependencies"];
function pnpmEntries(text) {
  const parsed = parseYaml(text);
  const docs = Array.isArray(parsed) ? parsed : [parsed];
  const entries = [];
  const aliases = [];
  for (const doc of docs) {
    const v5 = Number.parseFloat(String(doc?.lockfileVersion ?? "")) < 6;
    const readDeps = (where, owner, parent) => {
      for (const field of PNPM_DEP_FIELDS) {
        for (const [installed, v] of Object.entries(owner?.[field] ?? {})) {
          const ref = typeof v === "string" ? v : typeof v?.version === "string" ? v.version : null;
          const target = ref === null ? null : pnpmRefTarget(ref, v5);
          if (target !== null)
            aliasIf(aliases, `${where}.${field}.${installed}`, installed, target, parent);
        }
      }
    };
    readDeps("root", doc);
    for (const [k, imp] of Object.entries(doc?.importers ?? {}))
      readDeps(`importers[${k}]`, imp);
    const idOf = (k) => {
      const id = pnpmKey(k);
      return id ? `${id.name}@${id.version}` : undefined;
    };
    const baseKey = (k) => k.replace(/\(.*$/, "");
    const peersOf = (k) => depNames(doc?.packages?.[baseKey(k)]?.peerDependencies, doc?.packages?.[k]?.peerDependencies);
    const snapDeps = new Map;
    const snapPeers = new Map;
    const addTo = (m, k, names) => {
      const set = m.get(k) ?? m.set(k, new Set).get(k);
      for (const n of names)
        set.add(n);
    };
    for (const [k, snap] of Object.entries(doc?.snapshots ?? {})) {
      readDeps(`snapshots[${k}]`, snap, idOf(k));
      const peers = peersOf(k);
      const listed = depNames(snap?.dependencies, snap?.optionalDependencies);
      addTo(snapDeps, baseKey(k), listed.filter((d) => !peers.includes(d)));
      addTo(snapPeers, baseKey(k), listed.filter((d) => peers.includes(d)));
    }
    for (const [key, e] of Object.entries(doc?.packages ?? {})) {
      readDeps(`packages[${key}]`, e, idOf(key));
      const id = pnpmKey(key);
      const r = e?.resolution ?? {};
      const deps = [...depNames(e?.dependencies, e?.optionalDependencies), ...snapDeps.get(baseKey(key)) ?? []];
      if (!id) {
        entries.push({ where: key, name: key, version: "", resolved: str(r.tarball), integrity: str(r.integrity), deps, peers: [...snapPeers.get(baseKey(key)) ?? []] });
        continue;
      }
      const own = str(e?.name);
      const ownVersion = str(e?.version);
      const identity = own !== null && own !== id.name ? `names ${own} but its key is ${id.name}` : ownVersion !== null && ownVersion !== id.version ? `says version ${ownVersion} but its key is ${id.version}` : undefined;
      const source = r.type !== undefined || str(r.tarball) === null && str(r.integrity) === null ? `resolves from ${typeof r.type === "string" ? r.type : "no registry tarball or integrity"}, not the registry; a person checks it` : undefined;
      const conflict = [identity, source].filter((c) => c !== undefined).join("; ") || undefined;
      entries.push({ where: key, name: id.name, version: id.version, resolved: str(r.tarball), integrity: str(r.integrity), deps, peers: [...snapPeers.get(baseKey(key)) ?? []], conflict });
    }
  }
  return { entries, aliases };
}
var unquote = (s) => s.trim().replace(/^"(.*)"$/, "$1");
function specsOf(key, name, where, aliases) {
  const specs = key.split(/,\s*/).flatMap((s) => splitSpec(unquote(s)) ?? []);
  const first = specs[0] ? aliasTarget(specs[0].name, specs[0].range) : null;
  const resolved = name ?? first;
  let declared;
  for (const s of specs) {
    const target = aliasTarget(s.name, s.range);
    if (resolved !== null && target !== resolved && declared === undefined)
      declared = target;
    siteIf(aliases, where, s.name, target);
  }
  return { first, declared };
}
var fragmentOf = (resolved) => {
  const hash = resolved?.indexOf("#") ?? -1;
  return resolved && hash >= 0 ? resolved.slice(hash + 1).toLowerCase() : null;
};
var sriParts = (s) => {
  const parts = s.trim().split(/\s+/).map((p) => /^(sha1|sha256|sha384|sha512)-([A-Za-z0-9+/_-]+={0,2})(\?.*)?$/.exec(p));
  return parts.every((m) => m !== null) ? new Map(parts.map((m) => [m[1], m[2]])) : null;
};
var integritySha1 = (e) => {
  const b64 = e.integrity ? sriParts(e.integrity)?.get("sha1") : undefined;
  return b64 === undefined ? null : Buffer.from(b64, "base64").toString("hex");
};
var strength = ["sha1", "sha256", "sha384", "sha512"];
function digestChange(old, now) {
  if (!now.integrity && !now.fragment)
    return "removed";
  const matched = new Set;
  if (old.fragment && now.fragment) {
    if (old.fragment !== now.fragment)
      return "changed";
    matched.add("sha1");
  }
  const a = old.integrity ? sriParts(old.integrity) : null;
  if (old.integrity && now.integrity) {
    const b = sriParts(now.integrity);
    if (a === null || b === null) {
      if (old.integrity !== now.integrity)
        return "changed";
      matched.add("opaque");
    } else {
      for (const [algo, v] of a) {
        const w = b.get(algo);
        if (w === undefined)
          continue;
        if (w !== v)
          return "changed";
        matched.add(algo);
      }
    }
  }
  for (const [x, y] of [
    [old.fragment, integritySha1(now)],
    [integritySha1(old), now.fragment]
  ]) {
    if (!x || !y)
      continue;
    if (x !== y)
      return "changed";
    matched.add("sha1");
  }
  const held = old.integrity && a === null ? ["opaque"] : [...a?.keys() ?? [], ...old.fragment ? ["sha1"] : []];
  const strongest = held.sort((x, y) => strength.indexOf(y) - strength.indexOf(x))[0];
  return strongest !== undefined && matched.has(strongest) ? null : "changed";
}
function yarnEntries(text) {
  const entries = [];
  const aliases = [];
  let header = null;
  let fields = {};
  let deps = {};
  const flush = () => {
    if (header === null)
      return;
    const { first, declared } = specsOf(header, null, header, aliases);
    if (first === null)
      return;
    const version = fields.version ?? "";
    depAliases(aliases, header, `${first}@${version}`, { dependencies: deps });
    entries.push({
      where: header,
      name: first,
      version,
      resolved: str(fields.resolved),
      integrity: str(fields.integrity),
      fragment: fragmentOf(str(fields.resolved)),
      declared,
      deps: Object.keys(deps)
    });
  };
  for (const line of text.split(`
`)) {
    if (line.trim() === "" || line.startsWith("#"))
      continue;
    if (!/^\s/.test(line)) {
      flush();
      header = line.replace(/:\s*$/, "");
      fields = {};
      deps = {};
      continue;
    }
    const d = /^ {4}("[^"]*"|\S+) (.+)$/.exec(line);
    if (d)
      deps[unquote(d[1])] = unquote(d[2]);
    const m = /^ {2}("[^"]*"|[^\s:"]+):? (.+)$/.exec(line);
    if (m)
      fields[unquote(m[1])] = unquote(m[2]);
  }
  flush();
  return { entries, aliases };
}
function berryEntries(text) {
  const doc = parseYaml(text);
  const scope = String(doc?.__metadata?.cacheKey ?? "");
  const entries = [];
  const aliases = [];
  for (const [key, e] of Object.entries(doc ?? {})) {
    if (key === "__metadata" || !e || typeof e !== "object")
      continue;
    const deps = depNames(e.dependencies, e.optionalDependencies, e.peerDependencies);
    const res = typeof e.resolution === "string" ? /^(@?[^@]+)@(.+)$/.exec(e.resolution) : null;
    if (!res) {
      entries.push({ where: key, name: splitSpec(unquote(key.split(/,\s*/)[0]))?.name ?? key, version: "", resolved: null, integrity: str(e.checksum), scope, deps });
      continue;
    }
    const npmRes = /^npm:(.+)$/.exec(res[2]);
    const { declared } = specsOf(key, res[1], key, aliases);
    if (!npmRes) {
      entries.push({ where: key, name: res[1], version: str(e.version) ?? "", resolved: e.resolution, integrity: str(e.checksum), declared, scope, deps });
      continue;
    }
    const version = npmRes[1];
    depAliases(aliases, key, `${res[1]}@${version}`, e);
    const own = str(e.version);
    entries.push({
      where: key,
      name: res[1],
      version,
      resolved: null,
      integrity: str(e.checksum),
      declared,
      scope,
      deps,
      conflict: own !== null && own !== version ? `says version ${own} but its resolution is ${version}` : undefined
    });
  }
  return { entries, aliases, scope };
}
var stripTrailingCommas = (text) => {
  let out = "";
  let inString = false;
  for (let i = 0;i < text.length; i++) {
    const c = text[i];
    if (inString) {
      out += c;
      if (c === "\\")
        out += text[++i] ?? "";
      else if (c === '"')
        inString = false;
      continue;
    }
    if (c === '"')
      inString = true;
    else if (c === ",") {
      const next = /\S/.exec(text.slice(i + 1))?.[0];
      if (next === "}" || next === "]")
        continue;
    }
    out += c;
  }
  return out;
};
var DIGEST = /^sha(?:1|256|384|512)-/;
var bunInstalled = (key) => {
  const parts = key.split("/");
  const last = parts.length - 1;
  return last > 0 && parts[last - 1].startsWith("@") ? `${parts[last - 1]}/${parts[last]}` : parts[last];
};
function bunEntries(text) {
  const doc = JSON.parse(stripTrailingCommas(text));
  const entries = [];
  const aliases = [];
  for (const [key, e] of Object.entries(doc?.packages ?? {})) {
    if (!Array.isArray(e) || typeof e[0] !== "string")
      continue;
    const spec = splitSpec(e[0]);
    if (!spec)
      continue;
    const isRegistry = REGISTRY_VERSION.test(spec.range);
    const meta = e.find((x) => x !== null && typeof x === "object" && !Array.isArray(x));
    entries.push({
      where: key,
      name: spec.name,
      version: spec.range,
      resolved: isRegistry ? str(e[1]) : null,
      integrity: e.slice(1).find((x) => typeof x === "string" && DIGEST.test(x)) ?? null,
      deps: depNames(meta?.dependencies, meta?.optionalDependencies, meta?.peerDependencies)
    });
    siteIf(aliases, key, bunInstalled(key), spec.name);
    if (meta)
      depAliases(aliases, key, e[0], meta);
  }
  return { entries, aliases };
}
function goSumEntries(text) {
  const out = [];
  for (const line of text.split(`
`)) {
    const [mod, ver, hash] = line.trim().split(/\s+/);
    if (mod && ver && hash)
      out.push({ where: `${mod} ${ver}`, name: mod, version: ver, resolved: null, integrity: hash });
  }
  return out;
}
function cargoEntries(text) {
  const doc = Bun.TOML.parse(text);
  const out = [];
  const legacy = new Set;
  for (const [k, v] of Object.entries(doc?.metadata ?? {})) {
    const m = /^checksum (\S+) (\S+) \((.*)\)$/.exec(k);
    if (m && typeof v === "string")
      legacy.add(`${m[1]} ${m[2]} ${m[3]}`);
  }
  for (const p of doc?.package ?? []) {
    if (typeof p?.name !== "string" || typeof p?.version !== "string")
      continue;
    const checksum = typeof p.checksum === "string" ? p.checksum : null;
    if (checksum === null && legacy.has(`${p.name} ${p.version} ${p.source ?? ""}`))
      continue;
    if (checksum === null && !(typeof p.source === "string" && p.source.startsWith("registry+")) && !(typeof p.source === "string" && p.source.startsWith("sparse+")))
      continue;
    const deps = (Array.isArray(p.dependencies) ? p.dependencies : []).flatMap((d) => typeof d === "string" ? [d.split(" ")[0]] : []);
    out.push({ where: `${p.name} ${p.version} ${p.source ?? ""}`, name: p.name, version: p.version, resolved: null, integrity: checksum, deps });
  }
  for (const [k, v] of Object.entries(doc?.metadata ?? {})) {
    const m = /^checksum (\S+) (\S+) \((.*)\)$/.exec(k);
    if (m && typeof v === "string")
      out.push({ where: `${m[1]} ${m[2]} ${m[3]}`, name: m[1], version: m[2], resolved: null, integrity: v });
  }
  return out;
}
function isRegistryTarball(url, name, version) {
  const hash = url.indexOf("#");
  const bare = hash < 0 ? url : url.slice(0, hash);
  if (hash >= 0 && !/^[0-9a-fA-F]{40,128}$/.test(url.slice(hash + 1)))
    return false;
  if (/[\\?]|%2e|%5c|\/\.{0,2}(?:\/|$)/i.test(bare.replace(/^https:\/\//, "")))
    return false;
  let u;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || !ALLOWED_HOSTS.has(u.hostname) || u.port !== "" || u.username || u.password || u.search)
    return false;
  const file = `/-/${name.slice(name.lastIndexOf("/") + 1)}-${version}.tgz`;
  const paths = [`/${name}${file}`];
  if (name.startsWith("@"))
    paths.push(`/${name.replace("/", "%2f")}${file}`, `/${name.replace("/", "%2F")}${file}`);
  return paths.includes(u.pathname);
}
var same = (a, b) => a.name === b.name && a.version === b.version && a.resolved === b.resolved && a.integrity === b.integrity && (a.fragment ?? null) === (b.fragment ?? null) && a.conflict === b.conflict;
var short = (s) => s.length > 160 ? `${s.slice(0, 157)}...` : s;
function lockfileProblems(f) {
  if (f.head === null)
    return [];
  const parse = formatOf(f.path);
  if (!parse)
    return [];
  let before, after;
  try {
    before = f.base === null ? { kind: "npm", entries: [] } : parse(f.base);
    after = parse(f.head);
  } catch (e) {
    return [`${f.path}: cannot read the lockfile (${e instanceof Error ? e.message : String(e)}); a person checks it`];
  }
  const idOf = (e) => after.kind === "npm" ? `${e.name}@${e.version}` : e.where;
  const baseAt = new Map(before.entries.map((e) => [e.where, e]));
  const digests = new Map;
  for (const e of before.entries)
    if ((e.integrity || e.fragment) && !digests.has(idOf(e)))
      digests.set(idOf(e), e);
  const problems = new Set;
  if (before.entries.length > 0 && (before.scope ?? "") !== (after.scope ?? "")) {
    problems.add(`${f.path}: cache key changed from ${before.scope || "none"} to ${after.scope || "none"}, a person checks every checksum`);
  }
  for (const e of after.entries) {
    const was = baseAt.get(e.where);
    if (was && was.name === e.name && was.version === e.version) {
      const added = (e.deps ?? []).filter((d) => !(was.deps ?? []).includes(d) && !(was.peers ?? []).includes(d));
      if (added.length > 0)
        problems.add(`${f.path}: ${e.where} gained ${added.length === 1 ? "dependency" : "dependencies"} ${added.join(", ")} without a version change`);
      if (same(was, e))
        continue;
    }
    const id = idOf(e);
    if (e.conflict !== undefined)
      problems.add(`${f.path}: ${e.where} ${e.conflict}`);
    if (after.kind === "hash" && !e.integrity)
      problems.add(`${f.path}: ${id}: no checksum`);
    if (after.kind === "npm") {
      if (was && was.name !== e.name)
        problems.add(`${f.path}: ${e.where} now installs ${e.name} instead of ${was.name}`);
      if (e.declared !== undefined && e.declared !== e.name)
        problems.add(`${f.path}: ${e.where} asks for ${e.declared} but resolves to ${e.name}`);
      if (!REGISTRY_VERSION.test(e.version)) {
        problems.add(`${f.path}: ${id}: not a registry version`);
      } else if (e.resolved !== null && !isRegistryTarball(e.resolved, e.name, e.version)) {
        problems.add(`${f.path}: ${id}: resolved ${short(e.resolved)} is not the registry tarball of ${id}`);
      }
    }
    const old = digests.get(id);
    if (old && (old.scope ?? "") === (e.scope ?? "")) {
      const change = digestChange(old, e);
      if (change !== null)
        problems.add(`${f.path}: ${id}: integrity ${change} while the version stayed the same`);
    }
  }
  const knownAliases = new Set((before.aliases ?? []).map(aliasPair));
  const confirmed = new Set(f.confirmedAliases ?? []);
  const confirmedPairs = new Set([...confirmed].map((k) => k.slice(k.indexOf(" ") + 1)));
  const vouched = (a) => {
    const key = aliasConfirmKey(a);
    return key !== null ? confirmed.has(key) : a.site === true && confirmedPairs.has(aliasPair(a));
  };
  for (const a of after.aliases ?? []) {
    if (!knownAliases.has(aliasPair(a)) && !vouched(a)) {
      problems.add(`${f.path}: ${a.where} installs ${a.name} under the name ${a.installed}, an alias neither the base nor a published dependent declares`);
    }
  }
  return [...problems];
}
var parseQuietly = (parse, text) => {
  if (text === null)
    return { kind: "npm", entries: [] };
  try {
    return parse(text);
  } catch {
    return null;
  }
};
async function confirmAliases(f, fetchJson, budget = 20) {
  const parse = formatOf(f.path);
  if (!parse || f.head === null)
    return [];
  const before = parseQuietly(parse, f.base);
  const after = parseQuietly(parse, f.head);
  if (!before || !after)
    return [];
  const known = new Set((before.aliases ?? []).map(aliasPair));
  const wanted = new Map;
  for (const a of after.aliases ?? []) {
    const key = aliasConfirmKey(a);
    if (key !== null && !known.has(aliasPair(a)))
      wanted.set(key, a);
  }
  const manifests = new Map;
  const confirmed = [];
  const load = new Map;
  for (const { parent } of wanted.values())
    load.set(parent, (load.get(parent) ?? 0) + 1);
  const queue = [...wanted].sort(([, a], [, b]) => load.get(b.parent) - load.get(a.parent));
  for (const [key, { installed, name, parent }] of queue) {
    const spec = splitSpec(parent);
    if (!spec || !REGISTRY_VERSION.test(spec.range))
      continue;
    if (!manifests.has(parent)) {
      if (budget-- <= 0)
        continue;
      manifests.set(parent, await fetchJson(`https://registry.npmjs.org/${spec.name.replace("/", "%2f")}/${spec.range}`).catch(() => null));
    }
    const m = manifests.get(parent);
    const declares = DEP_MAPS.some((field) => {
      const v = m?.[field]?.[installed];
      return typeof v === "string" && v.startsWith("npm:") && aliasTarget(installed, v) === name;
    });
    if (declares)
      confirmed.push(key);
  }
  return confirmed;
}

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
  const res = await api.get(`/repos/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}${ref ? `?ref=${encodeURIComponent(ref)}` : ""}`);
  if (res.status === 404)
    return null;
  if (res.status !== 200 || typeof res.json?.content !== "string")
    throw new Error(`read ${repo}/${path}: ${res.status}`);
  if (res.json.encoding === "none") {
    const blob = await api.get(`/repos/${repo}/git/blobs/${res.json.sha}`);
    if (blob.status !== 200 || typeof blob.json?.content !== "string")
      throw new Error(`read ${repo}/${path} blob: ${blob.status}`);
    return Buffer.from(blob.json.content, "base64").toString("utf8");
  }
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
var aliasTarget2 = (v) => typeof v === "string" ? /^npm:(@?[^@]+)@/.exec(v)?.[1] ?? null : null;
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
        } else if (aliasTarget2(before[name]) !== aliasTarget2(after[name])) {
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
  if (isCheckedLockfile(f.path) && !WORKFLOW.test(f.path))
    return lockfileProblems(f);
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
  else if (isTokenFile(f.filename) || isCheckedLockfile(f.filename) && pr.head.ref.startsWith(BRANCH_PREFIX))
    others.push(await change(f));
}
var fetchJson = async (url) => {
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok)
    throw new Error(`${url}: ${res.status}`);
  return res.json();
};
for (const f of others)
  if (isCheckedLockfile(f.path))
    f.confirmedAliases = await confirmAliases(f, fetchJson);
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
