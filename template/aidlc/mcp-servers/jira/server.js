#!/usr/bin/env node
// AIDLC Jira MCP server (stdio). Connection settings come from aidlc/config.yml → jira.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { loadConfig } from "../lib/config.js";
import { createJiraClient } from "../lib/jira-client.js";
import { issueToMarkdown } from "../lib/jira-format.js";

const server = new McpServer({ name: "aidlc-jira", version: "1.0.0" });

// Config is read per call so edits to config.yml / env take effect without a restart.
const client = () => createJiraClient(loadConfig());
const text = (t) => ({ content: [{ type: "text", text: t }] });
const json = (o) => text(JSON.stringify(o, null, 2));
const fail = (e) => ({ isError: true, content: [{ type: "text", text: `Jira error: ${e?.message ?? e}` }] });
const wrap = (fn) => async (args) => {
  try {
    return await fn(args);
  } catch (e) {
    return fail(e);
  }
};

server.registerTool(
  "jira_check_connection",
  {
    title: "Check Jira connection",
    description: "Verifies the Jira settings in aidlc/config.yml by calling /myself. Use it first if any other Jira tool fails.",
    inputSchema: {},
    annotations: { readOnlyHint: true },
  },
  wrap(async () => json({ ok: true, ...(await client().myself()) })),
);

server.registerTool(
  "jira_get_issue",
  {
    title: "Read a Jira ticket",
    description:
      "Reads a Jira issue for requirement analysis: summary, type, status, description (as Markdown), acceptance criteria " +
      "(numbered AC-1..n, from the configured AC field or parsed from the description), parent/epic, sub-tasks, linked issues, " +
      "attachments, Figma links found in the ticket, and recent comments.",
    inputSchema: {
      issue_key: z.string().describe("Issue key like SEED-123, or a Jira browse URL"),
      format: z.enum(["markdown", "json"]).default("markdown").describe("markdown for reading, json for structured processing"),
    },
    annotations: { readOnlyHint: true },
  },
  wrap(async ({ issue_key, format }) => {
    const issue = await client().getIssue(issue_key);
    return format === "json" ? json(issue) : text(issueToMarkdown(issue));
  }),
);

server.registerTool(
  "jira_search",
  {
    title: "Search Jira (JQL)",
    description: "Runs a JQL query and returns key, summary, type, status, priority and assignee. Use it to find related or duplicate tickets.",
    inputSchema: {
      jql: z.string().describe('e.g. project = SEED AND text ~ "pricing" ORDER BY updated DESC'),
      max_results: z.number().int().min(1).max(50).default(20),
    },
    annotations: { readOnlyHint: true },
  },
  wrap(async ({ jql, max_results }) => json(await client().search(jql, max_results))),
);

server.registerTool(
  "jira_list_fields",
  {
    title: "List Jira fields",
    description: "Lists field ids and names (e.g. to find the acceptance-criteria custom field id for aidlc/config.yml).",
    inputSchema: { filter: z.string().default("").describe("Case-insensitive name/id filter, e.g. 'acceptance'") },
    annotations: { readOnlyHint: true },
  },
  wrap(async ({ filter }) => json(await client().listFields(filter))),
);

server.registerTool(
  "jira_add_comment",
  {
    title: "Comment on a Jira ticket",
    description:
      "Adds a plain-text comment to an issue. Only works when jira.allow_write is true in aidlc/config.yml. " +
      "Never call it without the developer's explicit approval of the exact text.",
    inputSchema: { issue_key: z.string(), body: z.string().min(1).max(20000) },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  wrap(async ({ issue_key, body }) => json(await client().addComment(issue_key, body))),
);

await server.connect(new StdioServerTransport());
