// Minimal Figma REST client driven by aidlc/config.yml.
import { mkdirSync, writeFileSync } from "node:fs";
import { relative } from "node:path";
import { request } from "./http.js";
import { requireKeys, safeJoin, REPO_ROOT } from "./config.js";
import { parseFigmaUrl, simplifyNode, ranked } from "./figma-format.js";
import { normaliseIssueKey } from "./jira-format.js";

/** Accepts a Figma URL or a bare file key (+ optional node id) → { fileKey, nodeId }. */
export function resolveTarget(target, nodeId) {
  const t = String(target ?? "").trim();
  const parsed = /^https?:\/\//.test(t) ? parseFigmaUrl(t) : { fileKey: t, nodeId: null };
  if (!/^[A-Za-z0-9]{10,64}$/.test(parsed.fileKey)) throw new Error(`"${target}" is not a Figma link or file key`);
  return { fileKey: parsed.fileKey, nodeId: nodeId ? String(nodeId).replace(/-/g, ":") : parsed.nodeId };
}

export function createFigmaClient(config, { fetchImpl } = {}) {
  const figma = config.figma ?? {};
  requireKeys(figma, ["access_token"], "Figma");
  const api = `${String(figma.base_url ?? "https://api.figma.com").replace(/\/+$/, "")}/v1`;
  const http = (url, opts = {}) =>
    request(url, {
      ...opts,
      headers: { "X-Figma-Token": figma.access_token, ...(opts.headers ?? {}) },
      timeoutMs: figma.timeout_ms ?? 30000,
      retries: config.http?.retries ?? 2,
      retryBaseMs: config.http?.retry_base_ms ?? 800,
      fetchImpl,
    });
  const allowed = figma.allowed_files ?? [];
  const check = (fileKey) => {
    if (allowed.length && !allowed.includes(fileKey)) throw new Error(`Figma file ${fileKey} is not in figma.allowed_files in aidlc/config.yml`);
  };

  return {
    async me() {
      const me = await http(`${api}/me`);
      return { handle: me.handle, email: me.email ?? null };
    },

    /** Pages and their top-level frames, to pick the right node when the link has none. */
    async outline(fileKey) {
      check(fileKey);
      const file = await http(`${api}/files/${fileKey}?depth=2`);
      return {
        name: file.name,
        lastModified: file.lastModified,
        version: file.version,
        pages: (file.document?.children ?? []).map((p) => ({
          id: p.id,
          name: p.name,
          frames: (p.children ?? []).filter((c) => ["FRAME", "SECTION", "COMPONENT", "COMPONENT_SET"].includes(c.type)).map((c) => ({ id: c.id, name: c.name, type: c.type })),
        })),
      };
    },

    /** Simplified node tree + palette/typography/component summary for one node (or the first page). */
    async design(fileKey, nodeId, depth) {
      check(fileKey);
      const maxDepth = depth ?? figma.max_depth ?? 8;
      let node, styles, components, fileName;
      if (nodeId) {
        const res = await http(`${api}/files/${fileKey}/nodes?ids=${encodeURIComponent(nodeId)}&depth=${maxDepth + 1}`);
        const entry = res.nodes?.[nodeId];
        if (!entry) throw new Error(`Node ${nodeId} not found in file ${fileKey} (check the link's node-id)`);
        ({ document: node, styles = {}, components = {} } = entry);
        fileName = res.name;
      } else {
        const res = await http(`${api}/files/${fileKey}?depth=${Math.min(maxDepth + 1, 4)}`);
        node = res.document?.children?.[0];
        styles = res.styles ?? {};
        components = res.components ?? {};
        fileName = res.name;
      }
      const ctx = { styles, components, maxDepth, maxNodes: figma.max_nodes ?? 600 };
      const tree = simplifyNode(node, ctx);
      return {
        file: fileName,
        fileKey,
        nodeId: node?.id,
        link: `https://www.figma.com/design/${fileKey}/?node-id=${String(node?.id ?? "").replace(/:/g, "-")}`,
        truncated: !!ctx.truncated,
        summary: {
          colors: ranked(ctx.summary.colors),
          typography: ranked(ctx.summary.typography),
          components: ranked(ctx.summary.components),
          namedStyles: Object.entries(ctx.summary.styleNames).map(([n, k]) => `${n} (${k})`),
        },
        tree,
      };
    },

    async stylesAndComponents(fileKey) {
      check(fileKey);
      const [s, c, cs] = await Promise.all([
        http(`${api}/files/${fileKey}/styles`),
        http(`${api}/files/${fileKey}/components`),
        http(`${api}/files/${fileKey}/component_sets`).catch(() => ({ meta: { component_sets: [] } })),
      ]);
      return {
        styles: (s.meta?.styles ?? []).map((x) => ({ name: x.name, type: x.style_type, description: x.description || undefined, nodeId: x.node_id })),
        components: (c.meta?.components ?? []).map((x) => ({ name: x.name, set: x.containing_frame?.containingComponentSet?.name, description: x.description || undefined, nodeId: x.node_id })),
        componentSets: (cs.meta?.component_sets ?? []).map((x) => ({ name: x.name, description: x.description || undefined, nodeId: x.node_id })),
      };
    },

    async variables(fileKey) {
      check(fileKey);
      try {
        const res = await http(`${api}/files/${fileKey}/variables/local`);
        const cols = res.meta?.variableCollections ?? {};
        return Object.values(res.meta?.variables ?? {}).map((v) => ({
          collection: cols[v.variableCollectionId]?.name,
          name: v.name,
          type: v.resolvedType,
          values: Object.fromEntries(
            Object.entries(v.valuesByMode ?? {}).map(([mode, val]) => [
              cols[v.variableCollectionId]?.modes?.find((m) => m.modeId === mode)?.name ?? mode,
              val?.r !== undefined ? `rgba(${[val.r, val.g, val.b].map((n) => Math.round(n * 255)).join(",")},${val.a ?? 1})` : val?.type === "VARIABLE_ALIAS" ? `alias:${val.id}` : val,
            ]),
          ),
        }));
      } catch (e) {
        if (e.status === 403) return { unavailable: "The Variables REST API needs a Figma Enterprise plan and the file_variables:read scope. Use figma_get_styles_and_components instead." };
        throw e;
      }
    },

    async comments(fileKey, nodeId) {
      check(fileKey);
      const res = await http(`${api}/files/${fileKey}/comments`);
      return (res.comments ?? [])
        .filter((c) => !c.resolved_at)
        .filter((c) => !nodeId || c.client_meta?.node_id === nodeId)
        .map((c) => ({ author: c.user?.handle, created: c.created_at?.slice(0, 10), nodeId: c.client_meta?.node_id ?? null, message: c.message }));
    },

    /** Renders nodes and saves them under <artifacts_dir>/<ticket>/design/. Returns repo-relative paths. */
    async exportImages(fileKey, nodeIds, { ticket, format, scale }) {
      check(fileKey);
      const fmt = format ?? figma.images?.format ?? "png";
      const sc = scale ?? figma.images?.scale ?? 2;
      const res = await http(`${api}/images/${fileKey}?ids=${encodeURIComponent(nodeIds.join(","))}&format=${fmt}&scale=${sc}`);
      if (res.err) throw new Error(`Figma could not render: ${res.err}`);
      const key = normaliseIssueKey(ticket);
      const dir = safeJoin(config.project?.artifacts_dir ?? "aidlc-docs", key, "design");
      mkdirSync(dir, { recursive: true });
      const out = [];
      for (const [id, url] of Object.entries(res.images ?? {})) {
        if (!url) {
          out.push({ nodeId: id, error: "nothing to render (empty or invisible node)" });
          continue;
        }
        const img = await request(url, { raw: true, timeoutMs: figma.timeout_ms ?? 30000, fetchImpl });
        const buf = Buffer.from(await img.arrayBuffer());
        const file = safeJoin(dir, `${id.replace(/[^A-Za-z0-9]+/g, "-")}.${fmt}`);
        writeFileSync(file, buf);
        out.push({ nodeId: id, path: relative(REPO_ROOT, file), bytes: buf.length, mimeType: fmt === "svg" ? "image/svg+xml" : fmt === "pdf" ? "application/pdf" : `image/${fmt === "jpg" ? "jpeg" : fmt}`, data: buf });
      }
      return out;
    },
  };
}
