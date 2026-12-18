#!/usr/bin/env node
// Installs the AIDLC kit into a project.
//
//   node aidlc-kit/install.js <target-project> [--force] [--dry-run] [--project-name <name>]
//
// Copies template/ into the target (existing files are kept unless --force), appends the
// AIDLC section to .github/copilot-instructions.md and adds ignore rules. The kit uses the
// vendors' own MCP servers (Atlassian, Figma, Zeplin), so there is nothing to npm install.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync, statSync, appendFileSync } from "node:fs";
import { join, dirname, relative, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";

const KIT = dirname(fileURLToPath(import.meta.url));
const TEMPLATE = join(KIT, "template");
const SKIP = new Set(["node_modules", ".DS_Store"]);

// ---------- args ----------
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f) => {
  const i = args.indexOf(f);
  return i !== -1 ? args[i + 1] : undefined;
};
if (flag("--help") || flag("-h")) {
  console.log("Usage: node install.js <target-project> [--force] [--dry-run] [--project-name <name>]");
  process.exit(0);
}
const positional = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--project-name");
const target = resolve(positional[0] ?? process.cwd());
const force = flag("--force");
const dryRun = flag("--dry-run");

if (!existsSync(target) || !statSync(target).isDirectory()) {
  console.error(`✘ Target ${target} is not a directory`);
  process.exit(1);
}
if (resolve(target) === resolve(KIT) || resolve(target).startsWith(resolve(KIT) + "/")) {
  console.error("✘ Install into a project, not into the kit itself");
  process.exit(1);
}

const projectName =
  opt("--project-name") ??
  (() => {
    try {
      return JSON.parse(readFileSync(join(target, "package.json"), "utf8")).name;
    } catch {
      return undefined;
    }
  })() ??
  basename(target);

// ---------- helpers ----------
const report = { created: [], overwritten: [], kept: [], side: [], appended: [] };

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

function write(dest, content) {
  if (dryRun) return;
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, content);
}

/** Appends `block` to `file` unless `marker` is already there. Creates the file if `create`. */
function appendOnce(file, marker, block, { create = true } = {}) {
  const dest = join(target, file);
  const exists = existsSync(dest);
  if (!exists && !create) return;
  const current = exists ? readFileSync(dest, "utf8") : "";
  if (current.includes(marker)) return;
  if (!dryRun) {
    mkdirSync(dirname(dest), { recursive: true });
    appendFileSync(dest, (current && !current.endsWith("\n") ? "\n" : "") + (current ? "\n" : "") + block);
  }
  report.appended.push(file);
}

// ---------- copy template ----------
for (const src of walk(TEMPLATE)) {
  const rel = relative(TEMPLATE, src);
  const dest = join(target, rel);
  let content = readFileSync(src);
  if (rel === join("aidlc", "config.yml")) {
    content = Buffer.from(content.toString("utf8").replace(/^(\s*name:\s*).*$/m, `$1${projectName}`));
  }
  if (!existsSync(dest)) {
    write(dest, content);
    report.created.push(rel);
  } else if (Buffer.compare(readFileSync(dest), content) === 0) {
    // identical — nothing to do
  } else if (force) {
    write(dest, content);
    report.overwritten.push(rel);
  } else if (rel === join(".vscode", "mcp.json")) {
    // Never clobber an existing MCP config: drop ours next to it for a manual merge.
    const side = join(".vscode", "mcp.aidlc.json");
    write(join(target, side), content);
    report.side.push(`${rel} exists → merge the "atlassian", "figma" and "zeplin" servers and the inputs from ${side}`);
  } else {
    report.kept.push(rel);
  }
}

// ---------- append snippets ----------
appendOnce(".github/copilot-instructions.md", "<!-- aidlc:start -->", readFileSync(join(KIT, "snippets", "copilot-instructions.md"), "utf8"));
appendOnce(".dockerignore", "# AIDLC", "# AIDLC agent tooling and artifacts\naidlc\naidlc-docs\n.vscode\n", { create: false });

// ---------- leftovers from kit versions with bundled MCP servers ----------
const obsolete = [join("aidlc", "mcp-servers"), join("aidlc", "env.aidlc.example"), ".env.aidlc"].filter((p) => existsSync(join(target, p)));

// ---------- summary ----------
const list = (title, items) => items.length && console.log(`\n${title} (${items.length}):\n` + items.map((i) => `  - ${i}`).join("\n"));
console.log(`\nAIDLC kit ${dryRun ? "(dry run) " : ""}→ ${target}  [project: ${projectName}]`);
list("Created", report.created);
list("Overwritten (--force)", report.overwritten);
list("Kept existing (use --force to overwrite)", report.kept);
list("Needs manual merge", report.side);
list("Appended to", report.appended);
list("Obsolete (the kit now uses the vendors' MCP servers): delete these", obsolete);
console.log(`
Next steps:
  1. Review aidlc/config.yml (Jira site, AC field, allowed projects/files, design tools, test/lint commands).
  2. Adapt aidlc/guidelines/*.md to this project's stack and conventions.
  3. In VS Code open .vscode/mcp.json and click Start on each server:
     atlassian + figma → sign in in the browser (OAuth); zeplin → paste a personal access token.
  4. Check: Command Palette → "MCP: List Servers" → atlassian, figma, zeplin are Running.
  5. In Copilot Chat: /aidlc <JIRA-KEY>
`);
