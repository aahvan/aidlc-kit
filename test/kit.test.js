// Consistency checks for the kit's template (no network).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const T = join(dirname(fileURLToPath(import.meta.url)), "..", "template");
const read = (p) => readFileSync(join(T, p), "utf8");

/** Parses VS Code's JSONC (// comments) without touching "//" inside strings. */
function parseJsonc(text) {
  let out = "", inStr = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      out += c;
      if (c === "\\") out += text[++i];
      else if (c === '"') inStr = false;
    } else if (c === '"') { inStr = true; out += c; }
    else if (c === "/" && text[i + 1] === "/") { while (i < text.length && text[i] !== "\n") i++; out += "\n"; }
    else out += c;
  }
  return JSON.parse(out);
}

const mcp = parseJsonc(read(".vscode/mcp.json"));
const agents = readdirSync(join(T, ".github/agents")).filter((f) => f.endsWith(".agent.md"));
const toolsOf = (f) => {
  const m = read(`.github/agents/${f}`).match(/^tools:\s*\[(.*)\]\s*$/m);
  assert.ok(m, `${f} has a tools: list`);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
};

test("mcp.json registers only the vendors' servers", () => {
  assert.deepEqual(Object.keys(mcp.servers).sort(), ["atlassian", "figma", "zeplin"]);
  assert.equal(mcp.servers.atlassian.type, "http");
  assert.match(mcp.servers.atlassian.url, /^https:\/\/mcp\.atlassian\.com\//);
  assert.equal(mcp.servers.figma.type, "http");
  assert.match(mcp.servers.figma.url, /^https:\/\/mcp\.figma\.com\//);
  assert.equal(mcp.servers.zeplin.command, "npx");
  assert.ok(mcp.servers.zeplin.args.some((a) => a.startsWith("@zeplin/mcp-server")));
});

test("every ${input:…} in mcp.json is declared", () => {
  const ids = new Set(mcp.inputs.map((i) => i.id));
  for (const [, id] of JSON.stringify(mcp.servers).matchAll(/\$\{input:([^}]+)\}/g)) assert.ok(ids.has(id), id);
});

test("agents only reference MCP servers that mcp.json registers", () => {
  for (const f of agents)
    for (const t of toolsOf(f).filter((t) => t.includes("/")))
      assert.ok(t.split("/")[0] in mcp.servers, `${f}: ${t}`);
});

test("read-only steps get no Jira write tools", () => {
  const writes = /atlassian\/(\*|create|edit|transition|addOrEdit|upload|delete|executeWrite|executeDestructive)/;
  for (const f of agents.filter((f) => f !== "aidlc-documenter.agent.md"))
    for (const t of toolsOf(f)) assert.doesNotMatch(t, writes, `${f}: ${t}`);
  assert.deepEqual(toolsOf("aidlc-documenter.agent.md").filter((t) => writes.test(t)), ["atlassian/addOrEditJiraIssueComment"]);
});

test("no leftovers from the bundled MCP servers", () => {
  assert.ok(!existsSync(join(T, "aidlc/mcp-servers")));
  const stale = /jira_(get_issue|search|add_comment|check_connection|list_fields)|figma_(get_design|parse_link|export_images)|mcp-servers/;
  const walk = (d) => readdirSync(join(T, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
  for (const f of walk(".")) assert.doesNotMatch(read(f), stale, f);
});
