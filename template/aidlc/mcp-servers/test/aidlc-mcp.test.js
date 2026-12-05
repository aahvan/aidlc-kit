// AIDLC MCP servers: config, Jira formatting/client, Figma parsing/simplifying/client. No network.
// Run: npm --prefix aidlc/mcp-servers test
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { interpolate, loadConfig, requireKeys, safeJoin } from "../lib/config.js";
import { adfToMarkdown, acceptanceCriteria, extractAcSection, normaliseIssueKey, normaliseIssue, issueToMarkdown, splitCriteria, textToAdf } from "../lib/jira-format.js";
import { createJiraClient } from "../lib/jira-client.js";
import { parseFigmaUrl, colorToHex, simplifyNode } from "../lib/figma-format.js";
import { createFigmaClient, resolveTarget } from "../lib/figma-client.js";
import { redactUrl, request } from "../lib/http.js";

const fakeFetch = (routes, calls = []) => async (url, init) => {
  calls.push({ url, init });
  const hit = Object.entries(routes).find(([k]) => url.includes(k));
  if (!hit) return new Response("not found", { status: 404, statusText: "Not Found" });
  const [, body] = hit;
  return new Response(JSON.stringify(typeof body === "function" ? body(url, init) : body), { status: 200, headers: { "content-type": "application/json" } });
};

describe("config", () => {
  test("interpolates ${VAR}, ${VAR:-default} and types whole-variable values", () => {
    const env = { A: "x", N: "3", T: "true" };
    assert.deepEqual(interpolate({ s: "pre-${A}-post", d: "${MISSING:-fallback}", n: "${N}", t: "${T}", nul: "${MISSING:-null}", e: "${MISSING}", arr: ["${A}"] }, env), {
      s: "pre-x-post", d: "fallback", n: 3, t: true, nul: null, e: null, arr: ["x"],
    });
  });

  test("loads the repo config and reports missing settings by name", () => {
    const cfg = loadConfig({ env: { JIRA_BASE_URL: "https://acme.atlassian.net" } });
    assert.equal(cfg.jira.base_url, "https://acme.atlassian.net");
    assert.equal(cfg.jira.api_version, 3);
    assert.equal(cfg.project.artifacts_dir, "aidlc-docs");
    assert.throws(() => requireKeys(cfg.jira, ["base_url", "auth.api_token"], "Jira"), /missing auth\.api_token/);
  });

  test("a custom config path is honoured and invalid YAML is reported", () => {
    const dir = mkdtempSync(join(tmpdir(), "aidlc-"));
    writeFileSync(join(dir, "c.yml"), "jira: [unclosed");
    assert.throws(() => loadConfig({ path: join(dir, "c.yml"), env: {} }), /not valid YAML/);
    assert.throws(() => loadConfig({ path: join(dir, "nope.yml"), env: {} }), /not found/);
  });

  test("safeJoin refuses paths outside the base directory", () => {
    assert.match(safeJoin("aidlc-docs", "SEED-1", "design"), /aidlc-docs\/SEED-1\/design$/);
    assert.throws(() => safeJoin("aidlc-docs", "..", "src"), /outside/);
  });
});

describe("jira formatting", () => {
  test("issue keys are normalised from text or URLs and validated", () => {
    assert.equal(normaliseIssueKey(" seed-42 "), "SEED-42");
    assert.equal(normaliseIssueKey("https://acme.atlassian.net/browse/SEED-7"), "SEED-7");
    assert.throws(() => normaliseIssueKey("SEED 7"), /not a Jira issue key/);
    assert.throws(() => normaliseIssueKey("../SEED-7"), /not a Jira issue key/);
  });

  const adf = {
    type: "doc",
    version: 1,
    content: [
      { type: "paragraph", content: [{ type: "text", text: "As a founder I want " }, { type: "text", text: "CSV export", marks: [{ type: "strong" }] }] },
      { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Acceptance Criteria" }] },
      { type: "orderedList", content: [
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Export button on the revenue page" }] }] },
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "File is named revenue-<date>.csv" }] }] },
      ] },
      { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Notes" }] },
      { type: "paragraph", content: [{ type: "text", text: "Design", marks: [{ type: "link", attrs: { href: "https://www.figma.com/design/AbCdEf1234567/App?node-id=1-2" } }] }] },
      { type: "table", content: [
        { type: "tableRow", content: [{ type: "tableHeader", content: [{ type: "paragraph", content: [{ type: "text", text: "Col" }] }] }] },
        { type: "tableRow", content: [{ type: "tableCell", content: [{ type: "paragraph", content: [{ type: "text", text: "a|b" }] }] }] },
      ] },
    ],
  };

  test("ADF becomes Markdown (marks, headings, lists, links, tables)", () => {
    const md = adfToMarkdown(adf);
    assert.match(md, /As a founder I want \*\*CSV export\*\*/);
    assert.match(md, /### Acceptance Criteria\n\n1\. Export button on the revenue page\n2\. File is named/);
    assert.match(md, /\[Design\]\(https:\/\/www\.figma\.com/);
    assert.match(md, /\| Col \|\n\| --- \|\n\| a\\\|b \|/);
    assert.equal(adfToMarkdown("h3. Plain wiki"), "h3. Plain wiki");
    assert.equal(adfToMarkdown(null), "");
  });

  test("ACs come from the description section, stopping at the next heading", () => {
    const ac = acceptanceCriteria({ acField: null, descriptionMarkdown: adfToMarkdown(adf) });
    assert.equal(ac.source, "description");
    assert.deepEqual(ac.items, [
      { id: "AC-1", text: "Export button on the revenue page" },
      { id: "AC-2", text: "File is named revenue-<date>.csv" },
    ]);
  });

  test("ACs from a configured field win, and Gherkin scenarios stay whole", () => {
    const field = "Scenario: export\nGiven I am on revenue\nWhen I click Export\nThen a CSV downloads\nScenario: empty\nGiven no data\nThen Export is disabled";
    const ac = acceptanceCriteria({ acField: field, descriptionMarkdown: adfToMarkdown(adf) });
    assert.equal(ac.source, "field");
    assert.equal(ac.items.length, 2);
    assert.match(ac.items[0].text, /^Scenario: export\nGiven I am on revenue\nWhen I click Export\nThen a CSV downloads$/);
  });

  test("ACs on the heading line, wiki headings, and none at all", () => {
    assert.deepEqual(splitCriteria(extractAcSection("Intro\nAcceptance criteria: user sees a toast")), ["user sees a toast"]);
    assert.deepEqual(splitCriteria(extractAcSection("h2. Acceptance Criteria\n* one\n* two\nh2. Other\n* three")), ["one", "two"]);
    assert.deepEqual(acceptanceCriteria({ acField: null, descriptionMarkdown: "Just a description" }), { source: "none", items: [] });
  });

  test("a whole issue is normalised and rendered with ACs, Figma links and comments", () => {
    const issue = {
      key: "SEED-9",
      names: { customfield_1: "Team" },
      fields: {
        summary: "CSV export", issuetype: { name: "Story" }, status: { name: "To Do" }, priority: { name: "High" },
        labels: ["export"], components: [{ name: "Revenue" }], fixVersions: [], customfield_10016: 3, customfield_1: { value: "Growth" },
        description: adf, subtasks: [{ key: "SEED-10", fields: { summary: "API", status: { name: "Done" } } }],
        issuelinks: [{ type: { outward: "blocks", inward: "is blocked by" }, inwardIssue: { key: "SEED-2", fields: { summary: "Engine", status: { name: "Done" } } } }],
        attachment: [{ filename: "a.png", mimeType: "image/png", size: 10, content: "https://x" }],
        parent: { key: "SEED-1", fields: { summary: "Exports", issuetype: { name: "Epic" } } },
      },
    };
    const config = { jira: { base_url: "https://acme.atlassian.net/", fields: { story_points: "customfield_10016", extra: ["customfield_1"] } } };
    const n = normaliseIssue(issue, config, [{ author: { displayName: "PO" }, created: "2026-01-02T00:00:00Z", body: "Use UTC dates" }]);
    assert.equal(n.url, "https://acme.atlassian.net/browse/SEED-9");
    assert.equal(n.storyPoints, 3);
    assert.deepEqual(n.extraFields, { Team: "Growth" });
    assert.deepEqual(n.figmaLinks, ["https://www.figma.com/design/AbCdEf1234567/App?node-id=1-2"]);
    assert.equal(n.links[0].relation, "is blocked by");
    const md = issueToMarkdown(n);
    for (const re of [/^# SEED-9: CSV export/, /\*\*AC-1:\*\* Export button/, /Parent\/Epic:\*\* SEED-1 — Exports/, /## Comments\n\n\*\*PO\*\* \(2026-01-02\):\nUse UTC dates/, /## Figma links found/]) assert.match(md, re);
  });

  test("plain text becomes ADF paragraphs with line breaks", () => {
    assert.deepEqual(textToAdf("a\nb\n\nc").content, [
      { type: "paragraph", content: [{ type: "text", text: "a" }, { type: "hardBreak" }, { type: "text", text: "b" }] },
      { type: "paragraph", content: [{ type: "text", text: "c" }] },
    ]);
  });
});

describe("jira client", () => {
  const config = {
    jira: { base_url: "https://acme.atlassian.net", api_version: 3, auth: { type: "basic", email: "dev@example.com", api_token: "tok" }, allowed_projects: ["SEED"], fields: {}, include: { comments: true, max_comments: 5 } },
    http: { retries: 0 },
  };

  test("refuses to start without credentials", () => {
    assert.throws(() => createJiraClient({ jira: { base_url: "https://x" } }), /missing auth\.api_token, auth\.email/);
    assert.doesNotThrow(() => createJiraClient({ jira: { base_url: "https://x", auth: { type: "bearer", api_token: "t" } } }));
  });

  test("reads an issue with basic auth and comments, and enforces allowed projects", async () => {
    const calls = [];
    const jira = createJiraClient(config, {
      fetchImpl: fakeFetch({
        "/issue/SEED-1/comment": { comments: [{ author: { displayName: "B" }, body: "second", created: "2" }, { author: { displayName: "A" }, body: "first", created: "1" }] },
        "/issue/SEED-1?": { key: "SEED-1", fields: { summary: "S", description: null } },
      }, calls),
    });
    const issue = await jira.getIssue("seed-1");
    assert.equal(issue.summary, "S");
    assert.deepEqual(issue.comments.map((c) => c.body), ["first", "second"]);
    assert.equal(calls[0].init.headers.Authorization, "Basic " + Buffer.from("dev@example.com:tok").toString("base64"));
    await assert.rejects(jira.getIssue("OTHER-1"), /not in jira.allowed_projects/);
  });

  test("search uses /search/jql on v3 and /search on v2; comments need allow_write", async () => {
    const calls = [];
    await createJiraClient(config, { fetchImpl: fakeFetch({ "/search/jql": { issues: [{ key: "SEED-3", fields: { summary: "x" } }] } }, calls) }).search("project = SEED");
    assert.match(calls[0].url, /\/rest\/api\/3\/search\/jql\?jql=project%20%3D%20SEED/);
    const v2 = [];
    await createJiraClient({ ...config, jira: { ...config.jira, api_version: 2 } }, { fetchImpl: fakeFetch({ "/search?": { issues: [] } }, v2) }).search("a");
    assert.match(v2[0].url, /\/rest\/api\/2\/search\?jql=a/);
    await assert.rejects(createJiraClient(config).addComment("SEED-1", "hi"), /allow_write: false/);
  });
});

describe("figma", () => {
  test("links of every shape are parsed to file key and node id", () => {
    assert.deepEqual(parseFigmaUrl("https://www.figma.com/design/AbCdEf1234567/My-App?node-id=12-345&t=x"), { fileKey: "AbCdEf1234567", nodeId: "12:345", kind: "design", name: "My-App" });
    assert.equal(parseFigmaUrl("https://figma.com/file/AbCdEf1234567/App?node-id=12%3A345").nodeId, "12:345");
    assert.equal(parseFigmaUrl("https://www.figma.com/design/AbCdEf1234567/branch/BrAnCh123456/App").fileKey, "BrAnCh123456");
    assert.equal(parseFigmaUrl("https://www.figma.com/proto/AbCdEf1234567/App").nodeId, null);
    assert.throws(() => parseFigmaUrl("https://evil.com/design/AbCdEf1234567"), /not a figma\.com link/);
    assert.throws(() => parseFigmaUrl("https://notfigma.com/design/AbCdEf1234567"), /not a figma\.com link/);
    assert.deepEqual(resolveTarget("AbCdEf1234567", "1-2"), { fileKey: "AbCdEf1234567", nodeId: "1:2" });
    assert.throws(() => resolveTarget("../../etc"), /not a Figma link or file key/);
  });

  test("colours become hex, with alpha only when translucent", () => {
    assert.equal(colorToHex({ r: 1, g: 0.5, b: 0, a: 1 }), "#ff8000");
    assert.equal(colorToHex({ r: 0, g: 0, b: 0, a: 1 }, 0.5), "#000000 @0.5");
  });

  test("a node tree is simplified with layout, text, styles and a summary", () => {
    const tree = {
      id: "1:1", name: "Card", type: "FRAME", layoutMode: "VERTICAL", itemSpacing: 16, paddingTop: 24, paddingRight: 24, paddingBottom: 24, paddingLeft: 24,
      absoluteBoundingBox: { width: 320, height: 200 }, fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1, a: 1 } }], cornerRadius: 4, styles: { fill: "S:1" },
      children: [
        { id: "1:2", name: "Title", type: "TEXT", characters: "Revenue", style: { fontFamily: "Source Sans 3", fontWeight: 600, fontSize: 20, lineHeightPx: 28 }, fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 0, a: 1 } }] },
        { id: "1:3", name: "Hidden", type: "TEXT", visible: false, characters: "x" },
        { id: "1:4", name: "Btn", type: "INSTANCE", componentId: "C:1", componentProperties: { "Variant#1:0": { value: "Primary" } } },
      ],
    };
    const ctx = { styles: { "S:1": { name: "Surface/Default" } }, components: { "C:1": { name: "Button" } }, maxDepth: 5, maxNodes: 100 };
    const out = simplifyNode(tree, ctx);
    assert.deepEqual(out.layout, { direction: "column", gap: 16, padding: 24 });
    assert.equal(out.size, "320x200");
    assert.deepEqual(out.styles, { fill: "Surface/Default" });
    assert.equal(out.children.length, 2, "invisible nodes are dropped");
    assert.deepEqual(out.children[0].textStyle, { font: "Source Sans 3", weight: 600, size: 20, lineHeight: 28 });
    assert.deepEqual(out.children[1].variant, { Variant: "Primary" });
    assert.equal(ctx.summary.components.Button, 1);
    assert.equal(ctx.summary.colors["#ffffff"], 1);
  });

  test("the depth and node limits truncate instead of flooding the model", () => {
    const deep = { id: "0", name: "r", type: "FRAME", children: [{ id: "1", name: "a", type: "FRAME", children: [{ id: "2", name: "b", type: "FRAME" }] }] };
    assert.match(simplifyNode(deep, { maxDepth: 1 }).children[0].children, /depth limit; call figma_get_design on node 1/);
    const wide = { id: "0", name: "r", type: "FRAME", children: Array.from({ length: 50 }, (_, i) => ({ id: `${i}`, name: "n", type: "RECTANGLE" })) };
    const ctx = { maxNodes: 10 };
    assert.equal(simplifyNode(wide, ctx).children.length, 9);
    assert.equal(ctx.truncated, true);
  });

  test("the client sends the token header, reads a node and reports missing nodes", async () => {
    const calls = [];
    const figma = createFigmaClient({ figma: { access_token: "figd_x", allowed_files: [] }, http: { retries: 0 } }, {
      fetchImpl: fakeFetch({ "/nodes?ids=1%3A2": { name: "App", nodes: { "1:2": { document: { id: "1:2", name: "Screen", type: "FRAME" }, styles: {}, components: {} } } } }, calls),
    });
    const d = await figma.design("AbCdEf1234567", "1:2");
    assert.equal(d.tree.name, "Screen");
    assert.equal(d.link, "https://www.figma.com/design/AbCdEf1234567/?node-id=1-2");
    assert.equal(calls[0].init.headers["X-Figma-Token"], "figd_x");
    await assert.rejects(figma.design("AbCdEf1234567", "9:9"), /404/);
    assert.throws(() => createFigmaClient({ figma: {} }), /missing access_token/);
  });
});

describe("http", () => {
  test("retries 5xx, then surfaces the status without leaking credentials", async () => {
    let n = 0;
    const res = await request("https://x/y", { retries: 2, retryBaseMs: 1, fetchImpl: async () => (++n < 3 ? new Response("", { status: 503 }) : new Response('{"ok":1}', { headers: { "content-type": "application/json" } })) });
    assert.deepEqual(res, { ok: 1 });
    await assert.rejects(request("https://u:p@x/y?token=abc", { retries: 0, fetchImpl: async () => new Response("no", { status: 401, statusText: "Unauthorized" }) }), (e) => {
      assert.match(e.message, /^401 Unauthorized/);
      assert.doesNotMatch(e.message, /abc|u:p/);
      return true;
    });
    assert.equal(redactUrl("https://x/?api_key=1"), "https://x/?api_key=***");
  });
});
