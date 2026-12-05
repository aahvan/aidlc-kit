// Minimal Jira REST client driven by aidlc/config.yml.
import { request } from "./http.js";
import { requireKeys } from "./config.js";
import { normaliseIssueKey, normaliseIssue, textToAdf } from "./jira-format.js";

export function createJiraClient(config, { fetchImpl } = {}) {
  const jira = config.jira ?? {};
  requireKeys(jira, ["base_url", "auth.api_token", ...(jira.auth?.type === "bearer" ? [] : ["auth.email"])], "Jira");
  const base = String(jira.base_url).replace(/\/+$/, "");
  const v = String(jira.api_version ?? 3);
  const api = `${base}/rest/api/${v}`;
  const auth =
    jira.auth?.type === "bearer"
      ? `Bearer ${jira.auth.api_token}`
      : `Basic ${Buffer.from(`${jira.auth.email}:${jira.auth.api_token}`).toString("base64")}`;
  const http = (url, opts = {}) =>
    request(url, {
      ...opts,
      headers: { Authorization: auth, ...(opts.headers ?? {}) },
      timeoutMs: jira.timeout_ms ?? 20000,
      retries: config.http?.retries ?? 2,
      retryBaseMs: config.http?.retry_base_ms ?? 800,
      fetchImpl,
    });

  const allowed = (jira.allowed_projects ?? []).map((p) => String(p).toUpperCase());
  const checkProject = (key) => {
    const project = key.split("-")[0];
    if (allowed.length && !allowed.includes(project)) {
      throw new Error(`Project ${project} is not in jira.allowed_projects (${allowed.join(", ")}) in aidlc/config.yml`);
    }
  };

  return {
    async myself() {
      const me = await http(`${api}/myself`);
      return { name: me.displayName ?? me.name, email: me.emailAddress ?? null, site: base, apiVersion: v };
    },

    async getIssue(input) {
      const key = normaliseIssueKey(input);
      checkProject(key);
      const issue = await http(`${api}/issue/${encodeURIComponent(key)}?expand=names&fields=*all`);
      let comments = [];
      if (jira.include?.comments !== false) {
        const max = jira.include?.max_comments ?? 20;
        const res = await http(`${api}/issue/${encodeURIComponent(key)}/comment?maxResults=${max}&orderBy=-created`);
        comments = (res?.comments ?? []).slice(0, max).reverse();
      }
      const n = normaliseIssue(issue, config, comments);
      if (jira.include?.subtasks === false) n.subtasks = [];
      if (jira.include?.linked_issues === false) n.links = [];
      if (jira.include?.attachments === false) n.attachments = [];
      return n;
    },

    async search(jql, maxResults = 20) {
      const fields = "summary,status,issuetype,priority,assignee";
      const url =
        v === "3"
          ? `${api}/search/jql?jql=${encodeURIComponent(jql)}&maxResults=${maxResults}&fields=${fields}`
          : `${api}/search?jql=${encodeURIComponent(jql)}&maxResults=${maxResults}&fields=${fields}`;
      const res = await http(url);
      return (res.issues ?? []).map((i) => ({
        key: i.key,
        summary: i.fields?.summary,
        type: i.fields?.issuetype?.name,
        status: i.fields?.status?.name,
        priority: i.fields?.priority?.name,
        assignee: i.fields?.assignee?.displayName ?? null,
      }));
    },

    async listFields(filter = "") {
      const res = await http(`${api}/field`);
      const f = filter.toLowerCase();
      return res
        .filter((x) => !f || x.name?.toLowerCase().includes(f) || x.id.toLowerCase().includes(f))
        .map((x) => ({ id: x.id, name: x.name, custom: !!x.custom, type: x.schema?.type ?? null }));
    },

    async addComment(input, body) {
      if (jira.allow_write !== true) throw new Error("Writing to Jira is disabled (jira.allow_write: false in aidlc/config.yml)");
      const key = normaliseIssueKey(input);
      checkProject(key);
      const payload = v === "3" ? { body: textToAdf(body) } : { body };
      const res = await http(`${api}/issue/${encodeURIComponent(key)}/comment`, { method: "POST", body: payload });
      return { id: res?.id, key };
    },
  };
}
