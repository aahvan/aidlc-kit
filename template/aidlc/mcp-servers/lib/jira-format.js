// Turns Jira issues (Cloud ADF or Server wiki text) into Markdown the agents can reason about.

export const ISSUE_KEY = /^[A-Z][A-Z0-9_]+-\d+$/;

/** Normalises "proj-12", " PROJ-12 " or a browse URL into "PROJ-12". */
export function normaliseIssueKey(input) {
  const s = String(input ?? "").trim();
  const fromUrl = s.match(/\/browse\/([A-Za-z][A-Za-z0-9_]+-\d+)/) ?? s.match(/selectedIssue=([A-Za-z][A-Za-z0-9_]+-\d+)/);
  const key = (fromUrl ? fromUrl[1] : s).toUpperCase();
  if (!ISSUE_KEY.test(key)) throw new Error(`"${input}" is not a Jira issue key (expected e.g. SEED-123)`);
  return key;
}

// ---------- Atlassian Document Format → Markdown ----------

function marks(text, nodeMarks = []) {
  let out = text;
  for (const m of nodeMarks) {
    if (m.type === "code") out = "`" + out + "`";
    else if (m.type === "strong") out = `**${out}**`;
    else if (m.type === "em") out = `_${out}_`;
    else if (m.type === "strike") out = `~~${out}~~`;
    else if (m.type === "link" && m.attrs?.href) out = `[${out}](${m.attrs.href})`;
  }
  return out;
}

function inline(nodes = []) {
  return nodes
    .map((n) => {
      switch (n.type) {
        case "text":
          return marks(n.text ?? "", n.marks);
        case "hardBreak":
          return "\n";
        case "mention":
          return n.attrs?.text ?? "@user";
        case "emoji":
          return n.attrs?.text ?? n.attrs?.shortName ?? "";
        case "inlineCard":
        case "blockCard":
          return n.attrs?.url ?? "";
        case "date":
          return n.attrs?.timestamp ? new Date(Number(n.attrs.timestamp)).toISOString().slice(0, 10) : "";
        case "status":
          return `[${n.attrs?.text ?? ""}]`;
        default:
          return n.content ? inline(n.content) : "";
      }
    })
    .join("");
}

function block(node, depth = 0) {
  const indent = "  ".repeat(depth);
  const c = node.content ?? [];
  switch (node.type) {
    case "doc":
      return c.map((n) => block(n, depth)).filter(Boolean).join("\n\n");
    case "paragraph":
      return indent + inline(c);
    case "heading":
      return "#".repeat(Math.min(node.attrs?.level ?? 2, 6)) + " " + inline(c);
    case "bulletList":
    case "orderedList":
      return c
        .map((li, i) => {
          const bullet = node.type === "orderedList" ? `${(node.attrs?.order ?? 1) + i}.` : "-";
          const [first, ...rest] = li.content ?? [];
          const head = first ? block(first, 0) : "";
          const tail = rest.map((n) => block(n, depth + 1)).join("\n");
          return `${indent}${bullet} ${head}${tail ? "\n" + tail : ""}`;
        })
        .join("\n");
    case "taskList":
      return c.map((t) => `${indent}- [${t.attrs?.state === "DONE" ? "x" : " "}] ${inline(t.content)}`).join("\n");
    case "decisionList":
      return c.map((t) => `${indent}- Decision: ${inline(t.content)}`).join("\n");
    case "codeBlock":
      return "```" + (node.attrs?.language ?? "") + "\n" + inline(c) + "\n```";
    case "blockquote":
      return c.map((n) => block(n)).join("\n").split("\n").map((l) => "> " + l).join("\n");
    case "panel":
      return `> **${(node.attrs?.panelType ?? "note").toUpperCase()}:** ` + c.map((n) => block(n)).join(" ");
    case "expand":
    case "nestedExpand":
      return (node.attrs?.title ? `**${node.attrs.title}**\n\n` : "") + c.map((n) => block(n, depth)).join("\n\n");
    case "rule":
      return "---";
    case "table": {
      const rows = c.map((r) => (r.content ?? []).map((cell) => (cell.content ?? []).map((n) => block(n)).join(" ").replace(/\|/g, "\\|").replace(/\n/g, " ")));
      if (!rows.length) return "";
      const width = Math.max(...rows.map((r) => r.length));
      const pad = (r) => [...r, ...Array(width - r.length).fill("")];
      return [pad(rows[0]), Array(width).fill("---"), ...rows.slice(1).map(pad)].map((r) => `| ${r.join(" | ")} |`).join("\n");
    }
    case "mediaSingle":
    case "mediaGroup":
      return "_[attachment]_";
    default:
      return c.length ? c.map((n) => block(n, depth)).join("\n") : inline([node]);
  }
}

/** ADF document (object), wiki/plain string, or null → Markdown string. */
export function adfToMarkdown(doc) {
  if (doc == null) return "";
  if (typeof doc === "string") return doc.trim();
  if (typeof doc !== "object") return String(doc);
  return block(doc).replace(/\n{3,}/g, "\n\n").trim();
}

// ---------- Acceptance criteria ----------

const AC_HEADING = /^\s*(?:#{1,6}\s*|h[1-6]\.\s*|\*\*|\*)?\s*(acceptance\s+criteria|acs?|definition\s+of\s+done)\b.*$/i;
const ANY_HEADING = /^\s*(#{1,6}\s+|h[1-6]\.\s+|\*\*[^*]+\*\*\s*:?\s*$)/;
const GHERKIN = /^\s*[-*\d.)\s]*\b(given|when|then|and|but)\b/i;

function cleanItem(line) {
  return line.replace(/^\s*(?:[-*•]|\d+[.)]|#+|\[[ xX]\])\s*/, "").replace(/^\[[ xX]\]\s*/, "").trim();
}

/** Splits an AC block into items: list items, Scenario blocks, or non-empty lines. */
export function splitCriteria(text) {
  const lines = String(text ?? "").split("\n").map((l) => l.replace(/\s+$/, "")).filter((l) => l.trim());
  if (!lines.length) return [];
  // Gherkin: group "Scenario:" blocks, or Given…Then runs.
  if (lines.some((l) => /^\s*[-*\d.)\s]*scenario\b/i.test(l)) || lines.filter((l) => GHERKIN.test(l)).length >= 2) {
    const items = [];
    let cur = [];
    for (const l of lines) {
      const startsScenario = /^\s*[-*\d.)\s]*scenario\b/i.test(l) || (/^\s*[-*\d.)\s]*given\b/i.test(l) && cur.some((x) => /\bthen\b/i.test(x)));
      if (startsScenario && cur.length) {
        items.push(cur.join("\n"));
        cur = [];
      }
      cur.push(cleanItem(l));
    }
    if (cur.length) items.push(cur.join("\n"));
    return items.filter(Boolean);
  }
  const listLines = lines.filter((l) => /^\s*(?:[-*•]|\d+[.)]|\[[ xX]\])\s+/.test(l));
  if (listLines.length) {
    // Keep nested lines attached to their parent item.
    const items = [];
    for (const l of lines) {
      if (/^(?:[-*•]|\d+[.)]|\[[ xX]\]|- \[[ xX]\])\s+/.test(l)) items.push(cleanItem(l));
      else if (items.length) items[items.length - 1] += "\n  " + cleanItem(l);
      else items.push(cleanItem(l));
    }
    return items.filter(Boolean);
  }
  return lines.map(cleanItem).filter(Boolean);
}

/** Finds the acceptance-criteria section in a Markdown description. Returns "" when there is none. */
export function extractAcSection(markdown) {
  const lines = String(markdown ?? "").split("\n");
  const start = lines.findIndex((l) => AC_HEADING.test(l) && l.trim().length < 80);
  if (start === -1) {
    const gherkin = lines.filter((l) => GHERKIN.test(l));
    return gherkin.length >= 2 ? gherkin.join("\n") : "";
  }
  const out = [];
  // Text after "Acceptance criteria:" on the same line counts too.
  const sameLine = lines[start].replace(AC_HEADING, (m) => m.split(/:\s*/).slice(1).join(":")).trim();
  if (sameLine && !AC_HEADING.test(sameLine)) out.push(sameLine);
  for (const l of lines.slice(start + 1)) {
    if (ANY_HEADING.test(l) && !GHERKIN.test(l)) break;
    out.push(l);
  }
  return out.join("\n").trim();
}

/** Returns [{id: "AC-1", text}] from the AC field if set, else from the description. */
export function acceptanceCriteria({ acField, descriptionMarkdown }) {
  const fromField = adfToMarkdown(acField);
  const source = fromField ? "field" : "description";
  const text = fromField || extractAcSection(descriptionMarkdown);
  return { source: text ? source : "none", items: splitCriteria(text).map((t, i) => ({ id: `AC-${i + 1}`, text: t })) };
}

// ---------- Whole issue ----------

const name = (u) => u?.displayName ?? u?.name ?? null;

/** Normalised view of a Jira issue response (+ optional comments) for the requirements agent. */
export function normaliseIssue(issue, config, comments = []) {
  const f = issue.fields ?? {};
  const fieldsCfg = config?.jira?.fields ?? {};
  const description = adfToMarkdown(f.description);
  const ac = acceptanceCriteria({ acField: fieldsCfg.acceptance_criteria ? f[fieldsCfg.acceptance_criteria] : null, descriptionMarkdown: description });
  const extra = {};
  for (const id of fieldsCfg.extra ?? []) {
    const label = issue.names?.[id] ?? id;
    const v = f[id];
    extra[label] = v && typeof v === "object" && (v.type === "doc" || v.content) ? adfToMarkdown(v) : v?.value ?? v?.name ?? v ?? null;
  }
  return {
    key: issue.key,
    url: config?.jira?.base_url ? `${String(config.jira.base_url).replace(/\/+$/, "")}/browse/${issue.key}` : null,
    summary: f.summary ?? "",
    type: f.issuetype?.name ?? null,
    status: f.status?.name ?? null,
    priority: f.priority?.name ?? null,
    assignee: name(f.assignee),
    reporter: name(f.reporter),
    labels: f.labels ?? [],
    components: (f.components ?? []).map((c) => c.name),
    fixVersions: (f.fixVersions ?? []).map((v) => v.name),
    storyPoints: fieldsCfg.story_points ? f[fieldsCfg.story_points] ?? null : null,
    parent: f.parent ? { key: f.parent.key, summary: f.parent.fields?.summary ?? null, type: f.parent.fields?.issuetype?.name ?? null } : fieldsCfg.epic_link && f[fieldsCfg.epic_link] ? { key: f[fieldsCfg.epic_link], summary: null, type: "Epic" } : null,
    description,
    acceptanceCriteria: ac,
    subtasks: (f.subtasks ?? []).map((s) => ({ key: s.key, summary: s.fields?.summary, status: s.fields?.status?.name })),
    links: (f.issuelinks ?? []).map((l) => {
      const other = l.outwardIssue ?? l.inwardIssue;
      return { relation: l.outwardIssue ? l.type?.outward : l.type?.inward, key: other?.key, summary: other?.fields?.summary, status: other?.fields?.status?.name };
    }),
    attachments: (f.attachment ?? []).map((a) => ({ filename: a.filename, mimeType: a.mimeType, size: a.size, url: a.content })),
    figmaLinks: [...new Set((JSON.stringify(f.description ?? "") + JSON.stringify(comments)).match(/https:\/\/(?:www\.)?figma\.com\/(?:design|file|proto)\/[A-Za-z0-9]+[^\s"'\\)\]]*/g) ?? [])],
    extraFields: extra,
    comments: comments.map((c) => ({ author: name(c.author), created: c.created, body: adfToMarkdown(c.body) })),
  };
}

/** Markdown rendering of normaliseIssue() output. */
export function issueToMarkdown(n) {
  const lines = [`# ${n.key}: ${n.summary}`, ""];
  const meta = [
    ["Type", n.type], ["Status", n.status], ["Priority", n.priority], ["Assignee", n.assignee], ["Reporter", n.reporter],
    ["Story points", n.storyPoints], ["Parent/Epic", n.parent ? `${n.parent.key}${n.parent.summary ? ` — ${n.parent.summary}` : ""}` : null],
    ["Labels", n.labels.join(", ")], ["Components", n.components.join(", ")], ["Fix versions", n.fixVersions.join(", ")], ["URL", n.url],
  ].filter(([, v]) => v !== null && v !== undefined && v !== "");
  lines.push(...meta.map(([k, v]) => `- **${k}:** ${v}`), "", "## Description", "", n.description || "_(empty)_", "");
  lines.push(`## Acceptance criteria (source: ${n.acceptanceCriteria.source})`, "");
  if (n.acceptanceCriteria.items.length) lines.push(...n.acceptanceCriteria.items.map((a) => `- **${a.id}:** ${a.text.replace(/\n/g, "\n  ")}`));
  else lines.push("_No acceptance criteria found. Ask the developer / product owner before planning._");
  for (const [k, v] of Object.entries(n.extraFields)) lines.push("", `## ${k}`, "", typeof v === "string" ? v : JSON.stringify(v));
  if (n.figmaLinks.length) lines.push("", "## Figma links found", "", ...n.figmaLinks.map((l) => `- ${l}`));
  if (n.subtasks.length) lines.push("", "## Sub-tasks", "", ...n.subtasks.map((s) => `- ${s.key} [${s.status}] ${s.summary}`));
  if (n.links.length) lines.push("", "## Linked issues", "", ...n.links.map((l) => `- ${l.relation} ${l.key} [${l.status}] ${l.summary}`));
  if (n.attachments.length) lines.push("", "## Attachments", "", ...n.attachments.map((a) => `- ${a.filename} (${a.mimeType}, ${a.size} B)`));
  if (n.comments.length) lines.push("", "## Comments", "", ...n.comments.map((c) => `**${c.author}** (${String(c.created).slice(0, 10)}):\n${c.body}\n`));
  return lines.join("\n").trim() + "\n";
}

/** Plain text → minimal ADF document (for jira_add_comment on API v3). */
export function textToAdf(text) {
  return {
    type: "doc",
    version: 1,
    content: String(text).split(/\n{2,}/).map((p) => ({
      type: "paragraph",
      content: p.split("\n").flatMap((line, i) => (i ? [{ type: "hardBreak" }] : []).concat(line ? [{ type: "text", text: line }] : [])),
    })),
  };
}
