// Loads aidlc/config.yml and resolves ${VAR} / ${VAR:-default} from the environment.
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

const here = dirname(fileURLToPath(import.meta.url));

/** Repo root: two levels above aidlc/mcp-servers/lib. */
export const REPO_ROOT = resolve(here, "..", "..", "..");
export const DEFAULT_CONFIG_PATH = resolve(REPO_ROOT, "aidlc", "config.yml");

/** Loads KEY=VALUE lines from a dotenv-style file into `env` without overriding existing keys. */
export function loadEnvFile(path, env = process.env) {
  if (!existsSync(path)) return;
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim().replace(/^export\s+/, "");
    let value = line.slice(eq + 1).trim();
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    if (env[key] === undefined || env[key] === "") env[key] = value;
  }
}

const VAR = /\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}/g;

/** Replaces ${VAR} and ${VAR:-default} in every string of `value`. */
export function interpolate(value, env = process.env) {
  if (typeof value === "string") {
    const whole = value.match(/^\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}$/);
    const out = value.replace(VAR, (_, name, def) => {
      const v = env[name];
      return v !== undefined && v !== "" ? v : def ?? "";
    });
    // A value that is only a variable gets YAML scalar typing (null, numbers, booleans).
    if (whole) {
      if (out === "" || out === "null" || out === "~") return null;
      if (/^-?\d+(\.\d+)?$/.test(out)) return Number(out);
      if (out === "true" || out === "false") return out === "true";
    }
    return out;
  }
  if (Array.isArray(value)) return value.map((v) => interpolate(v, env));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, interpolate(v, env)]));
  }
  return value;
}

/** Reads and interpolates the config. Throws a readable error if the file is missing or invalid. */
export function loadConfig({ path, env = process.env } = {}) {
  loadEnvFile(resolve(REPO_ROOT, ".env.aidlc"), env);
  const configPath = path ?? env.AIDLC_CONFIG ?? DEFAULT_CONFIG_PATH;
  const abs = isAbsolute(configPath) ? configPath : resolve(REPO_ROOT, configPath);
  if (!existsSync(abs)) throw new Error(`AIDLC config not found at ${abs} (set AIDLC_CONFIG to override)`);
  let parsed;
  try {
    parsed = YAML.parse(readFileSync(abs, "utf8"));
  } catch (e) {
    throw new Error(`AIDLC config ${abs} is not valid YAML: ${e.message}`);
  }
  const config = interpolate(parsed ?? {}, env);
  config.__path = abs;
  return config;
}

/** Throws listing every dotted key in `keys` that is empty in `section`. */
export function requireKeys(section, keys, label) {
  const missing = keys.filter((k) => {
    const v = k.split(".").reduce((o, p) => (o == null ? o : o[p]), section);
    return v === undefined || v === null || v === "";
  });
  if (missing.length) {
    throw new Error(
      `${label} is not configured: missing ${missing.join(", ")} in aidlc/config.yml ` +
        `(set the referenced environment variables, e.g. in .env.aidlc or .vscode/mcp.json inputs)`,
    );
  }
}

/** Resolves a repo-relative path and refuses anything that escapes `baseDir`. */
export function safeJoin(baseDir, ...parts) {
  const base = resolve(REPO_ROOT, baseDir);
  const target = resolve(base, ...parts);
  if (target !== base && !target.startsWith(base + "/") && !target.startsWith(base + "\\")) {
    throw new Error(`Path ${target} is outside ${base}`);
  }
  return target;
}
