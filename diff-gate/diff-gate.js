// @bun
var __create = Object.create;
var __getProtoOf = Object.getPrototypeOf;
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __toESM = (mod, isNodeMode, target) => {
  target = mod != null ? __create(__getProtoOf(mod)) : {};
  const to = isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target;
  for (let key of __getOwnPropNames(mod))
    if (!__hasOwnProp.call(to, key))
      __defProp(to, key, {
        get: () => mod[key],
        enumerable: true
      });
  return to;
};
var __commonJS = (cb, mod) => () => (mod || cb((mod = { exports: {} }).exports, mod), mod.exports);

// node_modules/semver/internal/constants.js
var require_constants = __commonJS((exports, module) => {
  var SEMVER_SPEC_VERSION = "2.0.0";
  var MAX_LENGTH = 256;
  var MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER || 9007199254740991;
  var MAX_SAFE_COMPONENT_LENGTH = 16;
  var MAX_SAFE_BUILD_LENGTH = MAX_LENGTH - 6;
  var RELEASE_TYPES = [
    "major",
    "premajor",
    "minor",
    "preminor",
    "patch",
    "prepatch",
    "prerelease"
  ];
  module.exports = {
    MAX_LENGTH,
    MAX_SAFE_COMPONENT_LENGTH,
    MAX_SAFE_BUILD_LENGTH,
    MAX_SAFE_INTEGER,
    RELEASE_TYPES,
    SEMVER_SPEC_VERSION,
    FLAG_INCLUDE_PRERELEASE: 1,
    FLAG_LOOSE: 2
  };
});

// node_modules/semver/internal/debug.js
var require_debug = __commonJS((exports, module) => {
  var debug = typeof process === "object" && process.env && process.env.NODE_DEBUG && /\bsemver\b/i.test(process.env.NODE_DEBUG) ? (...args) => console.error("SEMVER", ...args) : () => {};
  module.exports = debug;
});

// node_modules/semver/internal/re.js
var require_re = __commonJS((exports, module) => {
  var {
    MAX_SAFE_COMPONENT_LENGTH,
    MAX_SAFE_BUILD_LENGTH,
    MAX_LENGTH
  } = require_constants();
  var debug = require_debug();
  exports = module.exports = {};
  var re = exports.re = [];
  var safeRe = exports.safeRe = [];
  var src = exports.src = [];
  var safeSrc = exports.safeSrc = [];
  var t = exports.t = {};
  var R = 0;
  var LETTERDASHNUMBER = "[a-zA-Z0-9-]";
  var safeRegexReplacements = [
    ["\\s", 1],
    ["\\d", MAX_LENGTH],
    [LETTERDASHNUMBER, MAX_SAFE_BUILD_LENGTH]
  ];
  var makeSafeRegex = (value) => {
    for (const [token, max] of safeRegexReplacements) {
      value = value.split(`${token}*`).join(`${token}{0,${max}}`).split(`${token}+`).join(`${token}{1,${max}}`);
    }
    return value;
  };
  var createToken = (name, value, isGlobal) => {
    const safe = makeSafeRegex(value);
    const index = R++;
    debug(name, index, value);
    t[name] = index;
    src[index] = value;
    safeSrc[index] = safe;
    re[index] = new RegExp(value, isGlobal ? "g" : undefined);
    safeRe[index] = new RegExp(safe, isGlobal ? "g" : undefined);
  };
  createToken("NUMERICIDENTIFIER", "0|[1-9]\\d*");
  createToken("NUMERICIDENTIFIERLOOSE", "\\d+");
  createToken("NONNUMERICIDENTIFIER", `\\d*[a-zA-Z-]${LETTERDASHNUMBER}*`);
  createToken("MAINVERSION", `(${src[t.NUMERICIDENTIFIER]})\\.` + `(${src[t.NUMERICIDENTIFIER]})\\.` + `(${src[t.NUMERICIDENTIFIER]})`);
  createToken("MAINVERSIONLOOSE", `(${src[t.NUMERICIDENTIFIERLOOSE]})\\.` + `(${src[t.NUMERICIDENTIFIERLOOSE]})\\.` + `(${src[t.NUMERICIDENTIFIERLOOSE]})`);
  createToken("PRERELEASEIDENTIFIER", `(?:${src[t.NONNUMERICIDENTIFIER]}|${src[t.NUMERICIDENTIFIER]})`);
  createToken("PRERELEASEIDENTIFIERLOOSE", `(?:${src[t.NONNUMERICIDENTIFIER]}|${src[t.NUMERICIDENTIFIERLOOSE]})`);
  createToken("PRERELEASE", `(?:-(${src[t.PRERELEASEIDENTIFIER]}(?:\\.${src[t.PRERELEASEIDENTIFIER]})*))`);
  createToken("PRERELEASELOOSE", `(?:-?(${src[t.PRERELEASEIDENTIFIERLOOSE]}(?:\\.${src[t.PRERELEASEIDENTIFIERLOOSE]})*))`);
  createToken("BUILDIDENTIFIER", `${LETTERDASHNUMBER}+`);
  createToken("BUILD", `(?:\\+(${src[t.BUILDIDENTIFIER]}(?:\\.${src[t.BUILDIDENTIFIER]})*))`);
  createToken("FULLPLAIN", `v?${src[t.MAINVERSION]}${src[t.PRERELEASE]}?${src[t.BUILD]}?`);
  createToken("FULL", `^${src[t.FULLPLAIN]}$`);
  createToken("LOOSEPLAIN", `[v=\\s]*${src[t.MAINVERSIONLOOSE]}${src[t.PRERELEASELOOSE]}?${src[t.BUILD]}?`);
  createToken("LOOSE", `^${src[t.LOOSEPLAIN]}$`);
  createToken("GTLT", "((?:<|>)?=?)");
  createToken("XRANGEIDENTIFIERLOOSE", `${src[t.NUMERICIDENTIFIERLOOSE]}|x|X|\\*`);
  createToken("XRANGEIDENTIFIER", `${src[t.NUMERICIDENTIFIER]}|x|X|\\*`);
  createToken("XRANGEPLAIN", `[v=\\s]*(${src[t.XRANGEIDENTIFIER]})` + `(?:\\.(${src[t.XRANGEIDENTIFIER]})` + `(?:\\.(${src[t.XRANGEIDENTIFIER]})` + `(?:${src[t.PRERELEASE]})?${src[t.BUILD]}?` + `)?)?`);
  createToken("XRANGEPLAINLOOSE", `[v=\\s]*(${src[t.XRANGEIDENTIFIERLOOSE]})` + `(?:\\.(${src[t.XRANGEIDENTIFIERLOOSE]})` + `(?:\\.(${src[t.XRANGEIDENTIFIERLOOSE]})` + `(?:${src[t.PRERELEASELOOSE]})?${src[t.BUILD]}?` + `)?)?`);
  createToken("XRANGE", `^${src[t.GTLT]}\\s*${src[t.XRANGEPLAIN]}$`);
  createToken("XRANGELOOSE", `^${src[t.GTLT]}\\s*${src[t.XRANGEPLAINLOOSE]}$`);
  createToken("COERCEPLAIN", `${"(^|[^\\d])" + "(\\d{1,"}${MAX_SAFE_COMPONENT_LENGTH}})` + `(?:\\.(\\d{1,${MAX_SAFE_COMPONENT_LENGTH}}))?` + `(?:\\.(\\d{1,${MAX_SAFE_COMPONENT_LENGTH}}))?`);
  createToken("COERCE", `${src[t.COERCEPLAIN]}(?:$|[^\\d])`);
  createToken("COERCEFULL", src[t.COERCEPLAIN] + `(?:${src[t.PRERELEASE]})?` + `(?:${src[t.BUILD]})?` + `(?:$|[^\\d])`);
  createToken("COERCERTL", src[t.COERCE], true);
  createToken("COERCERTLFULL", src[t.COERCEFULL], true);
  createToken("LONETILDE", "(?:~>?)");
  createToken("TILDETRIM", `(\\s*)${src[t.LONETILDE]}\\s+`, true);
  exports.tildeTrimReplace = "$1~";
  createToken("TILDE", `^${src[t.LONETILDE]}${src[t.XRANGEPLAIN]}$`);
  createToken("TILDELOOSE", `^${src[t.LONETILDE]}${src[t.XRANGEPLAINLOOSE]}$`);
  createToken("LONECARET", "(?:\\^)");
  createToken("CARETTRIM", `(\\s*)${src[t.LONECARET]}\\s+`, true);
  exports.caretTrimReplace = "$1^";
  createToken("CARET", `^${src[t.LONECARET]}${src[t.XRANGEPLAIN]}$`);
  createToken("CARETLOOSE", `^${src[t.LONECARET]}${src[t.XRANGEPLAINLOOSE]}$`);
  createToken("COMPARATORLOOSE", `^${src[t.GTLT]}\\s*(${src[t.LOOSEPLAIN]})$|^$`);
  createToken("COMPARATOR", `^${src[t.GTLT]}\\s*(${src[t.FULLPLAIN]})$|^$`);
  createToken("COMPARATORTRIM", `(\\s*)${src[t.GTLT]}\\s*(${src[t.LOOSEPLAIN]}|${src[t.XRANGEPLAIN]})`, true);
  exports.comparatorTrimReplace = "$1$2$3";
  createToken("HYPHENRANGE", `^\\s*(${src[t.XRANGEPLAIN]})` + `\\s+-\\s+` + `(${src[t.XRANGEPLAIN]})` + `\\s*$`);
  createToken("HYPHENRANGELOOSE", `^\\s*(${src[t.XRANGEPLAINLOOSE]})` + `\\s+-\\s+` + `(${src[t.XRANGEPLAINLOOSE]})` + `\\s*$`);
  createToken("STAR", "(<|>)?=?\\s*\\*");
  createToken("GTE0", "^\\s*>=\\s*0\\.0\\.0\\s*$");
  createToken("GTE0PRE", "^\\s*>=\\s*0\\.0\\.0-0\\s*$");
});

// node_modules/semver/internal/parse-options.js
var require_parse_options = __commonJS((exports, module) => {
  var looseOption = Object.freeze({ loose: true });
  var emptyOpts = Object.freeze({});
  var parseOptions = (options) => {
    if (!options) {
      return emptyOpts;
    }
    if (typeof options !== "object") {
      return looseOption;
    }
    return options;
  };
  module.exports = parseOptions;
});

// node_modules/semver/internal/identifiers.js
var require_identifiers = __commonJS((exports, module) => {
  var numeric = /^[0-9]+$/;
  var compareIdentifiers = (a, b) => {
    if (typeof a === "number" && typeof b === "number") {
      return a === b ? 0 : a < b ? -1 : 1;
    }
    const anum = numeric.test(a);
    const bnum = numeric.test(b);
    if (anum && bnum) {
      a = +a;
      b = +b;
    }
    return a === b ? 0 : anum && !bnum ? -1 : bnum && !anum ? 1 : a < b ? -1 : 1;
  };
  var rcompareIdentifiers = (a, b) => compareIdentifiers(b, a);
  module.exports = {
    compareIdentifiers,
    rcompareIdentifiers
  };
});

// node_modules/semver/classes/semver.js
var require_semver = __commonJS((exports, module) => {
  var debug = require_debug();
  var { MAX_LENGTH, MAX_SAFE_INTEGER } = require_constants();
  var { safeRe: re, t } = require_re();
  var parseOptions = require_parse_options();
  var { compareIdentifiers } = require_identifiers();
  var isPrereleaseIdentifier = (prerelease, identifier) => {
    const identifiers = identifier.split(".");
    if (identifiers.length > prerelease.length) {
      return false;
    }
    for (let i = 0;i < identifiers.length; i++) {
      if (compareIdentifiers(prerelease[i], identifiers[i]) !== 0) {
        return false;
      }
    }
    return true;
  };

  class SemVer {
    constructor(version, options) {
      options = parseOptions(options);
      if (version instanceof SemVer) {
        if (version.loose === !!options.loose && version.includePrerelease === !!options.includePrerelease) {
          return version;
        } else {
          version = version.version;
        }
      } else if (typeof version !== "string") {
        throw new TypeError(`Invalid version. Must be a string. Got type "${typeof version}".`);
      }
      if (version.length > MAX_LENGTH) {
        throw new TypeError(`version is longer than ${MAX_LENGTH} characters`);
      }
      debug("SemVer", version, options);
      this.options = options;
      this.loose = !!options.loose;
      this.includePrerelease = !!options.includePrerelease;
      const m = version.trim().match(options.loose ? re[t.LOOSE] : re[t.FULL]);
      if (!m) {
        throw new TypeError(`Invalid Version: ${version}`);
      }
      this.raw = version;
      this.major = +m[1];
      this.minor = +m[2];
      this.patch = +m[3];
      if (this.major > MAX_SAFE_INTEGER || this.major < 0) {
        throw new TypeError("Invalid major version");
      }
      if (this.minor > MAX_SAFE_INTEGER || this.minor < 0) {
        throw new TypeError("Invalid minor version");
      }
      if (this.patch > MAX_SAFE_INTEGER || this.patch < 0) {
        throw new TypeError("Invalid patch version");
      }
      if (!m[4]) {
        this.prerelease = [];
      } else {
        this.prerelease = m[4].split(".").map((id) => {
          if (/^[0-9]+$/.test(id)) {
            const num = +id;
            if (num >= 0 && num < MAX_SAFE_INTEGER) {
              return num;
            }
          }
          return id;
        });
      }
      this.build = m[5] ? m[5].split(".") : [];
      this.format();
    }
    format() {
      this.version = `${this.major}.${this.minor}.${this.patch}`;
      if (this.prerelease.length) {
        this.version += `-${this.prerelease.join(".")}`;
      }
      return this.version;
    }
    toString() {
      return this.version;
    }
    compare(other) {
      debug("SemVer.compare", this.version, this.options, other);
      if (!(other instanceof SemVer)) {
        if (typeof other === "string" && other === this.version) {
          return 0;
        }
        other = new SemVer(other, this.options);
      }
      if (other.version === this.version) {
        return 0;
      }
      return this.compareMain(other) || this.comparePre(other);
    }
    compareMain(other) {
      if (!(other instanceof SemVer)) {
        other = new SemVer(other, this.options);
      }
      if (this.major < other.major) {
        return -1;
      }
      if (this.major > other.major) {
        return 1;
      }
      if (this.minor < other.minor) {
        return -1;
      }
      if (this.minor > other.minor) {
        return 1;
      }
      if (this.patch < other.patch) {
        return -1;
      }
      if (this.patch > other.patch) {
        return 1;
      }
      return 0;
    }
    comparePre(other) {
      if (!(other instanceof SemVer)) {
        other = new SemVer(other, this.options);
      }
      if (this.prerelease.length && !other.prerelease.length) {
        return -1;
      } else if (!this.prerelease.length && other.prerelease.length) {
        return 1;
      } else if (!this.prerelease.length && !other.prerelease.length) {
        return 0;
      }
      let i = 0;
      do {
        const a = this.prerelease[i];
        const b = other.prerelease[i];
        debug("prerelease compare", i, a, b);
        if (a === undefined && b === undefined) {
          return 0;
        } else if (b === undefined) {
          return 1;
        } else if (a === undefined) {
          return -1;
        } else if (a === b) {
          continue;
        } else {
          return compareIdentifiers(a, b);
        }
      } while (++i);
    }
    compareBuild(other) {
      if (!(other instanceof SemVer)) {
        other = new SemVer(other, this.options);
      }
      let i = 0;
      do {
        const a = this.build[i];
        const b = other.build[i];
        debug("build compare", i, a, b);
        if (a === undefined && b === undefined) {
          return 0;
        } else if (b === undefined) {
          return 1;
        } else if (a === undefined) {
          return -1;
        } else if (a === b) {
          continue;
        } else {
          return compareIdentifiers(a, b);
        }
      } while (++i);
    }
    inc(release, identifier, identifierBase) {
      if (release.startsWith("pre")) {
        if (!identifier && identifierBase === false) {
          throw new Error("invalid increment argument: identifier is empty");
        }
        if (identifier) {
          const match = `-${identifier}`.match(this.options.loose ? re[t.PRERELEASELOOSE] : re[t.PRERELEASE]);
          if (!match || match[1] !== identifier) {
            throw new Error(`invalid identifier: ${identifier}`);
          }
        }
      }
      switch (release) {
        case "premajor":
          this.prerelease.length = 0;
          this.patch = 0;
          this.minor = 0;
          this.major++;
          this.inc("pre", identifier, identifierBase);
          break;
        case "preminor":
          this.prerelease.length = 0;
          this.patch = 0;
          this.minor++;
          this.inc("pre", identifier, identifierBase);
          break;
        case "prepatch":
          this.prerelease.length = 0;
          this.inc("patch", identifier, identifierBase);
          this.inc("pre", identifier, identifierBase);
          break;
        case "prerelease":
          if (this.prerelease.length === 0) {
            this.inc("patch", identifier, identifierBase);
          }
          this.inc("pre", identifier, identifierBase);
          break;
        case "release":
          if (this.prerelease.length === 0) {
            throw new Error(`version ${this.raw} is not a prerelease`);
          }
          this.prerelease.length = 0;
          break;
        case "major":
          if (this.minor !== 0 || this.patch !== 0 || this.prerelease.length === 0) {
            this.major++;
          }
          this.minor = 0;
          this.patch = 0;
          this.prerelease = [];
          break;
        case "minor":
          if (this.patch !== 0 || this.prerelease.length === 0) {
            this.minor++;
          }
          this.patch = 0;
          this.prerelease = [];
          break;
        case "patch":
          if (this.prerelease.length === 0) {
            this.patch++;
          }
          this.prerelease = [];
          break;
        case "pre": {
          const base = Number(identifierBase) ? 1 : 0;
          if (this.prerelease.length === 0) {
            this.prerelease = [base];
          } else {
            let i = this.prerelease.length;
            while (--i >= 0) {
              if (typeof this.prerelease[i] === "number") {
                this.prerelease[i]++;
                i = -2;
              }
            }
            if (i === -1) {
              if (identifier === this.prerelease.join(".") && identifierBase === false) {
                throw new Error("invalid increment argument: identifier already exists");
              }
              this.prerelease.push(base);
            }
          }
          if (identifier) {
            let prerelease = [identifier, base];
            if (identifierBase === false) {
              prerelease = [identifier];
            }
            if (isPrereleaseIdentifier(this.prerelease, identifier)) {
              const prereleaseBase = this.prerelease[identifier.split(".").length];
              if (isNaN(prereleaseBase)) {
                this.prerelease = prerelease;
              }
            } else {
              this.prerelease = prerelease;
            }
          }
          break;
        }
        default:
          throw new Error(`invalid increment argument: ${release}`);
      }
      this.raw = this.format();
      if (this.build.length) {
        this.raw += `+${this.build.join(".")}`;
      }
      return this;
    }
  }
  module.exports = SemVer;
});

// node_modules/semver/functions/parse.js
var require_parse = __commonJS((exports, module) => {
  var SemVer = require_semver();
  var parse = (version, options, throwErrors = false) => {
    if (version instanceof SemVer) {
      return version;
    }
    try {
      return new SemVer(version, options);
    } catch (er) {
      if (!throwErrors) {
        return null;
      }
      throw er;
    }
  };
  module.exports = parse;
});

// node_modules/semver/functions/valid.js
var require_valid = __commonJS((exports, module) => {
  var parse = require_parse();
  var valid = (version, options) => {
    const v = parse(version, options);
    return v ? v.version : null;
  };
  module.exports = valid;
});

// node_modules/semver/functions/clean.js
var require_clean = __commonJS((exports, module) => {
  var parse = require_parse();
  var clean = (version, options) => {
    const s = parse(version.trim().replace(/^[=v]+/, ""), options);
    return s ? s.version : null;
  };
  module.exports = clean;
});

// node_modules/semver/functions/inc.js
var require_inc = __commonJS((exports, module) => {
  var SemVer = require_semver();
  var inc = (version, release, options, identifier, identifierBase) => {
    if (typeof options === "string") {
      identifierBase = identifier;
      identifier = options;
      options = undefined;
    }
    try {
      return new SemVer(version instanceof SemVer ? version.version : version, options).inc(release, identifier, identifierBase).version;
    } catch (er) {
      return null;
    }
  };
  module.exports = inc;
});

// node_modules/semver/functions/diff.js
var require_diff = __commonJS((exports, module) => {
  var parse = require_parse();
  var diff = (version1, version2) => {
    const v1 = parse(version1, null, true);
    const v2 = parse(version2, null, true);
    const comparison = v1.compare(v2);
    if (comparison === 0) {
      return null;
    }
    const v1Higher = comparison > 0;
    const highVersion = v1Higher ? v1 : v2;
    const lowVersion = v1Higher ? v2 : v1;
    const highHasPre = !!highVersion.prerelease.length;
    const lowHasPre = !!lowVersion.prerelease.length;
    if (lowHasPre && !highHasPre) {
      if (!lowVersion.patch && !lowVersion.minor) {
        return "major";
      }
      if (lowVersion.compareMain(highVersion) === 0) {
        if (lowVersion.minor && !lowVersion.patch) {
          return "minor";
        }
        return "patch";
      }
    }
    const prefix = highHasPre ? "pre" : "";
    if (v1.major !== v2.major) {
      return prefix + "major";
    }
    if (v1.minor !== v2.minor) {
      return prefix + "minor";
    }
    if (v1.patch !== v2.patch) {
      return prefix + "patch";
    }
    return "prerelease";
  };
  module.exports = diff;
});

// node_modules/semver/functions/major.js
var require_major = __commonJS((exports, module) => {
  var SemVer = require_semver();
  var major = (a, loose) => new SemVer(a, loose).major;
  module.exports = major;
});

// node_modules/semver/functions/minor.js
var require_minor = __commonJS((exports, module) => {
  var SemVer = require_semver();
  var minor = (a, loose) => new SemVer(a, loose).minor;
  module.exports = minor;
});

// node_modules/semver/functions/patch.js
var require_patch = __commonJS((exports, module) => {
  var SemVer = require_semver();
  var patch = (a, loose) => new SemVer(a, loose).patch;
  module.exports = patch;
});

// node_modules/semver/functions/prerelease.js
var require_prerelease = __commonJS((exports, module) => {
  var parse = require_parse();
  var prerelease = (version, options) => {
    const parsed = parse(version, options);
    return parsed && parsed.prerelease.length ? parsed.prerelease : null;
  };
  module.exports = prerelease;
});

// node_modules/semver/functions/compare.js
var require_compare = __commonJS((exports, module) => {
  var SemVer = require_semver();
  var compare = (a, b, loose) => new SemVer(a, loose).compare(new SemVer(b, loose));
  module.exports = compare;
});

// node_modules/semver/functions/rcompare.js
var require_rcompare = __commonJS((exports, module) => {
  var compare = require_compare();
  var rcompare = (a, b, loose) => compare(b, a, loose);
  module.exports = rcompare;
});

// node_modules/semver/functions/compare-loose.js
var require_compare_loose = __commonJS((exports, module) => {
  var compare = require_compare();
  var compareLoose = (a, b) => compare(a, b, true);
  module.exports = compareLoose;
});

// node_modules/semver/functions/compare-build.js
var require_compare_build = __commonJS((exports, module) => {
  var SemVer = require_semver();
  var compareBuild = (a, b, loose) => {
    const versionA = new SemVer(a, loose);
    const versionB = new SemVer(b, loose);
    return versionA.compare(versionB) || versionA.compareBuild(versionB);
  };
  module.exports = compareBuild;
});

// node_modules/semver/functions/sort.js
var require_sort = __commonJS((exports, module) => {
  var compareBuild = require_compare_build();
  var sort = (list, loose) => list.sort((a, b) => compareBuild(a, b, loose));
  module.exports = sort;
});

// node_modules/semver/functions/rsort.js
var require_rsort = __commonJS((exports, module) => {
  var compareBuild = require_compare_build();
  var rsort = (list, loose) => list.sort((a, b) => compareBuild(b, a, loose));
  module.exports = rsort;
});

// node_modules/semver/functions/gt.js
var require_gt = __commonJS((exports, module) => {
  var compare = require_compare();
  var gt = (a, b, loose) => compare(a, b, loose) > 0;
  module.exports = gt;
});

// node_modules/semver/functions/lt.js
var require_lt = __commonJS((exports, module) => {
  var compare = require_compare();
  var lt = (a, b, loose) => compare(a, b, loose) < 0;
  module.exports = lt;
});

// node_modules/semver/functions/eq.js
var require_eq = __commonJS((exports, module) => {
  var compare = require_compare();
  var eq = (a, b, loose) => compare(a, b, loose) === 0;
  module.exports = eq;
});

// node_modules/semver/functions/neq.js
var require_neq = __commonJS((exports, module) => {
  var compare = require_compare();
  var neq = (a, b, loose) => compare(a, b, loose) !== 0;
  module.exports = neq;
});

// node_modules/semver/functions/gte.js
var require_gte = __commonJS((exports, module) => {
  var compare = require_compare();
  var gte = (a, b, loose) => compare(a, b, loose) >= 0;
  module.exports = gte;
});

// node_modules/semver/functions/lte.js
var require_lte = __commonJS((exports, module) => {
  var compare = require_compare();
  var lte = (a, b, loose) => compare(a, b, loose) <= 0;
  module.exports = lte;
});

// node_modules/semver/functions/cmp.js
var require_cmp = __commonJS((exports, module) => {
  var eq = require_eq();
  var neq = require_neq();
  var gt = require_gt();
  var gte = require_gte();
  var lt = require_lt();
  var lte = require_lte();
  var cmp = (a, op, b, loose) => {
    switch (op) {
      case "===":
        if (typeof a === "object") {
          a = a.version;
        }
        if (typeof b === "object") {
          b = b.version;
        }
        return a === b;
      case "!==":
        if (typeof a === "object") {
          a = a.version;
        }
        if (typeof b === "object") {
          b = b.version;
        }
        return a !== b;
      case "":
      case "=":
      case "==":
        return eq(a, b, loose);
      case "!=":
        return neq(a, b, loose);
      case ">":
        return gt(a, b, loose);
      case ">=":
        return gte(a, b, loose);
      case "<":
        return lt(a, b, loose);
      case "<=":
        return lte(a, b, loose);
      default:
        throw new TypeError(`Invalid operator: ${op}`);
    }
  };
  module.exports = cmp;
});

// node_modules/semver/functions/coerce.js
var require_coerce = __commonJS((exports, module) => {
  var SemVer = require_semver();
  var parse = require_parse();
  var { safeRe: re, t } = require_re();
  var coerce = (version, options) => {
    if (version instanceof SemVer) {
      return version;
    }
    if (typeof version === "number") {
      version = String(version);
    }
    if (typeof version !== "string") {
      return null;
    }
    options = options || {};
    let match = null;
    if (!options.rtl) {
      match = version.match(options.includePrerelease ? re[t.COERCEFULL] : re[t.COERCE]);
    } else {
      const coerceRtlRegex = options.includePrerelease ? re[t.COERCERTLFULL] : re[t.COERCERTL];
      let next;
      while ((next = coerceRtlRegex.exec(version)) && (!match || match.index + match[0].length !== version.length)) {
        if (!match || next.index + next[0].length !== match.index + match[0].length) {
          match = next;
        }
        coerceRtlRegex.lastIndex = next.index + next[1].length + next[2].length;
      }
      coerceRtlRegex.lastIndex = -1;
    }
    if (match === null) {
      return null;
    }
    const major = match[2];
    const minor = match[3] || "0";
    const patch = match[4] || "0";
    const prerelease = options.includePrerelease && match[5] ? `-${match[5]}` : "";
    const build = options.includePrerelease && match[6] ? `+${match[6]}` : "";
    return parse(`${major}.${minor}.${patch}${prerelease}${build}`, options);
  };
  module.exports = coerce;
});

// node_modules/semver/functions/truncate.js
var require_truncate = __commonJS((exports, module) => {
  var parse = require_parse();
  var constants = require_constants();
  var SemVer = require_semver();
  var truncate = (version, truncation, options) => {
    if (!constants.RELEASE_TYPES.includes(truncation)) {
      return null;
    }
    const clonedVersion = cloneInputVersion(version, options);
    return clonedVersion && doTruncation(clonedVersion, truncation);
  };
  var cloneInputVersion = (version, options) => {
    const versionStringToParse = version instanceof SemVer ? version.version : version;
    return parse(versionStringToParse, options);
  };
  var doTruncation = (version, truncation) => {
    if (isPrerelease(truncation)) {
      return version.version;
    }
    version.prerelease = [];
    switch (truncation) {
      case "major":
        version.minor = 0;
        version.patch = 0;
        break;
      case "minor":
        version.patch = 0;
        break;
    }
    return version.format();
  };
  var isPrerelease = (type) => {
    return type.startsWith("pre");
  };
  module.exports = truncate;
});

// node_modules/semver/internal/lrucache.js
var require_lrucache = __commonJS((exports, module) => {
  class LRUCache {
    constructor() {
      this.max = 1000;
      this.map = new Map;
    }
    get(key) {
      const value = this.map.get(key);
      if (value === undefined) {
        return;
      } else {
        this.map.delete(key);
        this.map.set(key, value);
        return value;
      }
    }
    delete(key) {
      return this.map.delete(key);
    }
    set(key, value) {
      const deleted = this.delete(key);
      if (!deleted && value !== undefined) {
        if (this.map.size >= this.max) {
          const firstKey = this.map.keys().next().value;
          this.delete(firstKey);
        }
        this.map.set(key, value);
      }
      return this;
    }
  }
  module.exports = LRUCache;
});

// node_modules/semver/classes/range.js
var require_range = __commonJS((exports, module) => {
  var SPACE_CHARACTERS = /\s+/g;

  class Range {
    constructor(range, options) {
      options = parseOptions(options);
      if (range instanceof Range) {
        if (range.loose === !!options.loose && range.includePrerelease === !!options.includePrerelease) {
          return range;
        } else {
          return new Range(range.raw, options);
        }
      }
      if (range instanceof Comparator) {
        this.raw = range.value;
        this.set = [[range]];
        this.formatted = undefined;
        return this;
      }
      this.options = options;
      this.loose = !!options.loose;
      this.includePrerelease = !!options.includePrerelease;
      this.raw = range.trim().replace(SPACE_CHARACTERS, " ");
      this.set = this.raw.split("||").map((r) => this.parseRange(r.trim())).filter((c) => c.length);
      if (!this.set.length) {
        throw new TypeError(`Invalid SemVer Range: ${this.raw}`);
      }
      if (this.set.length > 1) {
        const first = this.set[0];
        this.set = this.set.filter((c) => !isNullSet(c[0]));
        if (this.set.length === 0) {
          this.set = [first];
        } else if (this.set.length > 1) {
          for (const c of this.set) {
            if (c.length === 1 && isAny(c[0])) {
              this.set = [c];
              break;
            }
          }
        }
      }
      this.formatted = undefined;
    }
    get range() {
      if (this.formatted === undefined) {
        this.formatted = "";
        for (let i = 0;i < this.set.length; i++) {
          if (i > 0) {
            this.formatted += "||";
          }
          const comps = this.set[i];
          for (let k = 0;k < comps.length; k++) {
            if (k > 0) {
              this.formatted += " ";
            }
            this.formatted += comps[k].toString().trim();
          }
        }
      }
      return this.formatted;
    }
    format() {
      return this.range;
    }
    toString() {
      return this.range;
    }
    parseRange(range) {
      range = range.replace(BUILDSTRIPRE, "");
      const memoOpts = (this.options.includePrerelease && FLAG_INCLUDE_PRERELEASE) | (this.options.loose && FLAG_LOOSE);
      const memoKey = memoOpts + ":" + range;
      const cached = cache.get(memoKey);
      if (cached) {
        return cached;
      }
      const loose = this.options.loose;
      const hr = loose ? re[t.HYPHENRANGELOOSE] : re[t.HYPHENRANGE];
      range = range.replace(hr, hyphenReplace(this.options.includePrerelease));
      debug("hyphen replace", range);
      range = range.replace(re[t.COMPARATORTRIM], comparatorTrimReplace);
      debug("comparator trim", range);
      range = range.replace(re[t.TILDETRIM], tildeTrimReplace);
      debug("tilde trim", range);
      range = range.replace(re[t.CARETTRIM], caretTrimReplace);
      debug("caret trim", range);
      let rangeList = range.split(" ").map((comp) => parseComparator(comp, this.options)).join(" ").split(/\s+/).map((comp) => replaceGTE0(comp, this.options));
      if (loose) {
        rangeList = rangeList.filter((comp) => {
          debug("loose invalid filter", comp, this.options);
          return !!comp.match(re[t.COMPARATORLOOSE]);
        });
      }
      debug("range list", rangeList);
      const rangeMap = new Map;
      const comparators = rangeList.map((comp) => new Comparator(comp, this.options));
      for (const comp of comparators) {
        if (isNullSet(comp)) {
          return [comp];
        }
        rangeMap.set(comp.value, comp);
      }
      if (rangeMap.size > 1 && rangeMap.has("")) {
        rangeMap.delete("");
      }
      const result = [...rangeMap.values()];
      cache.set(memoKey, result);
      return result;
    }
    intersects(range, options) {
      if (!(range instanceof Range)) {
        throw new TypeError("a Range is required");
      }
      return this.set.some((thisComparators) => {
        return isSatisfiable(thisComparators, options) && range.set.some((rangeComparators) => {
          return isSatisfiable(rangeComparators, options) && thisComparators.every((thisComparator) => {
            return rangeComparators.every((rangeComparator) => {
              return thisComparator.intersects(rangeComparator, options);
            });
          });
        });
      });
    }
    test(version) {
      if (!version) {
        return false;
      }
      if (typeof version === "string") {
        try {
          version = new SemVer(version, this.options);
        } catch (er) {
          return false;
        }
      }
      for (let i = 0;i < this.set.length; i++) {
        if (testSet(this.set[i], version, this.options)) {
          return true;
        }
      }
      return false;
    }
  }
  module.exports = Range;
  var LRU = require_lrucache();
  var cache = new LRU;
  var parseOptions = require_parse_options();
  var Comparator = require_comparator();
  var debug = require_debug();
  var SemVer = require_semver();
  var {
    safeRe: re,
    src,
    t,
    comparatorTrimReplace,
    tildeTrimReplace,
    caretTrimReplace
  } = require_re();
  var { FLAG_INCLUDE_PRERELEASE, FLAG_LOOSE } = require_constants();
  var BUILDSTRIPRE = new RegExp(src[t.BUILD], "g");
  var isNullSet = (c) => c.value === "<0.0.0-0";
  var isAny = (c) => c.value === "";
  var isSatisfiable = (comparators, options) => {
    let result = true;
    const remainingComparators = comparators.slice();
    let testComparator = remainingComparators.pop();
    while (result && remainingComparators.length) {
      result = remainingComparators.every((otherComparator) => {
        return testComparator.intersects(otherComparator, options);
      });
      testComparator = remainingComparators.pop();
    }
    return result;
  };
  var parseComparator = (comp, options) => {
    comp = comp.replace(re[t.BUILD], "");
    debug("comp", comp, options);
    comp = replaceCarets(comp, options);
    debug("caret", comp);
    comp = replaceTildes(comp, options);
    debug("tildes", comp);
    comp = replaceXRanges(comp, options);
    debug("xrange", comp);
    comp = replaceStars(comp, options);
    debug("stars", comp);
    return comp;
  };
  var isX = (id) => !id || id.toLowerCase() === "x" || id === "*";
  var invalidXRangeOrder = (M, m, p) => isX(M) && !isX(m) || isX(m) && p && !isX(p);
  var replaceTildes = (comp, options) => {
    return comp.trim().split(/\s+/).map((c) => replaceTilde(c, options)).join(" ");
  };
  var replaceTilde = (comp, options) => {
    const r = options.loose ? re[t.TILDELOOSE] : re[t.TILDE];
    const z = options.includePrerelease ? "-0" : "";
    return comp.replace(r, (_, M, m, p, pr) => {
      debug("tilde", comp, _, M, m, p, pr);
      let ret;
      if (isX(M)) {
        ret = "";
      } else if (isX(m)) {
        ret = `>=${M}.0.0${z} <${+M + 1}.0.0-0`;
      } else if (isX(p)) {
        ret = `>=${M}.${m}.0${z} <${M}.${+m + 1}.0-0`;
      } else if (pr) {
        debug("replaceTilde pr", pr);
        ret = `>=${M}.${m}.${p}-${pr} <${M}.${+m + 1}.0-0`;
      } else {
        ret = `>=${M}.${m}.${p} <${M}.${+m + 1}.0-0`;
      }
      debug("tilde return", ret);
      return ret;
    });
  };
  var replaceCarets = (comp, options) => {
    return comp.trim().split(/\s+/).map((c) => replaceCaret(c, options)).join(" ");
  };
  var replaceCaret = (comp, options) => {
    debug("caret", comp, options);
    const r = options.loose ? re[t.CARETLOOSE] : re[t.CARET];
    const z = options.includePrerelease ? "-0" : "";
    return comp.replace(r, (_, M, m, p, pr) => {
      debug("caret", comp, _, M, m, p, pr);
      let ret;
      if (isX(M)) {
        ret = "";
      } else if (isX(m)) {
        ret = `>=${M}.0.0${z} <${+M + 1}.0.0-0`;
      } else if (isX(p)) {
        if (M === "0") {
          ret = `>=${M}.${m}.0${z} <${M}.${+m + 1}.0-0`;
        } else {
          ret = `>=${M}.${m}.0${z} <${+M + 1}.0.0-0`;
        }
      } else if (pr) {
        debug("replaceCaret pr", pr);
        if (M === "0") {
          if (m === "0") {
            ret = `>=${M}.${m}.${p}-${pr} <${M}.${m}.${+p + 1}-0`;
          } else {
            ret = `>=${M}.${m}.${p}-${pr} <${M}.${+m + 1}.0-0`;
          }
        } else {
          ret = `>=${M}.${m}.${p}-${pr} <${+M + 1}.0.0-0`;
        }
      } else {
        debug("no pr");
        if (M === "0") {
          if (m === "0") {
            ret = `>=${M}.${m}.${p} <${M}.${m}.${+p + 1}-0`;
          } else {
            ret = `>=${M}.${m}.${p} <${M}.${+m + 1}.0-0`;
          }
        } else {
          ret = `>=${M}.${m}.${p} <${+M + 1}.0.0-0`;
        }
      }
      debug("caret return", ret);
      return ret;
    });
  };
  var replaceXRanges = (comp, options) => {
    debug("replaceXRanges", comp, options);
    return comp.split(/\s+/).map((c) => replaceXRange(c, options)).join(" ");
  };
  var replaceXRange = (comp, options) => {
    comp = comp.trim();
    const r = options.loose ? re[t.XRANGELOOSE] : re[t.XRANGE];
    return comp.replace(r, (ret, gtlt, M, m, p, pr) => {
      debug("xRange", comp, ret, gtlt, M, m, p, pr);
      if (invalidXRangeOrder(M, m, p)) {
        return comp;
      }
      const xM = isX(M);
      const xm = xM || isX(m);
      const xp = xm || isX(p);
      const anyX = xp;
      if (gtlt === "=" && anyX) {
        gtlt = "";
      }
      pr = options.includePrerelease ? "-0" : "";
      if (xM) {
        if (gtlt === ">" || gtlt === "<") {
          ret = "<0.0.0-0";
        } else {
          ret = "*";
        }
      } else if (gtlt && anyX) {
        if (xm) {
          m = 0;
        }
        p = 0;
        if (gtlt === ">") {
          gtlt = ">=";
          if (xm) {
            M = +M + 1;
            m = 0;
            p = 0;
          } else {
            m = +m + 1;
            p = 0;
          }
        } else if (gtlt === "<=") {
          gtlt = "<";
          if (xm) {
            M = +M + 1;
          } else {
            m = +m + 1;
          }
        }
        if (gtlt === "<") {
          pr = "-0";
        }
        ret = `${gtlt + M}.${m}.${p}${pr}`;
      } else if (xm) {
        ret = `>=${M}.0.0${pr} <${+M + 1}.0.0-0`;
      } else if (xp) {
        ret = `>=${M}.${m}.0${pr} <${M}.${+m + 1}.0-0`;
      }
      debug("xRange return", ret);
      return ret;
    });
  };
  var replaceStars = (comp, options) => {
    debug("replaceStars", comp, options);
    return comp.trim().replace(re[t.STAR], "");
  };
  var replaceGTE0 = (comp, options) => {
    debug("replaceGTE0", comp, options);
    return comp.trim().replace(re[options.includePrerelease ? t.GTE0PRE : t.GTE0], "");
  };
  var hyphenReplace = (incPr) => ($0, from, fM, fm, fp, fpr, fb, to, tM, tm, tp, tpr) => {
    if (isX(fM)) {
      from = "";
    } else if (isX(fm)) {
      from = `>=${fM}.0.0${incPr ? "-0" : ""}`;
    } else if (isX(fp)) {
      from = `>=${fM}.${fm}.0${incPr ? "-0" : ""}`;
    } else if (fpr) {
      from = `>=${from}`;
    } else {
      from = `>=${from}${incPr ? "-0" : ""}`;
    }
    if (isX(tM)) {
      to = "";
    } else if (isX(tm)) {
      to = `<${+tM + 1}.0.0-0`;
    } else if (isX(tp)) {
      to = `<${tM}.${+tm + 1}.0-0`;
    } else if (tpr) {
      to = `<=${tM}.${tm}.${tp}-${tpr}`;
    } else if (incPr) {
      to = `<${tM}.${tm}.${+tp + 1}-0`;
    } else {
      to = `<=${to}`;
    }
    return `${from} ${to}`.trim();
  };
  var testSet = (set, version, options) => {
    for (let i = 0;i < set.length; i++) {
      if (!set[i].test(version)) {
        return false;
      }
    }
    if (version.prerelease.length && !options.includePrerelease) {
      for (let i = 0;i < set.length; i++) {
        debug(set[i].semver);
        if (set[i].semver === Comparator.ANY) {
          continue;
        }
        if (set[i].semver.prerelease.length > 0) {
          const allowed = set[i].semver;
          if (allowed.major === version.major && allowed.minor === version.minor && allowed.patch === version.patch) {
            return true;
          }
        }
      }
      return false;
    }
    return true;
  };
});

// node_modules/semver/classes/comparator.js
var require_comparator = __commonJS((exports, module) => {
  var ANY = Symbol("SemVer ANY");

  class Comparator {
    static get ANY() {
      return ANY;
    }
    constructor(comp, options) {
      options = parseOptions(options);
      if (comp instanceof Comparator) {
        if (comp.loose === !!options.loose) {
          return comp;
        } else {
          comp = comp.value;
        }
      }
      comp = comp.trim().split(/\s+/).join(" ");
      debug("comparator", comp, options);
      this.options = options;
      this.loose = !!options.loose;
      this.parse(comp);
      if (this.semver === ANY) {
        this.value = "";
      } else {
        this.value = this.operator + this.semver.version;
      }
      debug("comp", this);
    }
    parse(comp) {
      const r = this.options.loose ? re[t.COMPARATORLOOSE] : re[t.COMPARATOR];
      const m = comp.match(r);
      if (!m) {
        throw new TypeError(`Invalid comparator: ${comp}`);
      }
      this.operator = m[1] !== undefined ? m[1] : "";
      if (this.operator === "=") {
        this.operator = "";
      }
      if (!m[2]) {
        this.semver = ANY;
      } else {
        this.semver = new SemVer(m[2], this.options.loose);
      }
    }
    toString() {
      return this.value;
    }
    test(version) {
      debug("Comparator.test", version, this.options.loose);
      if (this.semver === ANY || version === ANY) {
        return true;
      }
      if (typeof version === "string") {
        try {
          version = new SemVer(version, this.options);
        } catch (er) {
          return false;
        }
      }
      return cmp(version, this.operator, this.semver, this.options);
    }
    intersects(comp, options) {
      if (!(comp instanceof Comparator)) {
        throw new TypeError("a Comparator is required");
      }
      if (this.operator === "") {
        if (this.value === "") {
          return true;
        }
        return new Range(comp.value, options).test(this.value);
      } else if (comp.operator === "") {
        if (comp.value === "") {
          return true;
        }
        return new Range(this.value, options).test(comp.semver);
      }
      options = parseOptions(options);
      if (options.includePrerelease && (this.value === "<0.0.0-0" || comp.value === "<0.0.0-0")) {
        return false;
      }
      if (!options.includePrerelease && (this.value.startsWith("<0.0.0") || comp.value.startsWith("<0.0.0"))) {
        return false;
      }
      if (this.operator.startsWith(">") && comp.operator.startsWith(">")) {
        return true;
      }
      if (this.operator.startsWith("<") && comp.operator.startsWith("<")) {
        return true;
      }
      if (this.semver.version === comp.semver.version && this.operator.includes("=") && comp.operator.includes("=")) {
        return true;
      }
      if (cmp(this.semver, "<", comp.semver, options) && this.operator.startsWith(">") && comp.operator.startsWith("<")) {
        return true;
      }
      if (cmp(this.semver, ">", comp.semver, options) && this.operator.startsWith("<") && comp.operator.startsWith(">")) {
        return true;
      }
      return false;
    }
  }
  module.exports = Comparator;
  var parseOptions = require_parse_options();
  var { safeRe: re, t } = require_re();
  var cmp = require_cmp();
  var debug = require_debug();
  var SemVer = require_semver();
  var Range = require_range();
});

// node_modules/semver/functions/satisfies.js
var require_satisfies = __commonJS((exports, module) => {
  var Range = require_range();
  var satisfies = (version, range, options) => {
    try {
      range = new Range(range, options);
    } catch (er) {
      return false;
    }
    return range.test(version);
  };
  module.exports = satisfies;
});

// node_modules/semver/ranges/to-comparators.js
var require_to_comparators = __commonJS((exports, module) => {
  var Range = require_range();
  var toComparators = (range, options) => new Range(range, options).set.map((comp) => comp.map((c) => c.value).join(" ").trim().split(" "));
  module.exports = toComparators;
});

// node_modules/semver/ranges/max-satisfying.js
var require_max_satisfying = __commonJS((exports, module) => {
  var SemVer = require_semver();
  var Range = require_range();
  var maxSatisfying = (versions, range, options) => {
    let max = null;
    let maxSV = null;
    let rangeObj = null;
    try {
      rangeObj = new Range(range, options);
    } catch (er) {
      return null;
    }
    versions.forEach((v) => {
      if (rangeObj.test(v)) {
        if (!max || maxSV.compare(v) === -1) {
          max = v;
          maxSV = new SemVer(max, options);
        }
      }
    });
    return max;
  };
  module.exports = maxSatisfying;
});

// node_modules/semver/ranges/min-satisfying.js
var require_min_satisfying = __commonJS((exports, module) => {
  var SemVer = require_semver();
  var Range = require_range();
  var minSatisfying = (versions, range, options) => {
    let min = null;
    let minSV = null;
    let rangeObj = null;
    try {
      rangeObj = new Range(range, options);
    } catch (er) {
      return null;
    }
    versions.forEach((v) => {
      if (rangeObj.test(v)) {
        if (!min || minSV.compare(v) === 1) {
          min = v;
          minSV = new SemVer(min, options);
        }
      }
    });
    return min;
  };
  module.exports = minSatisfying;
});

// node_modules/semver/ranges/min-version.js
var require_min_version = __commonJS((exports, module) => {
  var SemVer = require_semver();
  var Range = require_range();
  var gt = require_gt();
  var minVersion = (range, loose) => {
    range = new Range(range, loose);
    let minver = new SemVer("0.0.0");
    if (range.test(minver)) {
      return minver;
    }
    minver = new SemVer("0.0.0-0");
    if (range.test(minver)) {
      return minver;
    }
    minver = null;
    for (let i = 0;i < range.set.length; ++i) {
      const comparators = range.set[i];
      let setMin = null;
      comparators.forEach((comparator) => {
        const compver = new SemVer(comparator.semver.version);
        switch (comparator.operator) {
          case ">":
            if (compver.prerelease.length === 0) {
              compver.patch++;
            } else {
              compver.prerelease.push(0);
            }
            compver.raw = compver.format();
          case "":
          case ">=":
            if (!setMin || gt(compver, setMin)) {
              setMin = compver;
            }
            break;
          case "<":
          case "<=":
            break;
          default:
            throw new Error(`Unexpected operation: ${comparator.operator}`);
        }
      });
      if (setMin && (!minver || gt(minver, setMin))) {
        minver = setMin;
      }
    }
    if (minver && range.test(minver)) {
      return minver;
    }
    return null;
  };
  module.exports = minVersion;
});

// node_modules/semver/ranges/valid.js
var require_valid2 = __commonJS((exports, module) => {
  var Range = require_range();
  var validRange = (range, options) => {
    try {
      return new Range(range, options).range || "*";
    } catch (er) {
      return null;
    }
  };
  module.exports = validRange;
});

// node_modules/semver/ranges/outside.js
var require_outside = __commonJS((exports, module) => {
  var SemVer = require_semver();
  var Comparator = require_comparator();
  var { ANY } = Comparator;
  var Range = require_range();
  var satisfies = require_satisfies();
  var gt = require_gt();
  var lt = require_lt();
  var lte = require_lte();
  var gte = require_gte();
  var outside = (version, range, hilo, options) => {
    version = new SemVer(version, options);
    range = new Range(range, options);
    let gtfn, ltefn, ltfn, comp, ecomp;
    switch (hilo) {
      case ">":
        gtfn = gt;
        ltefn = lte;
        ltfn = lt;
        comp = ">";
        ecomp = ">=";
        break;
      case "<":
        gtfn = lt;
        ltefn = gte;
        ltfn = gt;
        comp = "<";
        ecomp = "<=";
        break;
      default:
        throw new TypeError('Must provide a hilo val of "<" or ">"');
    }
    if (satisfies(version, range, options)) {
      return false;
    }
    for (let i = 0;i < range.set.length; ++i) {
      const comparators = range.set[i];
      let high = null;
      let low = null;
      comparators.forEach((comparator) => {
        if (comparator.semver === ANY) {
          comparator = new Comparator(">=0.0.0");
        }
        high = high || comparator;
        low = low || comparator;
        if (gtfn(comparator.semver, high.semver, options)) {
          high = comparator;
        } else if (ltfn(comparator.semver, low.semver, options)) {
          low = comparator;
        }
      });
      if (high.operator === comp || high.operator === ecomp) {
        return false;
      }
      if ((!low.operator || low.operator === comp) && ltefn(version, low.semver)) {
        return false;
      } else if (low.operator === ecomp && ltfn(version, low.semver)) {
        return false;
      }
    }
    return true;
  };
  module.exports = outside;
});

// node_modules/semver/ranges/gtr.js
var require_gtr = __commonJS((exports, module) => {
  var outside = require_outside();
  var gtr = (version, range, options) => outside(version, range, ">", options);
  module.exports = gtr;
});

// node_modules/semver/ranges/ltr.js
var require_ltr = __commonJS((exports, module) => {
  var outside = require_outside();
  var ltr = (version, range, options) => outside(version, range, "<", options);
  module.exports = ltr;
});

// node_modules/semver/ranges/intersects.js
var require_intersects = __commonJS((exports, module) => {
  var Range = require_range();
  var intersects = (r1, r2, options) => {
    r1 = new Range(r1, options);
    r2 = new Range(r2, options);
    return r1.intersects(r2, options);
  };
  module.exports = intersects;
});

// node_modules/semver/ranges/simplify.js
var require_simplify = __commonJS((exports, module) => {
  var satisfies = require_satisfies();
  var compare = require_compare();
  module.exports = (versions, range, options) => {
    const set = [];
    let first = null;
    let prev = null;
    const v = versions.sort((a, b) => compare(a, b, options));
    for (const version of v) {
      const included = satisfies(version, range, options);
      if (included) {
        prev = version;
        if (!first) {
          first = version;
        }
      } else {
        if (prev) {
          set.push([first, prev]);
        }
        prev = null;
        first = null;
      }
    }
    if (first) {
      set.push([first, null]);
    }
    const ranges = [];
    for (const [min, max] of set) {
      if (min === max) {
        ranges.push(min);
      } else if (!max && min === v[0]) {
        ranges.push("*");
      } else if (!max) {
        ranges.push(`>=${min}`);
      } else if (min === v[0]) {
        ranges.push(`<=${max}`);
      } else {
        ranges.push(`${min} - ${max}`);
      }
    }
    const simplified = ranges.join(" || ");
    const original = typeof range.raw === "string" ? range.raw : String(range);
    return simplified.length < original.length ? simplified : range;
  };
});

// node_modules/semver/ranges/subset.js
var require_subset = __commonJS((exports, module) => {
  var Range = require_range();
  var Comparator = require_comparator();
  var { ANY } = Comparator;
  var satisfies = require_satisfies();
  var compare = require_compare();
  var subset = (sub, dom, options = {}) => {
    if (sub === dom) {
      return true;
    }
    sub = new Range(sub, options);
    dom = new Range(dom, options);
    let sawNonNull = false;
    OUTER:
      for (const simpleSub of sub.set) {
        for (const simpleDom of dom.set) {
          const isSub = simpleSubset(simpleSub, simpleDom, options);
          sawNonNull = sawNonNull || isSub !== null;
          if (isSub) {
            continue OUTER;
          }
        }
        if (sawNonNull) {
          return false;
        }
      }
    return true;
  };
  var minimumVersionWithPreRelease = [new Comparator(">=0.0.0-0")];
  var minimumVersion = [new Comparator(">=0.0.0")];
  var simpleSubset = (sub, dom, options) => {
    if (sub === dom) {
      return true;
    }
    if (sub.length === 1 && sub[0].semver === ANY) {
      if (dom.length === 1 && dom[0].semver === ANY) {
        return true;
      } else if (options.includePrerelease) {
        sub = minimumVersionWithPreRelease;
      } else {
        sub = minimumVersion;
      }
    }
    if (dom.length === 1 && dom[0].semver === ANY) {
      if (options.includePrerelease) {
        return true;
      } else {
        dom = minimumVersion;
      }
    }
    const eqSet = new Set;
    let gt, lt;
    for (const c of sub) {
      if (c.operator === ">" || c.operator === ">=") {
        gt = higherGT(gt, c, options);
      } else if (c.operator === "<" || c.operator === "<=") {
        lt = lowerLT(lt, c, options);
      } else {
        eqSet.add(c.semver);
      }
    }
    if (eqSet.size > 1) {
      return null;
    }
    let gtltComp;
    if (gt && lt) {
      gtltComp = compare(gt.semver, lt.semver, options);
      if (gtltComp > 0) {
        return null;
      } else if (gtltComp === 0 && (gt.operator !== ">=" || lt.operator !== "<=")) {
        return null;
      }
    }
    for (const eq of eqSet) {
      if (gt && !satisfies(eq, String(gt), options)) {
        return null;
      }
      if (lt && !satisfies(eq, String(lt), options)) {
        return null;
      }
      for (const c of dom) {
        if (!satisfies(eq, String(c), options)) {
          return false;
        }
      }
      return true;
    }
    let higher, lower;
    let hasDomLT, hasDomGT;
    let needDomLTPre = lt && !options.includePrerelease && lt.semver.prerelease.length ? lt.semver : false;
    let needDomGTPre = gt && !options.includePrerelease && gt.semver.prerelease.length ? gt.semver : false;
    if (needDomLTPre && needDomLTPre.prerelease.length === 1 && lt.operator === "<" && needDomLTPre.prerelease[0] === 0) {
      needDomLTPre = false;
    }
    for (const c of dom) {
      hasDomGT = hasDomGT || c.operator === ">" || c.operator === ">=";
      hasDomLT = hasDomLT || c.operator === "<" || c.operator === "<=";
      if (gt) {
        if (needDomGTPre) {
          if (c.semver.prerelease && c.semver.prerelease.length && c.semver.major === needDomGTPre.major && c.semver.minor === needDomGTPre.minor && c.semver.patch === needDomGTPre.patch) {
            needDomGTPre = false;
          }
        }
        if (c.operator === ">" || c.operator === ">=") {
          higher = higherGT(gt, c, options);
          if (higher === c && higher !== gt) {
            return false;
          }
        } else if (gt.operator === ">=" && !c.test(gt.semver)) {
          return false;
        }
      }
      if (lt) {
        if (needDomLTPre) {
          if (c.semver.prerelease && c.semver.prerelease.length && c.semver.major === needDomLTPre.major && c.semver.minor === needDomLTPre.minor && c.semver.patch === needDomLTPre.patch) {
            needDomLTPre = false;
          }
        }
        if (c.operator === "<" || c.operator === "<=") {
          lower = lowerLT(lt, c, options);
          if (lower === c && lower !== lt) {
            return false;
          }
        } else if (lt.operator === "<=" && !c.test(lt.semver)) {
          return false;
        }
      }
      if (!c.operator && (lt || gt) && gtltComp !== 0) {
        return false;
      }
    }
    if (gt && hasDomLT && !lt && gtltComp !== 0) {
      return false;
    }
    if (lt && hasDomGT && !gt && gtltComp !== 0) {
      return false;
    }
    if (needDomGTPre || needDomLTPre) {
      return false;
    }
    return true;
  };
  var higherGT = (a, b, options) => {
    if (!a) {
      return b;
    }
    const comp = compare(a.semver, b.semver, options);
    return comp > 0 ? a : comp < 0 ? b : b.operator === ">" && a.operator === ">=" ? b : a;
  };
  var lowerLT = (a, b, options) => {
    if (!a) {
      return b;
    }
    const comp = compare(a.semver, b.semver, options);
    return comp < 0 ? a : comp > 0 ? b : b.operator === "<" && a.operator === "<=" ? b : a;
  };
  module.exports = subset;
});

// node_modules/semver/index.js
var require_semver2 = __commonJS((exports, module) => {
  var internalRe = require_re();
  var constants = require_constants();
  var SemVer = require_semver();
  var identifiers = require_identifiers();
  var parse = require_parse();
  var valid = require_valid();
  var clean = require_clean();
  var inc = require_inc();
  var diff = require_diff();
  var major = require_major();
  var minor = require_minor();
  var patch = require_patch();
  var prerelease = require_prerelease();
  var compare = require_compare();
  var rcompare = require_rcompare();
  var compareLoose = require_compare_loose();
  var compareBuild = require_compare_build();
  var sort = require_sort();
  var rsort = require_rsort();
  var gt = require_gt();
  var lt = require_lt();
  var eq = require_eq();
  var neq = require_neq();
  var gte = require_gte();
  var lte = require_lte();
  var cmp = require_cmp();
  var coerce = require_coerce();
  var truncate = require_truncate();
  var Comparator = require_comparator();
  var Range = require_range();
  var satisfies = require_satisfies();
  var toComparators = require_to_comparators();
  var maxSatisfying = require_max_satisfying();
  var minSatisfying = require_min_satisfying();
  var minVersion = require_min_version();
  var validRange = require_valid2();
  var outside = require_outside();
  var gtr = require_gtr();
  var ltr = require_ltr();
  var intersects = require_intersects();
  var simplifyRange = require_simplify();
  var subset = require_subset();
  module.exports = {
    parse,
    valid,
    clean,
    inc,
    diff,
    major,
    minor,
    patch,
    prerelease,
    compare,
    rcompare,
    compareLoose,
    compareBuild,
    sort,
    rsort,
    gt,
    lt,
    eq,
    neq,
    gte,
    lte,
    cmp,
    coerce,
    truncate,
    Comparator,
    Range,
    satisfies,
    toComparators,
    maxSatisfying,
    minSatisfying,
    minVersion,
    validRange,
    outside,
    gtr,
    ltr,
    intersects,
    simplifyRange,
    subset,
    SemVer,
    re: internalRe.re,
    src: internalRe.src,
    tokens: internalRe.t,
    SEMVER_SPEC_VERSION: constants.SEMVER_SPEC_VERSION,
    RELEASE_TYPES: constants.RELEASE_TYPES,
    compareIdentifiers: identifiers.compareIdentifiers,
    rcompareIdentifiers: identifiers.rcompareIdentifiers
  };
});

// src/cli/diff-gate.ts
import { readFileSync as readFileSync2, writeFileSync as writeFileSync2 } from "fs";
import { parseArgs } from "util";

// src/diff-gate/gate.ts
var import_semver2 = __toESM(require_semver2(), 1);

// src/diff-gate/git.ts
import { execFileSync } from "child_process";
var MAX_BUFFER = 1024 * 1024 * 1024;
function revParse(repo, ref) {
  return execFileSync("git", ["-C", repo, "rev-parse", "--verify", `${ref}^{commit}`], {
    encoding: "utf8"
  }).trim();
}
function listFiles(repo, ref) {
  const out = execFileSync("git", ["-C", repo, "ls-tree", "-r", "--name-only", "-z", ref], {
    encoding: "utf8",
    maxBuffer: MAX_BUFFER
  });
  return out.split("\x00").filter((p) => p && !p.split("/").includes("node_modules"));
}
function readFile(repo, ref, path) {
  try {
    return execFileSync("git", ["-C", repo, "show", `${ref}:${path}`], {
      encoding: "utf8",
      maxBuffer: MAX_BUFFER,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, LC_ALL: "C" }
    });
  } catch (e) {
    if (/^fatal: path '.*' (does not exist in|exists on disk, but not in) /m.test(String(e.stderr ?? "")))
      return null;
    throw e;
  }
}
function baseName(path) {
  return path.slice(path.lastIndexOf("/") + 1);
}

// src/diff-gate/lockfiles.ts
var PUBLIC_HOSTS = new Set(["registry.npmjs.org", "registry.yarnpkg.com"]);
var redactUrl = (u) => u.replace(/^([a-z][a-z0-9+.-]*:\/\/)?[^\s/@]+@/i, "$1[redacted]@");
function privateHost(url) {
  if (typeof url !== "string" || !url)
    return;
  try {
    const host = new URL(url).host.toLowerCase();
    return PUBLIC_HOSTS.has(host) ? undefined : host || redactUrl(url);
  } catch {
    return redactUrl(url);
  }
}
function withHost(r, url) {
  const registryHost = privateHost(url);
  return registryHost ? { ...r, registryHost } : r;
}
var LOCKFILE_NAMES = ["pnpm-lock.yaml", "package-lock.json", "npm-shrinkwrap.json", "yarn.lock", "bun.lock"];
var EXACT = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]*)?$/;
var NOT_REGISTRY = /^(git\+|git:|github:|gitlab:|bitbucket:|file:|link:|workspace:)/;
function isLockfile(path) {
  return LOCKFILE_NAMES.includes(baseName(path));
}
function splitSpec(spec) {
  const at = spec.indexOf("@", 1);
  if (at <= 0)
    return null;
  return { name: spec.slice(0, at), rest: spec.slice(at + 1) };
}
function fromSpec(spec) {
  const parts = splitSpec(spec);
  if (!parts)
    return null;
  let { name, rest } = parts;
  if (rest.startsWith("npm:")) {
    const inner = splitSpec(rest.slice(4));
    if (!inner)
      return null;
    ({ name, rest } = inner);
  }
  return EXACT.test(rest) ? { name, version: rest } : null;
}
function parsePnpm(text) {
  const out = [];
  const parsed = Bun.YAML.parse(text);
  const docs = (Array.isArray(parsed) ? parsed : [parsed]).map((d) => d ?? {});
  for (const [key, entry] of docs.flatMap((d) => Object.entries(d.packages ?? {}))) {
    const res = entry?.resolution ?? {};
    if (res.type || res.directory || res.repo)
      continue;
    const spec = key.replace(/^\//, "").replace(/\(.*$/, "");
    const r = fromSpec(spec);
    if (r)
      out.push(withHost(r, res.tarball));
  }
  return out;
}
function parsePackageLock(text) {
  const doc = JSON.parse(text);
  const out = [];
  if (doc.packages) {
    for (const [key, entry] of Object.entries(doc.packages)) {
      if (!key.includes("node_modules/") || entry.link)
        continue;
      if (entry.resolved && NOT_REGISTRY.test(entry.resolved))
        continue;
      const name = entry.name ?? key.slice(key.lastIndexOf("node_modules/") + "node_modules/".length);
      if (entry.version && EXACT.test(entry.version))
        out.push(withHost({ name, version: entry.version }, entry.resolved));
    }
    return out;
  }
  const walk = (deps) => {
    for (const [name, entry] of Object.entries(deps ?? {})) {
      if (entry.resolved && NOT_REGISTRY.test(entry.resolved))
        continue;
      const version = entry.version ?? "";
      if (version.startsWith("npm:")) {
        const r = fromSpec(version.slice(4));
        if (r)
          out.push(withHost(r, entry.resolved));
      } else if (EXACT.test(version))
        out.push(withHost({ name, version }, entry.resolved));
      if (entry.dependencies)
        walk(entry.dependencies);
    }
  };
  walk(doc.dependencies);
  return out;
}
function splitBindings(s) {
  const at = s.indexOf("::");
  return at < 0 ? [s, new URLSearchParams] : [s.slice(0, at), new URLSearchParams(s.slice(at + 2))];
}
function parseYarn(text) {
  const out = [];
  if (/^__metadata:/m.test(text)) {
    const doc = Bun.YAML.parse(text) ?? {};
    for (const [key, entry] of Object.entries(doc)) {
      if (key === "__metadata" || typeof entry?.resolution !== "string")
        continue;
      const parts = splitSpec(entry.resolution);
      if (!parts || !parts.rest.startsWith("npm:"))
        continue;
      const [version, bindings] = splitBindings(parts.rest.slice(4));
      if (!EXACT.test(version))
        continue;
      out.push(withHost({ name: parts.name, version }, bindings.get("__archiveUrl")));
    }
    return out;
  }
  for (const block of text.split(/\n(?=\S)/)) {
    const header = block.split(`
`, 1)[0];
    if (header.startsWith("#") || !header.endsWith(":"))
      continue;
    const first = header.slice(0, -1).split(",")[0].trim().replace(/^"|"$/g, "");
    const version = /\n\s+version "?([^"\n]+)"?/.exec(block)?.[1];
    const resolved = /\n\s+resolved "?([^"\n]+)"?/.exec(block)?.[1];
    if (!version || resolved && NOT_REGISTRY.test(resolved))
      continue;
    const parts = splitSpec(first);
    if (!parts || NOT_REGISTRY.test(parts.rest))
      continue;
    const name = parts.rest.startsWith("npm:") ? splitSpec(parts.rest.slice(4))?.name ?? parts.name : parts.name;
    if (EXACT.test(version))
      out.push(withHost({ name, version }, resolved));
  }
  return out;
}
function parseJsonc(text) {
  const noComments = text.replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, str) => str ?? "");
  return JSON.parse(noComments.replace(/,(\s*[}\]])/g, "$1"));
}
function parseBun(text) {
  const doc = parseJsonc(text);
  const out = [];
  for (const entry of Object.values(doc.packages ?? {})) {
    if (!Array.isArray(entry) || typeof entry[0] !== "string")
      continue;
    const r = fromSpec(entry[0]);
    if (r)
      out.push(withHost(r, entry[1]));
  }
  return out;
}
function parseLockfile(path, raw) {
  const text = raw.replace(/\r\n?/g, `
`);
  switch (baseName(path)) {
    case "pnpm-lock.yaml":
      return parsePnpm(text);
    case "package-lock.json":
    case "npm-shrinkwrap.json":
      return parsePackageLock(text);
    case "yarn.lock":
      return parseYarn(text);
    case "bun.lock":
      return parseBun(text);
    default:
      return [];
  }
}
function countEntries(path, raw) {
  const text = raw.replace(/\r\n?/g, `
`);
  if (!text.trim())
    return 0;
  switch (baseName(path)) {
    case "pnpm-lock.yaml": {
      const parsed = Bun.YAML.parse(text);
      let n = 0;
      for (const d of (Array.isArray(parsed) ? parsed : [parsed]).map((x) => x ?? {})) {
        n += Object.keys(d.packages ?? {}).length;
        const importers = [...Object.values(d.importers ?? {}), d];
        for (const imp of importers)
          for (const s of ["dependencies", "devDependencies", "optionalDependencies"])
            n += Object.keys(imp?.[s] ?? {}).length;
      }
      return n;
    }
    case "package-lock.json":
    case "npm-shrinkwrap.json": {
      const doc = JSON.parse(text);
      if (doc.packages)
        return Object.keys(doc.packages).filter((k) => k !== "").length;
      const walk = (deps) => Object.values(deps ?? {}).reduce((n, e) => n + 1 + walk(e?.dependencies), 0);
      return walk(doc.dependencies);
    }
    case "yarn.lock": {
      if (/^__metadata:/m.test(text)) {
        const doc = Bun.YAML.parse(text) ?? {};
        return Object.entries(doc).filter(([k, e]) => k !== "__metadata" && !(typeof e?.resolution === "string" && e.resolution.includes("@workspace:"))).length;
      }
      return text.split(/\n(?=\S)/).filter((b) => {
        const header = b.split(`
`, 1)[0];
        return !header.startsWith("#") && header.endsWith(":");
      }).length;
    }
    case "bun.lock":
      return Object.keys(parseJsonc(text).packages ?? {}).length;
    default:
      return 0;
  }
}

// src/diff-gate/manifests.ts
import { posix } from "path";

// node_modules/balanced-match/dist/esm/index.js
var range = (a, b, str) => {
  let begs, beg, left, right = undefined, result;
  let ai = str.indexOf(a);
  let bi = str.indexOf(b, ai + 1);
  let i = ai;
  if (ai >= 0 && bi > 0) {
    if (a === b) {
      return [ai, bi];
    }
    begs = [];
    left = str.length;
    while (i >= 0 && !result) {
      if (i === ai) {
        begs.push(i);
        ai = str.indexOf(a, i + 1);
      } else if (begs.length === 1) {
        const r = begs.pop();
        if (r !== undefined)
          result = [r, bi];
      } else {
        beg = begs.pop();
        if (beg !== undefined && beg < left) {
          left = beg;
          right = bi;
        }
        bi = str.indexOf(b, i + 1);
      }
      i = ai < bi && ai >= 0 ? ai : bi;
    }
    if (begs.length && right !== undefined) {
      result = [left, right];
    }
  }
  return result;
};

// node_modules/brace-expansion/dist/esm/index.js
var escSlash = "\x00SLASH" + Math.random().toFixed(16) + "\x00";
var escOpen = "\x00OPEN" + Math.random().toFixed(16) + "\x00";
var escClose = "\x00CLOSE" + Math.random().toFixed(16) + "\x00";
var escComma = "\x00COMMA" + Math.random().toFixed(16) + "\x00";
var escPeriod = "\x00PERIOD" + Math.random().toFixed(16) + "\x00";
var escSlashPattern = new RegExp(escSlash, "g");
var escOpenPattern = new RegExp(escOpen, "g");
var escClosePattern = new RegExp(escClose, "g");
var escCommaPattern = new RegExp(escComma, "g");
var escPeriodPattern = new RegExp(escPeriod, "g");
var slashPattern = /\\\\/g;
var openPattern = /\\{/g;
var closePattern = /\\}/g;
var commaPattern = /\\,/g;
var periodPattern = /\\\./g;
var EXPANSION_MAX = 1e5;
var EXPANSION_MAX_LENGTH = 4000000;
var EXPANSION_MAX_DEPTH = 1000;
var EXPANSION_MAX_REWRITES = 1000;
var EXPANSION_MAX_STEPS = 20000000;
var CALL_STEPS = 16;
function numeric(str) {
  return !isNaN(str) ? parseInt(str, 10) : str.charCodeAt(0);
}
function escapeBraces(str) {
  if (str.indexOf("\\") === -1) {
    return str;
  }
  return str.replace(slashPattern, escSlash).replace(openPattern, escOpen).replace(closePattern, escClose).replace(commaPattern, escComma).replace(periodPattern, escPeriod);
}
function unescapeBraces(str) {
  if (str.indexOf("\x00") === -1) {
    return str;
  }
  return str.replace(escSlashPattern, "\\").replace(escOpenPattern, "{").replace(escClosePattern, "}").replace(escCommaPattern, ",").replace(escPeriodPattern, ".");
}
function pushAll(target, items) {
  for (let i = 0;i < items.length; i++) {
    target.push(items[i]);
  }
}
function balancedWithBudget(str, masked, budget) {
  if (budget.remaining < 0) {
    return;
  }
  const r = range("{", "}", masked);
  const unmatched = r !== undefined && masked.indexOf("{") < r[0];
  budget.remaining -= r && !unmatched ? r[1] + 1 : str.length;
  if (!r || budget.remaining < 0) {
    return;
  }
  return {
    end: r[1],
    pre: str.slice(0, r[0]),
    body: str.slice(r[0] + 1, r[1]),
    post: str.slice(r[1] + 1),
    unmatched
  };
}
function maskUnmatchedOpens(masked, budget) {
  budget.remaining -= masked.length;
  const open = [];
  for (let i = 0;i < masked.length; i++) {
    const c = masked.charCodeAt(i);
    if (c === 123) {
      open.push(i);
    } else if (c === 125 && open.length) {
      open.pop();
    }
  }
  let out = "";
  let last = 0;
  for (let i = 0;i < open.length; i++) {
    const at = open[i];
    out += masked.slice(last, at) + "\x00";
    last = at + 1;
  }
  return out + masked.slice(last);
}
function commaSetFollows(str, budget) {
  budget.remaining -= str.length;
  if (budget.remaining < 0) {
    return false;
  }
  let close = false;
  for (let i = str.length - 1;i >= 0; i--) {
    const c = str.charCodeAt(i);
    if (c === 125) {
      close = true;
    } else if (c === 10 || c === 13 || c === 8232 || c === 8233) {
      close = false;
    } else if (c === 44 && close && str.charCodeAt(i + 1) !== 44) {
      return true;
    }
  }
  return false;
}
function parseCommaParts(str, budget) {
  const parts = [];
  let carry = "";
  for (;; ) {
    const m = balancedWithBudget(str, str, budget);
    if (budget.remaining < 0) {
      return;
    }
    if (!m) {
      const tail = str.split(",");
      tail[0] = carry + tail[0];
      pushAll(parts, tail);
      return parts;
    }
    const { pre, body, post } = m;
    const p = pre.split(",");
    p[0] = carry + p[0];
    p[p.length - 1] += "{" + body + "}";
    if (!post.length) {
      pushAll(parts, p);
      return parts;
    }
    carry = p.pop();
    pushAll(parts, p);
    str = post;
  }
}
function bound(value, fallback) {
  return value === undefined || isNaN(value) ? fallback : value;
}
function expand(str, options = {}) {
  if (!str) {
    return [];
  }
  const max = bound(options.max, EXPANSION_MAX);
  const maxLength = bound(options.maxLength, EXPANSION_MAX_LENGTH);
  const maxDepth = bound(options.maxDepth, EXPANSION_MAX_DEPTH);
  const maxRewrites = bound(options.maxRewrites, EXPANSION_MAX_REWRITES);
  const maxSteps = bound(options.maxSteps, EXPANSION_MAX_STEPS);
  if (str.slice(0, 2) === "{}") {
    str = "\\{\\}" + str.slice(2);
  }
  return expand_(escapeBraces(str), max, maxLength, maxDepth, 0, maxRewrites, { remaining: maxSteps }, true).map(unescapeBraces);
}
function embrace(str) {
  return "{" + str + "}";
}
function isPadded(el) {
  return /^-?0\d/.test(el);
}
function lte(i, y) {
  return i <= y;
}
function gte(i, y) {
  return i >= y;
}
function combine(acc, pre, values, max, maxLength, dropEmpties, budget) {
  const out = [];
  let length = 0;
  let nonEmpty;
  outer:
    for (let a = 0;a < acc.length; a++) {
      const prefix = acc[a] + pre;
      let vs = values;
      if (dropEmpties && !prefix) {
        if (!nonEmpty)
          nonEmpty = values.filter((v) => v);
        vs = nonEmpty;
      }
      for (let v = 0;v < vs.length; v++) {
        if (out.length >= max)
          break outer;
        const expansion = prefix + vs[v];
        if (length + expansion.length > maxLength)
          break outer;
        out.push(expansion);
        length += expansion.length;
      }
    }
  budget.remaining -= out.length;
  return out;
}
function expandSequence(body, isAlphaSequence, max, maxLength, budget) {
  const n = body.split(/\.\./);
  const N = [];
  if (n[0] === undefined || n[1] === undefined) {
    return N;
  }
  const x = numeric(n[0]);
  const y = numeric(n[1]);
  const width = Math.max(n[0].length, n[1].length);
  let incr = n.length === 3 && n[2] !== undefined ? Math.max(Math.abs(numeric(n[2])), 1) : 1;
  let test = lte;
  const reverse = y < x;
  if (reverse) {
    incr *= -1;
    test = gte;
  }
  const pad = isPadded(n[0]) || isPadded(n[1]);
  const cost = pad ? width : 1;
  let length = 0;
  for (let i = x;test(i, y) && N.length < max; i += incr) {
    budget.remaining -= cost;
    if (budget.remaining < 0) {
      return;
    }
    let c;
    if (isAlphaSequence) {
      c = String.fromCharCode(i);
      if (c === "\\") {
        c = "";
      }
    } else {
      c = String(i);
      if (pad) {
        const need = width - c.length;
        if (need > 0) {
          const z = new Array(need + 1).join("0");
          if (i < 0) {
            c = "-" + z + c.slice(1);
          } else {
            c = z + c;
          }
        }
      }
    }
    if (length + c.length > maxLength)
      break;
    N.push(c);
    length += c.length;
  }
  return N;
}
function expand_(str, max, maxLength, maxDepth, depth, maxRewrites, budget, isTop) {
  budget.remaining -= CALL_STEPS;
  if (depth > maxDepth) {
    return [str];
  }
  let acc = [""];
  let rewrites = 0;
  let dropEmpties = false;
  let firstGroup = true;
  let masked = str;
  for (;; ) {
    const m = balancedWithBudget(str, masked, budget);
    if (!m) {
      return combine(acc, str, [""], max, maxLength, dropEmpties, budget);
    }
    if (m.unmatched) {
      masked = maskUnmatchedOpens(masked, budget);
    }
    const pre = m.pre;
    const literal = () => combine(acc, pre + "{" + m.body + "}" + m.post, [""], max, maxLength, dropEmpties, budget);
    if (/\$$/.test(pre)) {
      acc = combine(acc, pre + "{" + m.body + "}", [""], max, maxLength, dropEmpties && !m.post.length, budget);
      firstGroup = false;
      if (!m.post.length)
        break;
      str = m.post;
      masked = masked.slice(m.end + 1);
      continue;
    }
    const isNumericSequence = /^-?\d+\.\.-?\d+(?:\.\.-?\d+)?$/.test(m.body);
    const isAlphaSequence = /^[a-zA-Z]\.\.[a-zA-Z](?:\.\.-?\d+)?$/.test(m.body);
    const isSequence = isNumericSequence || isAlphaSequence;
    const isOptions = m.body.indexOf(",") >= 0;
    if (!isSequence && !isOptions) {
      if (rewrites < maxRewrites && commaSetFollows(m.post, budget)) {
        rewrites++;
        str = m.pre + "{" + m.body + escClose + m.post;
        masked = masked.slice(0, m.end) + escClose + masked.slice(m.end + 1);
        isTop = true;
        continue;
      }
      return literal();
    }
    if (firstGroup) {
      dropEmpties = isTop && !isSequence;
      firstGroup = false;
    }
    let values;
    if (isSequence) {
      values = expandSequence(m.body, isAlphaSequence, max, maxLength, budget);
      if (!values) {
        return literal();
      }
    } else {
      let n = parseCommaParts(m.body, budget);
      if (!n) {
        return literal();
      }
      if (n.length === 1 && n[0] !== undefined) {
        n = expand_(n[0], max, maxLength, maxDepth, depth + 1, maxRewrites, budget, false).map(embrace);
        if (budget.remaining < 0) {
          return literal();
        }
        if (n.length === 1) {
          const next2 = combine(acc, pre + n[0], [""], max, maxLength, dropEmpties && !m.post.length, budget);
          if (budget.remaining < 0) {
            return literal();
          }
          acc = next2;
          if (!m.post.length)
            break;
          str = m.post;
          masked = masked.slice(m.end + 1);
          continue;
        }
      }
      let dropsEmpties = dropEmpties && !m.post.length && !pre;
      for (let d = 0;dropsEmpties && d < acc.length; d++) {
        if (acc[d]) {
          dropsEmpties = false;
        }
      }
      values = [];
      let valuesLength = 0;
      outer:
        for (let j = 0;j < n.length; j++) {
          const expanded = expand_(n[j], max, maxLength, maxDepth, depth + 1, maxRewrites, budget, false);
          if (budget.remaining < 0) {
            return literal();
          }
          for (let k = 0;k < expanded.length; k++) {
            const v = expanded[k];
            if (dropsEmpties && !v)
              continue;
            if (values.length >= max || valuesLength + v.length > maxLength) {
              break outer;
            }
            values.push(v);
            valuesLength += v.length;
          }
        }
    }
    const next = combine(acc, pre, values, max, maxLength, dropEmpties && !m.post.length, budget);
    if (budget.remaining < 0) {
      return literal();
    }
    acc = next;
    if (!m.post.length)
      break;
    str = m.post;
    masked = masked.slice(m.end + 1);
  }
  return acc;
}

// src/diff-gate/manifests.ts
var DEP_SECTIONS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];
function isBarePath(s) {
  return s.includes("/") || s.includes("\\") || s === "." || s === ".." || s === "~";
}
function specKind(spec) {
  const s = spec.trim();
  if (s.startsWith("workspace:"))
    return "workspace";
  if (s.startsWith("catalog:"))
    return "registry";
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) || /^git@/.test(s) || isBarePath(s))
    return "other";
  return "registry";
}
function registryTarget(name, spec) {
  const s = spec.trim();
  if (/^npm:/i.test(s)) {
    const t = s.slice(4);
    const at = t.indexOf("@", 1);
    return at > 0 ? t.slice(0, at) : t;
  }
  return specKind(s) === "registry" ? name : undefined;
}
var isAlias = (spec) => /^npm:/i.test(spec.trim());
function directDeps(text) {
  const names = new Map;
  const workspaceNames = new Set;
  const specs = new Map;
  if (!text)
    return { names, workspaceNames, specs };
  let p;
  try {
    p = JSON.parse(text);
  } catch {
    return { names, workspaceNames, specs };
  }
  for (const section of DEP_SECTIONS)
    for (const [name, spec] of Object.entries(p[section] ?? {})) {
      const s = String(spec);
      specs.set(name, [...specs.get(name) ?? [], { section, spec: s }]);
      if (/^(workspace|link|file|portal):/.test(s))
        workspaceNames.add(name);
      else if (!names.has(name))
        names.set(name, { section, spec: s });
    }
  return { names, workspaceNames, specs };
}
function namedInBody(body, name) {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\w@/.-])${esc}(?![\\w/-])(?!\\.\\w)`, "i").test(body);
}
function localSourceKey(manifest, spec) {
  const s = spec.trim();
  const m = /^(file|link|portal):(.*)$/i.exec(s);
  if (!m && !/^\.{1,2}(\/|$)/.test(s))
    return;
  const kind = m ? m[1].toLowerCase() : "file";
  const raw = (m ? m[2] : s).trim().replace(/\\/g, "/");
  if (raw.startsWith("/") || raw.startsWith("~") || /^[a-z]:/i.test(raw))
    return;
  const dir = manifest.includes("/") ? manifest.slice(0, manifest.lastIndexOf("/")) : "";
  const resolved = posix.normalize(posix.join(dir, raw)).replace(/(?<=.)\/+$/, "");
  if (resolved === ".." || resolved.startsWith("../"))
    return;
  return `${kind}:${resolved}`;
}
function sameSource(manifest, a, b) {
  if (a.trim() === b.trim())
    return true;
  const ka = localSourceKey(manifest, a);
  return ka !== undefined && ka === localSourceKey(manifest, b);
}
function lockedDeclarations(text) {
  const out = new Set;
  let p;
  try {
    p = text ? JSON.parse(text) : null;
  } catch {
    return out;
  }
  if (!p || typeof p !== "object")
    return out;
  for (const section of ["dependencies", "devDependencies"])
    for (const name of Object.keys(p[section] ?? {})) {
      if (/^(workspace|link|file|portal):/.test(String(p[section][name])))
        continue;
      out.add(name);
    }
  for (const name of Object.keys(p.peerDependencies ?? {}))
    if (p.peerDependenciesMeta?.[name]?.optional !== true)
      out.add(name);
  return out;
}
function workspacePatterns(text) {
  try {
    const w = text ? JSON.parse(text)?.workspaces : undefined;
    const list = Array.isArray(w) ? w : Array.isArray(w?.packages) ? w.packages : [];
    return list.filter((x) => typeof x === "string");
  } catch {
    return [];
  }
}

class WorkspacePatternTooLarge extends Error {
}
var MAX_PATTERN_LENGTH = 256;
var MAX_EXPANSIONS = 1000;
var RANGE_GROUP = /\{(?:-?\d+|[a-zA-Z])\.\.(?:-?\d+|[a-zA-Z])(?:\.\.-?\d+)?\}/g;
var NO_MATCH = "\x00";
function expandBraces(pat, flavor = "npm") {
  if (pat.length > MAX_PATTERN_LENGTH)
    throw new WorkspacePatternTooLarge(pat.slice(0, 40));
  const src = flavor === "pnpm" ? unwrapSingles(pat.replace(/\\\{/g, ESC_OPEN).replace(/\\\}/g, ESC_CLOSE).replace(RANGE_GROUP, NO_MATCH)) : pat;
  const out = expand(src, { max: MAX_EXPANSIONS + 1 });
  if (out.length > MAX_EXPANSIONS)
    throw new WorkspacePatternTooLarge(pat);
  const kept = flavor === "pnpm" ? out.map((p) => unwrapSingles(p).replaceAll(ESC_OPEN, "{").replaceAll(ESC_CLOSE, "}")).filter((p) => !p.includes(NO_MATCH)) : out;
  return out.length ? kept : [pat];
}
var ESC_OPEN = "\x01";
var ESC_CLOSE = "\x02";
function unwrapSingles(s) {
  for (let prev = "";prev !== s; ) {
    prev = s;
    s = s.replace(/\{([^{},\\]*)\}/g, "$1");
  }
  return s;
}
function matchesWorkspaces(dir, patterns, flavor = "npm") {
  let hit = false;
  for (const raw of patterns) {
    const neg = raw.startsWith("!");
    for (const expanded of expandBraces(neg ? raw.slice(1) : raw, flavor))
      if (matchesOne(dir, expanded))
        hit = !neg;
  }
  return hit;
}
var escapeRe = (c) => c.replace(/[.+?^${}()|[\]\\\/-]/g, "\\$&");
function segmentRegex(seg) {
  let out = "";
  for (let i = 0;i < seg.length; i++) {
    const c = seg[i];
    if (c === "*")
      out += "[^/]*";
    else if (c === "?")
      out += "[^/]";
    else if (c === "[") {
      const close = seg.indexOf("]", i + 2);
      if (close < 0) {
        out += escapeRe(c);
        continue;
      }
      let body = seg.slice(i + 1, close);
      const neg = body[0] === "!" || body[0] === "^";
      if (neg)
        body = body.slice(1);
      out += `[${neg ? "^" : ""}${body.replace(/[\\\]^[]/g, "\\$&")}${neg ? "/" : ""}]`;
      i = close;
    } else
      out += escapeRe(c);
  }
  return out;
}
function matchesOne(dir, glob) {
  const pat = glob.replace(/^\.\//, "").replace(/\/+$/, "").replace(/\/package\.json$/, "");
  const re = new RegExp(`^${pat.split("/").map((seg) => seg === "**" ? "(?:.+)?" : segmentRegex(seg)).join("/").replace(/\/\(\?:\.\+\)\?\//g, "/(?:.+/)?").replace(/\/\(\?:\.\+\)\?$/, "(?:/.+)?")}$`);
  return re.test(dir);
}
function pnpmWorkspacePatterns(text) {
  try {
    const list = text ? Bun.YAML.parse(text)?.packages : undefined;
    return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
function pnpmCatalogs(text) {
  const out = {};
  try {
    const doc = text ? Bun.YAML.parse(text) : null;
    const add = (catalog, entries) => {
      if (!entries || typeof entries !== "object")
        return;
      out[catalog] = { ...out[catalog], ...Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, String(v)])) };
    };
    add("default", doc?.catalog);
    for (const [name, entries] of Object.entries(doc?.catalogs ?? {}))
      add(name, entries);
  } catch {}
  return out;
}
function resolveCatalogSpec(catalogs, name, spec) {
  const m = /^catalog:(.*)$/.exec(spec.trim());
  if (!m)
    return spec;
  const catalog = m[1].trim() || "default";
  const entry = catalogs[catalog] && Object.hasOwn(catalogs[catalog], name) ? catalogs[catalog][name] : undefined;
  return entry ?? spec;
}

// src/diff-gate/policy.ts
var import_semver = __toESM(require_semver2(), 1);
var POLICY_FILES = ["pnpm-workspace.yaml", ".npmrc", "bunfig.toml", ".yarnrc.yml", "package.json"];
var norm = (v) => typeof v === "string" ? v.trim().toLowerCase() : v;
var isTrue = (v) => [true, 1, "true", "1", "yes", "on"].includes(norm(v));
var isFalse = (v) => [false, 0, "false", "0", "no", "off"].includes(norm(v));
function asList(v) {
  if (Array.isArray(v))
    return v.map(String);
  if (typeof v === "string")
    return v.split(/[\s,]+/).filter(Boolean);
  return [];
}
function parseDuration(v, unitMinutes) {
  if (v === undefined || v === null || v === "")
    return;
  if (typeof v === "number")
    return v * unitMinutes;
  const m = /^\s*(\d+(?:\.\d+)?)\s*(m|h|d|w|s)?\s*$/i.exec(String(v));
  if (!m)
    return;
  const n = Number(m[1]);
  const unit = m[2]?.toLowerCase();
  const factor = { s: 1 / 60, m: 1, h: 60, d: 1440, w: 10080 }[unit ?? ""] ?? unitMinutes;
  return n * factor;
}
function flattenOverrides(obj, prefix = "", out = {}) {
  if (!obj || typeof obj !== "object")
    return out;
  for (const [k, v] of Object.entries(obj)) {
    const key = k === "." ? prefix : prefix ? `${prefix}>${k}` : k;
    if (v && typeof v === "object")
      flattenOverrides(v, key, out);
    else if (key)
      out[key] = String(v);
  }
  return out;
}
function allowMapFromMeta(meta) {
  const out = {};
  for (const [name, m] of Object.entries(meta ?? {}))
    if (m && "built" in m)
      out[name] = isTrue(m.built);
  return out;
}
function pnpmSettings(cfg, file, keyPrefix = "") {
  const s = (key, kind) => ({ file, key: keyPrefix + key, kind });
  return [
    s("minimumReleaseAge", { type: "minAge", minutes: parseDuration(cfg.minimumReleaseAge, 1) }),
    s("minimumReleaseAgeExclude", { type: "list", items: asList(cfg.minimumReleaseAgeExclude), ageException: true }),
    s("minimumReleaseAgeStrict", { type: "loose", value: cfg.minimumReleaseAgeStrict, isLoose: isFalse }),
    s("trustPolicy", { type: "change", value: cfg.trustPolicy }),
    s("trustPolicyExclude", { type: "list", items: asList(cfg.trustPolicyExclude) }),
    s("trustPolicyIgnoreAfter", { type: "change", value: cfg.trustPolicyIgnoreAfter }),
    s("onlyBuiltDependencies", { type: "list", items: asList(cfg.onlyBuiltDependencies), defined: cfg.onlyBuiltDependencies !== undefined, removalLoosens: true }),
    s("allowBuilds", { type: "allowMap", map: Object.fromEntries(Object.entries(cfg.allowBuilds ?? {}).map(([k, v]) => [k, isTrue(v)])) }),
    s("neverBuiltDependencies", { type: "removedList", items: asList(cfg.neverBuiltDependencies) }),
    s("dangerouslyAllowAllBuilds", { type: "loose", value: cfg.dangerouslyAllowAllBuilds, isLoose: isTrue, dflt: false }),
    s("strictDepBuilds", { type: "loose", value: cfg.strictDepBuilds, isLoose: isFalse }),
    s("trustLockfile", { type: "loose", value: cfg.trustLockfile, isLoose: isTrue, dflt: false }),
    s("blockExoticSubdeps", { type: "loose", value: cfg.blockExoticSubdeps, isLoose: isFalse }),
    s("ignoreScripts", { type: "loose", value: cfg.ignoreScripts, isLoose: isFalse, dflt: false }),
    s("registry", { type: "change", value: cfg.registry }),
    s("registries", { type: "change", value: cfg.registries }),
    s("overrides", { type: "overrides", map: flattenOverrides(cfg.overrides) })
  ];
}
function npmrcValue(raw) {
  const v = raw.trim();
  if (/^(["']).*\1$/.test(v))
    return v.slice(1, -1);
  let out = "";
  for (let i = 0;i < v.length; i++) {
    if (v[i] === "\\" && (v[i + 1] === ";" || v[i + 1] === "#"))
      out += v[++i];
    else if (v[i] === ";" || v[i] === "#")
      break;
    else
      out += v[i];
  }
  return out.trim();
}
function parseNpmrc(text) {
  const out = {};
  for (const raw of text.split(`
`)) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith(";"))
      continue;
    const eq = line.indexOf("=");
    let key = npmrcValue(eq < 0 ? line : line.slice(0, eq));
    const value = eq < 0 ? "true" : npmrcValue(line.slice(eq + 1));
    if (!key)
      continue;
    if (key.endsWith("[]")) {
      key = key.slice(0, -2);
      out[key] = [...out[key] ?? [], value];
    } else
      out[key] = value;
  }
  return out;
}
function extractSettings(path, text) {
  const name = baseName(path);
  const s = (key, kind) => ({ file: path, key, kind });
  try {
    switch (name) {
      case "pnpm-workspace.yaml":
        return pnpmSettings(Bun.YAML.parse(text) ?? {}, path);
      case ".npmrc": {
        const c = parseNpmrc(text);
        const registries = Object.fromEntries(Object.entries(c).filter(([k]) => k === "registry" || k.endsWith(":registry")));
        return [
          s("minimum-release-age", { type: "minAge", minutes: parseDuration(c["minimum-release-age"], 1) }),
          s("min-release-age", { type: "minAge", minutes: parseDuration(c["min-release-age"], 1440) }),
          s("minimum-release-age-exclude", { type: "list", items: asList(c["minimum-release-age-exclude"]), ageException: true }),
          s("before", { type: "change", value: c.before }),
          s("ignore-scripts", { type: "loose", value: c["ignore-scripts"], isLoose: isFalse, dflt: false }),
          s("strict-ssl", { type: "loose", value: c["strict-ssl"], isLoose: isFalse, dflt: true }),
          s("only-built-dependencies", { type: "list", items: asList(c["only-built-dependencies"]), defined: c["only-built-dependencies"] !== undefined, removalLoosens: true }),
          s("never-built-dependencies", { type: "removedList", items: asList(c["never-built-dependencies"]) }),
          s("minimum-release-age-strict", { type: "loose", value: c["minimum-release-age-strict"], isLoose: isFalse }),
          s("trust-lockfile", { type: "loose", value: c["trust-lockfile"], isLoose: isTrue, dflt: false }),
          s("block-exotic-subdeps", { type: "loose", value: c["block-exotic-subdeps"], isLoose: isFalse }),
          s("trust-policy-exclude", { type: "list", items: asList(c["trust-policy-exclude"]) }),
          s("trust-policy-ignore-after", { type: "change", value: c["trust-policy-ignore-after"] }),
          s("dangerously-allow-all-builds", { type: "loose", value: c["dangerously-allow-all-builds"], isLoose: isTrue, dflt: false }),
          s("strict-dep-builds", { type: "loose", value: c["strict-dep-builds"], isLoose: isFalse }),
          s("trust-policy", { type: "change", value: c["trust-policy"] }),
          s("registries", { type: "change", value: Object.keys(registries).length ? registries : undefined })
        ];
      }
      case "bunfig.toml": {
        const i = Bun.TOML.parse(text).install ?? {};
        return [
          s("install.minimumReleaseAge", { type: "minAge", minutes: parseDuration(i.minimumReleaseAge, 1 / 60) }),
          s("install.minimumReleaseAgeExcludes", { type: "list", items: asList(i.minimumReleaseAgeExcludes), ageException: true }),
          s("install.ignoreScripts", { type: "loose", value: i.ignoreScripts, isLoose: isFalse, dflt: false }),
          s("install.registry", { type: "change", value: i.registry }),
          s("install.scopes", { type: "change", value: i.scopes })
        ];
      }
      case ".yarnrc.yml": {
        const c = Bun.YAML.parse(text) ?? {};
        return [
          s("npmMinimalAgeGate", { type: "minAge", minutes: parseDuration(c.npmMinimalAgeGate, 1) }),
          s("npmPreapprovedPackages", { type: "list", items: asList(c.npmPreapprovedPackages), ageException: true }),
          s("enableScripts", { type: "loose", value: c.enableScripts, isLoose: isTrue, dflt: true }),
          s("enableHardenedMode", { type: "loose", value: c.enableHardenedMode, isLoose: isFalse }),
          s("enableStrictSsl", { type: "loose", value: c.enableStrictSsl, isLoose: isFalse, dflt: true }),
          s("checksumBehavior", { type: "loose", value: c.checksumBehavior, isLoose: (v) => v !== undefined && v !== "throw", dflt: "throw" }),
          s("unsafeHttpWhitelist", { type: "list", items: asList(c.unsafeHttpWhitelist) }),
          s("npmRegistryServer", { type: "change", value: c.npmRegistryServer }),
          s("npmScopes", { type: "change", value: c.npmScopes })
        ];
      }
      case "package.json": {
        const p = JSON.parse(text);
        return [
          s("trustedDependencies", { type: "list", items: asList(p.trustedDependencies), defined: p.trustedDependencies !== undefined, removalLoosens: true }),
          s("dependenciesMeta.built", { type: "allowMap", map: allowMapFromMeta(p.dependenciesMeta), removalAllows: true }),
          s("overrides", { type: "overrides", map: flattenOverrides(p.overrides) }),
          s("resolutions", { type: "overrides", map: flattenOverrides(p.resolutions) }),
          ...pnpmSettings(p.pnpm ?? {}, path, "pnpm.")
        ];
      }
    }
  } catch {
    return [s("(parse)", { type: "change", value: "unparseable" })];
  }
  return [];
}
function overrideTarget(key, value) {
  if (value.startsWith("npm:"))
    return splitSpec(value.slice(4))?.name ?? value.slice(4);
  const last = key.split(/(?<=[^@\s])>(?=[@a-z0-9])/i).pop().trim();
  const parts = last.split("/");
  const tail = parts.length > 1 && parts[parts.length - 2].startsWith("@") ? parts.slice(-2).join("/") : parts[parts.length - 1];
  const name = tail || last;
  return splitSpec(name)?.name ?? name;
}
var SECRET_KEY = /auth|token|passw|secret|credential|api_?key/i;
var URL_CREDENTIALS = /([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi;
var redactText = (t) => t.replace(URL_CREDENTIALS, "$1[redacted]@");
function redact(v) {
  if (typeof v === "string")
    return redactText(v);
  if (Array.isArray(v))
    return v.map(redact);
  if (v && typeof v === "object")
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, SECRET_KEY.test(k) ? "[redacted]" : redact(x)]));
  return v;
}
var show = (v) => v === undefined ? "(unset)" : JSON.stringify(redact(v));
function blank(k) {
  switch (k.type) {
    case "minAge":
      return { ...k, minutes: undefined };
    case "list":
      return { ...k, items: [], defined: false };
    case "removedList":
      return { ...k, items: [] };
    case "allowMap":
      return { ...k, map: {} };
    case "loose":
    case "change":
      return { ...k, value: undefined };
    case "overrides":
      return { ...k, map: {} };
  }
}
function diffSettings(base, head, isDeclared = () => true) {
  const id = (x) => `${x.file}::${x.key}`;
  const baseById = new Map(base.map((x) => [id(x), x]));
  const headIds = new Set(head.map(id));
  const removed = base.filter((b) => !headIds.has(id(b))).map((b) => ({ ...b, kind: blank(b.kind) }));
  const findings = [];
  const overrides = [];
  for (const h of [...head, ...removed]) {
    const b = baseById.get(id(h))?.kind;
    const f = (detail) => findings.push({ file: h.file, setting: h.key, detail: redactText(detail) });
    const k = h.kind;
    switch (k.type) {
      case "minAge": {
        const before = b?.type === "minAge" ? b.minutes : undefined;
        if (before !== undefined && (k.minutes === undefined || k.minutes < before))
          f(`release-age gate loosened: ${before} min -> ${k.minutes === undefined ? "removed" : `${k.minutes} min`}`);
        break;
      }
      case "list": {
        const before = new Set(b?.type === "list" ? b.items : []);
        for (const item of k.items)
          if (!before.has(item))
            f(`exception added: ${item}`);
        if (k.removalLoosens && b?.type === "list" && b.defined && !k.defined)
          f("allowlist removed: the tool default allows more");
        break;
      }
      case "removedList": {
        const now = new Set(k.items);
        for (const item of b?.type === "removedList" ? b.items : [])
          if (!now.has(item))
            f(`block removed: ${item}`);
        break;
      }
      case "allowMap": {
        const before = b?.type === "allowMap" ? b.map : {};
        for (const [name, allowed] of Object.entries(k.map))
          if (allowed && !(Object.hasOwn(before, name) && before[name]))
            f(`install scripts allowed: ${name}`);
        if (k.removalAllows) {
          for (const [name, allowed] of Object.entries(before))
            if (!allowed && !Object.hasOwn(k.map, name) && isDeclared(h.file, name))
              f(`install scripts allowed: ${name} (built: false removed)`);
        }
        break;
      }
      case "loose": {
        const before = b?.type === "loose" ? b.value : undefined;
        const eff = (v) => v === undefined ? k.dflt : v;
        if (k.isLoose(eff(k.value)) && !k.isLoose(eff(before)))
          f(`loosened: ${show(before)} -> ${show(k.value)}`);
        else if (k.value === undefined && k.dflt === undefined && before !== undefined && !k.isLoose(before))
          f(`removed: ${show(before)} -> (unset)`);
        break;
      }
      case "change": {
        const before = b?.type === "change" ? b.value : undefined;
        if (JSON.stringify(before) !== JSON.stringify(k.value))
          f(`changed: ${show(before)} -> ${show(k.value)}`);
        break;
      }
      case "overrides": {
        const before = b?.type === "overrides" ? b.map : {};
        for (const [key, value] of Object.entries(k.map))
          if ((Object.hasOwn(before, key) ? before[key].trim() : undefined) !== value.trim())
            overrides.push({ file: h.file, key, value, target: overrideTarget(key, value) });
        break;
      }
    }
  }
  return { findings, overrides };
}
function ageExceptionPatterns(settings) {
  return settings.flatMap((s) => s.kind.type === "list" && s.kind.ageException ? s.kind.items : []);
}
function matchesException(patterns, name, version) {
  return patterns.find((p) => {
    const parts = splitSpec(p);
    const namePart = parts ? parts.name : p;
    const re = new RegExp(`^${namePart.split("*").map((x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`);
    if (!re.test(name))
      return false;
    if (!parts)
      return true;
    return import_semver.default.validRange(parts.rest) !== null && import_semver.default.satisfies(version, parts.rest, { includePrerelease: true });
  });
}

// src/diff-gate/registry.ts
import { createHash } from "crypto";
import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { homedir } from "os";
import { join } from "path";
function fixtureLookup(times) {
  return async (name, version) => times[name]?.[version] ?? null;
}
function npmLookup(opts = {}) {
  const registry = (opts.registry ?? "https://registry.npmjs.org").replace(/\/$/, "");
  const cacheDir = join(opts.cacheDir ?? join(homedir(), ".cache", "bumpy-diff-gate"), createHash("sha256").update(registry).digest("hex"));
  mkdirSync(cacheDir, { recursive: true });
  const inflight = new Map;
  const load = (name, version) => {
    const file = join(cacheDir, `${encodeURIComponent(name)}.json`);
    try {
      const cached = JSON.parse(readFileSync(file, "utf8"));
      if (cached.time[version])
        return Promise.resolve(cached);
    } catch {}
    const key = name;
    if (!inflight.has(key))
      inflight.set(key, (async () => {
        const url = `${registry}/${name.replace("/", "%2f")}`;
        for (let attempt = 0;; attempt++) {
          try {
            const res = await fetch(url, { headers: { accept: "application/json" } });
            if (res.status === 404)
              return null;
            if (!res.ok)
              throw new Error(`HTTP ${res.status}`);
            const doc = await res.json();
            const entry = { fetchedAt: new Date().toISOString(), time: doc.time ?? {} };
            writeFileSync(file, JSON.stringify(entry));
            return entry;
          } catch (e) {
            if (attempt >= 2)
              throw new Error(`registry lookup failed for ${name}: ${e.message}`);
            await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
          }
        }
      })());
    return inflight.get(key);
  };
  return async (name, version) => (await load(name, version))?.time[version] ?? null;
}
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  }));
  return out;
}

// src/diff-gate/gate.ts
function collectSettings(repo, ref, files) {
  return files.filter((f) => POLICY_FILES.includes(baseName(f))).flatMap((f) => {
    const text = readFile(repo, ref, f);
    return text === null ? [] : extractSettings(f, text);
  });
}
function collectResolved(repo, ref, files, lookupHost, unparseable) {
  const out = new Map;
  for (const f of files.filter(isLockfile)) {
    const text = readFile(repo, ref, f);
    if (!text)
      continue;
    let parsed;
    try {
      parsed = parseLockfile(f, text);
    } catch {
      unparseable.add(f);
      continue;
    }
    for (const r of parsed) {
      const entry = r.registryHost && r.registryHost === lookupHost ? { name: r.name, version: r.version } : r;
      out.set(`${entry.name}@${entry.version}${entry.registryHost ? `#${entry.registryHost}` : ""}`, entry);
    }
  }
  return out;
}
var dirOf = (path) => path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
var within = (dir, parent) => parent === "" || dir === parent || dir.startsWith(`${parent}/`);
function hostOf(url) {
  try {
    return url ? new URL(url).host.toLowerCase() : undefined;
  } catch {
    return;
  }
}
var WORKSPACE_FLAVOR = {
  "package-lock.json": "npm",
  "npm-shrinkwrap.json": "npm",
  "yarn.lock": "npm",
  "bun.lock": "npm",
  "pnpm-lock.yaml": "pnpm"
};
async function runGate(o) {
  const minAgeDays = o.minAgeDays ?? 7;
  const now = o.now ?? new Date;
  const baseSha = revParse(o.repo, o.base);
  const headSha = revParse(o.repo, o.head);
  const baseFiles = listFiles(o.repo, baseSha);
  const headFiles = listFiles(o.repo, headSha);
  const baseSettings = collectSettings(o.repo, baseSha, baseFiles);
  const headSettings = collectSettings(o.repo, headSha, headFiles);
  const declared = new Map;
  const isDeclared = (file, name) => {
    if (!declared.has(file))
      declared.set(file, new Set(directDeps(readFile(o.repo, headSha, file)).specs.keys()));
    const bare = splitSpec(name)?.name ?? name;
    if (declared.get(file).has(bare))
      return true;
    const dir = file.includes("/") ? file.slice(0, file.lastIndexOf("/") + 1) : "";
    if (!headFiles.includes(`${dir}yarn.lock`))
      return false;
    return new RegExp(`^"?${bare.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}@`, "m").test(readFile(o.repo, headSha, `${dir}yarn.lock`) ?? "");
  };
  const { findings, overrides } = diffSettings(baseSettings, headSettings, isDeclared);
  const baseExceptions = ageExceptionPatterns(baseSettings);
  const lookupHost = hostOf(o.registry);
  const baseUnparseable = new Set;
  const headUnparseable = new Set;
  const baseResolved = collectResolved(o.repo, baseSha, baseFiles, lookupHost, baseUnparseable);
  const headResolved = collectResolved(o.repo, headSha, headFiles, lookupHost, headUnparseable);
  const toCheck = [...headResolved].filter(([k]) => o.allVersions || !baseResolved.has(k)).sort(([a], [b]) => a < b ? -1 : 1);
  const young = [];
  const unknown = [];
  const allowed = [];
  await mapLimit(toCheck, 12, async ([, { name, version, registryHost }]) => {
    if (registryHost)
      return void unknown.push({ name, version, registryHost });
    const published = await o.lookup(name, version);
    if (!published)
      return void unknown.push({ name, version });
    const ageDays = (now.getTime() - Date.parse(published)) / 86400000;
    if (ageDays >= minAgeDays)
      return;
    const entry = { name, version, published, ageDays: Math.round(ageDays * 10) / 10 };
    const exception = matchesException(baseExceptions, name, version);
    if (exception)
      allowed.push({ ...entry, exception });
    else
      young.push(entry);
  });
  const byKey = (a, b) => `${a.name}@${a.version}`.localeCompare(`${b.name}@${b.version}`);
  young.sort(byKey);
  unknown.sort(byKey);
  allowed.sort(byKey);
  await mapLimit(overrides, 12, async (ov) => {
    const raw = ov.value.trim().replace(/^npm:/, "").replace(/^.+@(?=[^@]+$)/, "");
    const pinned = import_semver2.default.clean(raw) ?? raw;
    if (!EXACT.test(pinned))
      return;
    if ([...headResolved.values()].some((r) => r.name === ov.target && r.registryHost)) {
      if (!o.allowUnknown)
        findings.push({ file: ov.file, setting: `override ${ov.key}`, detail: `pins ${ov.target}@${pinned}, which the lockfile resolves from a private registry host, not the public registry` });
      return;
    }
    const published = await o.lookup(ov.target, pinned);
    if (!published) {
      if (!o.allowUnknown)
        findings.push({ file: ov.file, setting: `override ${ov.key}`, detail: `pins ${ov.target}@${pinned}, which has no publish time on the public registry` });
      return;
    }
    if ((now.getTime() - Date.parse(published)) / 86400000 >= minAgeDays)
      return;
    findings.push({
      file: ov.file,
      setting: `override ${ov.key}`,
      detail: `pins ${ov.target}@${pinned}, younger than ${minAgeDays} days`
    });
  });
  for (const f of baseFiles.filter(isLockfile))
    if (!headFiles.includes(f))
      findings.push({ file: f, setting: "lockfile", detail: "deleted" });
  for (const f of headUnparseable)
    findings.push({ file: f, setting: "lockfile", detail: "cannot be parsed" });
  const headLockDirs = headFiles.filter(isLockfile).map(dirOf);
  const headManifests = headFiles.filter((f) => baseName(f) === "package.json");
  const entriesIn = (ref, f) => {
    try {
      return countEntries(f, readFile(o.repo, ref, f) ?? "");
    } catch {
      return 0;
    }
  };
  for (const f of baseFiles.filter((x) => isLockfile(x) && headFiles.includes(x) && !headUnparseable.has(x))) {
    if (readFile(o.repo, baseSha, f) === readFile(o.repo, headSha, f))
      continue;
    const dir = dirOf(f);
    const rootManifest = dir ? `${dir}/package.json` : "package.json";
    const flavor = WORKSPACE_FLAVOR[baseName(f)];
    if (!flavor) {
      findings.push({ file: f, setting: "workspace pattern", detail: "lockfile written by an unknown package manager, a person checks" });
      continue;
    }
    const patterns = flavor === "pnpm" ? pnpmWorkspacePatterns(readFile(o.repo, headSha, dir ? `${dir}/pnpm-workspace.yaml` : "pnpm-workspace.yaml")) : workspacePatterns(readFile(o.repo, headSha, rootManifest));
    try {
      for (const pat of patterns)
        expandBraces(pat.startsWith("!") ? pat.slice(1) : pat, flavor);
    } catch (e) {
      if (!(e instanceof WorkspacePatternTooLarge))
        throw e;
      findings.push({ file: f, setting: "workspace pattern", detail: "workspace pattern too large, a person checks" });
      continue;
    }
    const serves = (m) => {
      const md = dirOf(m);
      if (md !== dir && !(within(md, dir) && matchesWorkspaces(dir ? md.slice(dir.length + 1) : md, patterns, flavor)))
        return false;
      return !headLockDirs.some((d) => d !== dir && within(d, dir) && within(md, d));
    };
    const declares = headManifests.some((m) => serves(m) && lockedDeclarations(readFile(o.repo, headSha, m)).size > 0);
    if (declares && entriesIn(baseSha, f) > 0 && entriesIn(headSha, f) === 0)
      findings.push({ file: f, setting: "lockfile", detail: "emptied" });
  }
  findings.sort((a, b) => `${a.file}${a.setting}${a.detail}`.localeCompare(`${b.file}${b.setting}${b.detail}`));
  const catalogCache = new Map;
  const resolveSpec = (ref, files, manifest, name, spec) => {
    if (!spec.trim().startsWith("catalog:"))
      return spec;
    for (let dir = dirOf(manifest);; dir = dirOf(dir)) {
      const ws = dir ? `${dir}/pnpm-workspace.yaml` : "pnpm-workspace.yaml";
      if (files.includes(ws)) {
        const key = `${ref}:${ws}`;
        if (!catalogCache.has(key))
          catalogCache.set(key, pnpmCatalogs(readFile(o.repo, ref, ws)));
        return resolveCatalogSpec(catalogCache.get(key), name, spec);
      }
      if (!dir)
        return spec;
    }
  };
  const body = o.prBody ?? "";
  const added = [];
  for (const manifest of headFiles.filter((f) => baseName(f) === "package.json")) {
    const head = directDeps(readFile(o.repo, headSha, manifest));
    const base = directDeps(baseFiles.includes(manifest) ? readFile(o.repo, baseSha, manifest) : null);
    for (const [name, { section, spec }] of head.names)
      if (!base.names.has(name))
        added.push({ manifest, name, section, spec: redactText(spec), namedInBody: namedInBody(body, name) });
    for (const [name, entries] of head.specs)
      for (const { section, spec: written } of entries) {
        const spec = resolveSpec(headSha, headFiles, manifest, name, written);
        const before = base.specs.get(name)?.map((b) => ({ ...b, spec: resolveSpec(baseSha, baseFiles, manifest, name, b.spec) }));
        if (!before)
          continue;
        const aliasInvolved = isAlias(spec) || before.some((b) => isAlias(b.spec));
        const kind = specKind(spec);
        if (kind !== "other" && !(aliasInvolved && kind === "registry"))
          continue;
        if (before.some((b) => sameSource(manifest, b.spec, spec)))
          continue;
        const target = registryTarget(name, spec);
        if (aliasInvolved && target !== undefined && before.some((b) => registryTarget(name, b.spec) === target))
          continue;
        added.push({ manifest, name, section, spec: redactText(written === spec ? spec : `${written} (${spec})`), namedInBody: false, sourceChangedFrom: redactText(before[0].spec) });
      }
  }
  const policyOk = findings.length === 0;
  const ageOk = young.length === 0 && (o.allowUnknown || unknown.length === 0);
  const depsOk = added.every((a) => a.namedInBody);
  return {
    ok: policyOk && ageOk && depsOk,
    repo: o.repo,
    base: { ref: o.base, sha: baseSha },
    head: { ref: o.head, sha: headSha },
    minAgeDays,
    now: now.toISOString(),
    prBodyProvided: o.prBody !== undefined,
    lockfiles: headFiles.filter(isLockfile),
    policy: { ok: policyOk, findings },
    age: { ok: ageOk, checked: toCheck.length, young, unknown, allowedByBaseException: allowed },
    newDirectDeps: { ok: depsOk, added }
  };
}
function formatReport(r) {
  const mark = (ok) => ok ? "PASS" : "FAIL";
  const lines = [
    `diff-gate ${mark(r.ok)}: ${r.base.ref} (${r.base.sha.slice(0, 9)}) -> ${r.head.ref} (${r.head.sha.slice(0, 9)})`,
    `lockfiles: ${r.lockfiles.join(", ") || "none"}; age measured at ${r.now}`,
    "",
    `1. Policy exceptions: ${mark(r.policy.ok)}`,
    ...r.policy.findings.map((f) => `   - ${f.file} ${f.setting}: ${f.detail}`),
    `2. Release age >= ${r.minAgeDays} days: ${mark(r.age.ok)} (${r.age.checked} new resolved versions checked)`,
    ...r.age.young.map((y) => `   - ${y.name}@${y.version} published ${y.published} (${y.ageDays} days old)`),
    ...r.age.unknown.map((u) => u.registryHost ? `   - ${u.name}@${u.version}: resolved from ${u.registryHost}, not the public registry; not looked up` : `   - ${u.name}@${u.version}: no publish time on the public registry`),
    ...r.age.allowedByBaseException.map((y) => `   - allowed by base exception "${y.exception}": ${y.name}@${y.version} (${y.ageDays} days old)`),
    `3. New direct dependencies named in PR body: ${mark(r.newDirectDeps.ok)}${r.prBodyProvided ? "" : " (no PR body given)"}`,
    ...r.newDirectDeps.added.map((a) => a.sourceChangedFrom !== undefined ? `   - SOURCE CHANGED: ${a.name} (${a.section} in ${a.manifest}, ${a.sourceChangedFrom} -> ${a.spec}); a human reviews it, naming it in the PR is not enough` : `   - ${a.namedInBody ? "named" : "NOT NAMED"}: ${a.name} (${a.section} in ${a.manifest}, ${a.spec})`)
  ];
  return lines.join(`
`);
}

// src/cli/diff-gate.ts
var USAGE = `Usage: bun src/cli/diff-gate.ts --repo <path> --base <ref> --head <ref> [--pr-body <file>]
  [--min-age-days 7] [--now <ISO time>] [--json <file>] [--format text|json]
  [--allow-unknown] [--all-versions] [--registry <url>] [--registry-fixture <file>]
Exit codes: 0 pass, 1 gate failed, 2 usage or runtime error.`;
async function main() {
  const { values: v } = parseArgs({
    options: {
      repo: { type: "string", default: "." },
      base: { type: "string" },
      head: { type: "string", default: "HEAD" },
      "pr-body": { type: "string" },
      "min-age-days": { type: "string", default: "7" },
      now: { type: "string" },
      json: { type: "string" },
      format: { type: "string", default: "text" },
      "allow-unknown": { type: "boolean", default: false },
      "all-versions": { type: "boolean", default: false },
      registry: { type: "string" },
      "registry-fixture": { type: "string" },
      help: { type: "boolean", default: false }
    }
  });
  if (v.help || !v.base) {
    console.error(USAGE);
    process.exit(v.help ? 0 : 2);
  }
  if (v.format !== "text" && v.format !== "json") {
    console.error(`--format must be text or json, got "${v.format}"`);
    process.exit(2);
  }
  const minAgeDays = Number(v["min-age-days"]);
  if (!v["min-age-days"].trim() || !Number.isFinite(minAgeDays) || minAgeDays < 0) {
    console.error(`--min-age-days must be a number of days, got "${v["min-age-days"]}"`);
    process.exit(2);
  }
  const lookup = v["registry-fixture"] ? fixtureLookup(JSON.parse(readFileSync2(v["registry-fixture"], "utf8"))) : npmLookup({ registry: v.registry });
  const result = await runGate({
    repo: v.repo,
    base: v.base,
    head: v.head,
    prBody: v["pr-body"] ? readFileSync2(v["pr-body"], "utf8") : undefined,
    minAgeDays,
    now: v.now ? new Date(v.now) : undefined,
    lookup,
    registry: v.registry,
    allowUnknown: v["allow-unknown"],
    allVersions: v["all-versions"]
  });
  const json = JSON.stringify(result, null, 2);
  if (v.json)
    writeFileSync2(v.json, json + `
`);
  console.log(v.format === "json" ? json : formatReport(result));
  process.exit(result.ok ? 0 : 1);
}
main().catch((e) => {
  console.error(`diff-gate error: ${e instanceof Error ? e.message : e}`);
  process.exit(2);
});
