// Turns Figma REST responses into a compact design spec the agents can map onto code.

/**
 * Parses a Figma link:
 *   https://www.figma.com/design/<key>/<name>?node-id=12-345
 *   https://www.figma.com/file/<key>/<name>?node-id=12%3A345
 *   https://www.figma.com/proto/<key>/<name>?node-id=...
 *   https://www.figma.com/design/<key>/branch/<branchKey>/<name>
 */
export function parseFigmaUrl(input) {
  let u;
  try {
    u = new URL(String(input).trim());
  } catch {
    throw new Error(`"${input}" is not a URL`);
  }
  if (!/(^|\.)figma\.com$/.test(u.hostname)) throw new Error(`"${input}" is not a figma.com link`);
  const parts = u.pathname.split("/").filter(Boolean);
  const kind = parts[0];
  if (!["design", "file", "proto", "board"].includes(kind) || !parts[1]) throw new Error(`Unrecognised Figma link: ${input}`);
  let fileKey = parts[1];
  const b = parts.indexOf("branch");
  if (b !== -1 && parts[b + 1]) fileKey = parts[b + 1];
  const rawNode = u.searchParams.get("node-id") ?? u.searchParams.get("starting-point-node-id");
  const nodeId = rawNode ? decodeURIComponent(rawNode).replace(/-/g, ":") : null;
  return { fileKey, nodeId, kind, name: parts[b !== -1 ? b + 2 : 2] ? decodeURIComponent(parts[b !== -1 ? b + 2 : 2]) : null };
}

const to255 = (x) => Math.round((x ?? 0) * 255);
export function colorToHex({ r, g, b, a = 1 } = {}, opacity = 1) {
  const hex = "#" + [r, g, b].map((v) => to255(v).toString(16).padStart(2, "0")).join("");
  const alpha = Math.round(a * opacity * 100) / 100;
  return alpha < 1 ? `${hex} @${alpha}` : hex;
}

function paint(p) {
  if (p.visible === false) return null;
  if (p.type === "SOLID") return colorToHex(p.color, p.opacity ?? 1);
  if (p.type?.startsWith("GRADIENT")) return `${p.type.toLowerCase()}(${(p.gradientStops ?? []).map((s) => colorToHex(s.color)).join(", ")})`;
  if (p.type === "IMAGE") return `image(${p.scaleMode ?? "FILL"})`;
  return p.type?.toLowerCase() ?? null;
}

const round = (n) => (typeof n === "number" ? Math.round(n * 100) / 100 : n);

function layoutOf(n) {
  if (!n.layoutMode || n.layoutMode === "NONE") return undefined;
  const pad = [n.paddingTop, n.paddingRight, n.paddingBottom, n.paddingLeft].map((v) => v ?? 0);
  return {
    direction: n.layoutMode === "HORIZONTAL" ? "row" : n.layoutMode === "VERTICAL" ? "column" : n.layoutMode.toLowerCase(),
    gap: n.itemSpacing ?? 0,
    padding: pad.every((v) => v === pad[0]) ? pad[0] : pad.join(" "),
    justify: n.primaryAxisAlignItems?.toLowerCase(),
    align: n.counterAxisAlignItems?.toLowerCase(),
    wrap: n.layoutWrap === "WRAP" || undefined,
  };
}

function textStyleOf(s) {
  if (!s) return undefined;
  return {
    font: s.fontFamily,
    weight: s.fontWeight,
    size: s.fontSize,
    lineHeight: s.lineHeightPx ? round(s.lineHeightPx) : undefined,
    letterSpacing: s.letterSpacing ? round(s.letterSpacing) : undefined,
    align: s.textAlignHorizontal && s.textAlignHorizontal !== "LEFT" ? s.textAlignHorizontal.toLowerCase() : undefined,
    case: s.textCase && s.textCase !== "ORIGINAL" ? s.textCase.toLowerCase() : undefined,
  };
}

const strip = (o) => {
  if (!o || typeof o !== "object") return o;
  for (const k of Object.keys(o)) if (o[k] === undefined || (Array.isArray(o[k]) && !o[k].length)) delete o[k];
  return o;
};

/**
 * Simplifies a Figma node tree.
 * @param node      Figma node (document of /nodes response)
 * @param ctx       { styles: {id:{name,styleType}}, components: {id:{name}}, maxDepth, maxNodes }
 * Collects palette, typography and components into ctx.summary.
 */
export function simplifyNode(node, ctx, depth = 0) {
  ctx.count = (ctx.count ?? 0) + 1;
  ctx.summary ??= { colors: {}, typography: {}, components: {}, styleNames: {} };
  if (node.visible === false) return null;

  const fills = (node.fills ?? []).map(paint).filter(Boolean);
  const strokes = (node.strokes ?? []).map(paint).filter(Boolean);
  const styleRefs = {};
  for (const [kind, id] of Object.entries(node.styles ?? {})) {
    const nm = ctx.styles?.[id]?.name;
    if (nm) {
      styleRefs[kind] = nm;
      ctx.summary.styleNames[nm] = kind;
    }
  }
  for (const c of fills) if (c.startsWith("#")) ctx.summary.colors[c] = (ctx.summary.colors[c] ?? 0) + 1;
  const text = node.type === "TEXT" ? textStyleOf(node.style) : undefined;
  if (text) {
    const key = `${text.font} ${text.weight} ${text.size}/${text.lineHeight ?? "auto"}`;
    ctx.summary.typography[key] = (ctx.summary.typography[key] ?? 0) + 1;
  }
  let component;
  if (node.type === "INSTANCE" && node.componentId) {
    component = ctx.components?.[node.componentId]?.name ?? node.componentId;
    ctx.summary.components[component] = (ctx.summary.components[component] ?? 0) + 1;
  }

  const box = node.absoluteBoundingBox;
  const out = strip({
    id: node.id,
    name: node.name,
    type: node.type,
    component,
    variant: node.componentProperties
      ? Object.fromEntries(Object.entries(node.componentProperties).map(([k, v]) => [k.replace(/#\d+:\d+$/, ""), v.value]))
      : undefined,
    size: box ? `${round(box.width)}x${round(box.height)}` : undefined,
    sizing: node.layoutSizingHorizontal ? `${node.layoutSizingHorizontal.toLowerCase()}/${node.layoutSizingVertical?.toLowerCase()}` : undefined,
    layout: layoutOf(node) && strip(layoutOf(node)),
    fills: fills.length ? fills : undefined,
    strokes: strokes.length ? `${strokes.join(", ")} ${node.strokeWeight ?? 1}px` : undefined,
    radius: node.cornerRadius ?? (node.rectangleCornerRadii ? node.rectangleCornerRadii.join(" ") : undefined),
    opacity: node.opacity !== undefined && node.opacity < 1 ? round(node.opacity) : undefined,
    effects: (node.effects ?? []).filter((e) => e.visible !== false).map((e) => `${e.type.toLowerCase()}${e.radius ? ` blur ${e.radius}` : ""}${e.offset ? ` ${e.offset.x},${e.offset.y}` : ""}${e.color ? ` ${colorToHex(e.color)}` : ""}`),
    styles: Object.keys(styleRefs).length ? styleRefs : undefined,
    text: node.type === "TEXT" ? node.characters : undefined,
    textStyle: text && strip(text),
  });

  if (node.children?.length) {
    if (depth >= (ctx.maxDepth ?? 8)) {
      out.children = `… ${node.children.length} children (depth limit; call figma_get_design on node ${node.id})`;
    } else {
      const kids = [];
      for (const child of node.children) {
        if (ctx.count >= (ctx.maxNodes ?? 600)) {
          ctx.truncated = true;
          break;
        }
        const s = simplifyNode(child, ctx, depth + 1);
        if (s) kids.push(s);
      }
      if (kids.length) out.children = kids;
    }
  }
  return out;
}

/** Sorts a {key: count} map into an array of "key (×n)" strings, most used first. */
export function ranked(map, limit = 40) {
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([k, n]) => `${k} (×${n})`);
}
