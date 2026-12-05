#!/usr/bin/env node
// AIDLC Figma MCP server (stdio). Connection settings come from aidlc/config.yml → figma.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import YAML from "yaml";
import { loadConfig } from "../lib/config.js";
import { createFigmaClient, resolveTarget } from "../lib/figma-client.js";
import { parseFigmaUrl } from "../lib/figma-format.js";

const server = new McpServer({ name: "aidlc-figma", version: "1.0.0" });

const client = () => createFigmaClient(loadConfig());
const text = (t) => ({ content: [{ type: "text", text: t }] });
const yaml = (o) => text(YAML.stringify(o, { lineWidth: 0 }));
const wrap = (fn) => async (args) => {
  try {
    return await fn(args);
  } catch (e) {
    return { isError: true, content: [{ type: "text", text: `Figma error: ${e?.message ?? e}` }] };
  }
};
const target = z.string().describe("A Figma link (figma.com/design/<key>/...?node-id=1-2) or a bare file key");
const nodeId = z.string().optional().describe("Node id like 12:345 or 12-345; overrides the link's node-id");

server.registerTool(
  "figma_check_connection",
  { title: "Check Figma connection", description: "Verifies the Figma token in aidlc/config.yml by calling /v1/me.", inputSchema: {}, annotations: { readOnlyHint: true } },
  wrap(async () => yaml({ ok: true, ...(await client().me()) })),
);

server.registerTool(
  "figma_parse_link",
  { title: "Parse a Figma link", description: "Extracts the file key and node id from a Figma design/file/proto link. No network call.", inputSchema: { url: z.string() }, annotations: { readOnlyHint: true } },
  wrap(async ({ url }) => yaml(parseFigmaUrl(url))),
);

server.registerTool(
  "figma_get_file_outline",
  {
    title: "Figma file outline",
    description: "Lists the pages and top-level frames of a Figma file. Use it when a link has no node-id, to ask the developer which frames are in scope.",
    inputSchema: { target },
    annotations: { readOnlyHint: true },
  },
  wrap(async ({ target: t }) => yaml(await client().outline(resolveTarget(t).fileKey))),
);

server.registerTool(
  "figma_get_design",
  {
    title: "Read a Figma design",
    description:
      "Reads a frame/component as a compact design spec: node tree with auto-layout (direction, gap, padding, alignment), sizes, " +
      "fills/strokes as hex, radius, effects, text content and text styles, component instances and variants, named styles; plus a " +
      "summary of the palette, typography and components used. Map these onto the design tokens and existing components; never copy raw hex values into code.",
    inputSchema: { target, node_id: nodeId, depth: z.number().int().min(1).max(20).optional().describe("Tree depth (default figma.max_depth)") },
    annotations: { readOnlyHint: true },
  },
  wrap(async ({ target: t, node_id, depth }) => {
    const { fileKey, nodeId: id } = resolveTarget(t, node_id);
    return yaml(await client().design(fileKey, id, depth));
  }),
);

server.registerTool(
  "figma_get_styles_and_components",
  {
    title: "Figma styles and components",
    description: "Lists the published styles (colour, text, effect, grid), components and component sets of a file, with their descriptions (designers often put usage guidelines there).",
    inputSchema: { target },
    annotations: { readOnlyHint: true },
  },
  wrap(async ({ target: t }) => yaml(await client().stylesAndComponents(resolveTarget(t).fileKey))),
);

server.registerTool(
  "figma_get_variables",
  {
    title: "Figma variables (design tokens)",
    description: "Lists local variables (design tokens) with their values per mode, e.g. light/dark. Needs a Figma Enterprise plan; otherwise says so.",
    inputSchema: { target },
    annotations: { readOnlyHint: true },
  },
  wrap(async ({ target: t }) => yaml(await client().variables(resolveTarget(t).fileKey))),
);

server.registerTool(
  "figma_get_comments",
  {
    title: "Figma comments",
    description: "Lists unresolved comments on the file (or only those pinned to node_id). Designers' notes often hold behaviour and edge cases.",
    inputSchema: { target, node_id: nodeId },
    annotations: { readOnlyHint: true },
  },
  wrap(async ({ target: t, node_id }) => {
    const { fileKey, nodeId: id } = resolveTarget(t, node_id);
    return yaml(await client().comments(fileKey, node_id ? id : null));
  }),
);

server.registerTool(
  "figma_export_images",
  {
    title: "Export Figma frames as images",
    description:
      "Renders frames to images, saves them under aidlc-docs/<ticket>/design/ and (for png/jpg) returns them inline so you can look at them. " +
      "Use it to check layout and visual details the node tree does not convey.",
    inputSchema: {
      target,
      ticket: z.string().describe("Jira key the images belong to, e.g. SEED-123"),
      node_ids: z.array(z.string()).max(10).optional().describe("Defaults to the link's node-id"),
      format: z.enum(["png", "jpg", "svg", "pdf"]).optional(),
      scale: z.number().min(0.5).max(4).optional(),
      inline: z.boolean().default(true).describe("Return png/jpg images in the result"),
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  wrap(async ({ target: t, ticket, node_ids, format, scale, inline }) => {
    const { fileKey, nodeId: id } = resolveTarget(t);
    const ids = (node_ids?.length ? node_ids : id ? [id] : []).map((n) => n.replace(/-/g, ":"));
    if (!ids.length) throw new Error("No node to export: pass node_ids or a link with ?node-id=");
    const results = await client().exportImages(fileKey, ids, { ticket, format, scale });
    const content = [{ type: "text", text: YAML.stringify(results.map(({ data, ...r }) => r)) }];
    if (inline) {
      for (const r of results) {
        if (r.data && /image\/(png|jpeg)/.test(r.mimeType) && r.bytes < 4_000_000) content.push({ type: "image", data: r.data.toString("base64"), mimeType: r.mimeType });
      }
    }
    return { content };
  }),
);

await server.connect(new StdioServerTransport());
