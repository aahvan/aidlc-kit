# AIDLC — AI-Driven Development Lifecycle on GitHub Copilot

Six GitHub Copilot custom agents take a Jira ticket from requirements to documented, tested
code. **The developer approves every step before the next one starts.**

| Step | Agent (`.github/agents/`) | Does | Tools |
|------|---------------------------|------|-------|
| 1 | `aidlc-requirements` | Reads the Jira ticket, analyses requirements and ACs | Jira MCP |
| 2 | `aidlc-design` | Asks for the Figma link, reads the design and guidelines, maps them to tokens/components | Figma MCP |
| 3 | `aidlc-planner` | Plans file-by-file changes, highlights risks, **asks permission** | read-only |
| 4 | `aidlc-developer` | Implements the approved plan per `guidelines/`, lints, type-checks | edit, terminal |
| 5 | `aidlc-tester` | Writes unit tests per AC, runs them, builds the traceability matrix | edit, terminal |
| 6 | `aidlc-documenter` | Writes technical docs in `documentation/` | edit |
| — | `aidlc-orchestrator` | Shows status, routes to the next step | read-only |

Workflow rules, gates and ids: [guidelines/aidlc-workflow.md](guidelines/aidlc-workflow.md).

## Layout

```
.github/agents/*.agent.md        the 7 agents (handoff buttons chain the steps)
.github/prompts/aidlc*.prompt.md /aidlc <KEY>, /aidlc-status <KEY>
.vscode/mcp.json                 registers the jira + figma MCP servers
aidlc/config.yml                 ALL connection + workflow settings (secrets via ${ENV})
aidlc/mcp-servers/               Jira + Figma MCP servers (Node, stdio) + tests + doctor
aidlc/guidelines/*.md            coding, design patterns, UI/UX, testing, docs rules (samples)
aidlc/templates/*.md             artifact templates for each step
aidlc-docs/<KEY>/                per-ticket artifacts written by the agents
documentation/                   long-lived technical documentation (Step 6)
```

## Setup (once)

1. **VS Code** with GitHub Copilot Chat, a version that supports custom agents (`.agent.md`) and MCP.
2. Install the MCP servers' dependencies:
   ```bash
   npm --prefix aidlc/mcp-servers install
   ```
3. **Configure** `aidlc/config.yml` (non-secret settings: Jira API version, AC custom field,
   allowed projects/files, limits). Secrets stay out of it.
4. **Credentials** — either:
   - let VS Code prompt for them: open `.vscode/mcp.json`, click **Start** on `jira` and `figma`
     (values are stored in VS Code's secret storage), or
   - `cp aidlc/env.aidlc.example .env.aidlc` and fill it in (gitignored).

   | Variable | Where to get it |
   |----------|-----------------|
   | `JIRA_BASE_URL`, `JIRA_EMAIL` | your Jira site / account |
   | `JIRA_API_TOKEN` | https://id.atlassian.com/manage-profile/security/api-tokens (Cloud) or a PAT (Data Center, set `JIRA_AUTH_TYPE=bearer`, `JIRA_API_VERSION=2`) |
   | `FIGMA_ACCESS_TOKEN` | Figma → Settings → Security → Personal access tokens (read scopes) |

5. Check both connections:
   ```bash
   npm --prefix aidlc/mcp-servers run doctor
   ```
6. Find your acceptance-criteria field (if ACs aren't in the description): in Copilot Chat ask
   `@aidlc-requirements use jira_list_fields with filter "acceptance"`, then set
   `JIRA_AC_FIELD` / `jira.fields.acceptance_criteria`.

## Use

1. Copilot Chat → `/aidlc SEED-123` (or pick **aidlc-requirements** in the agent picker and type the key).
2. Review `aidlc-docs/SEED-123/01-requirements.md`, answer questions, reply `approve`.
3. Press the handoff button **"✅ Approved → Step 2"**; paste the Figma link when asked. Approve.
4. Step 3 shows the change table — approve, approve with exclusions, or ask for changes.
5. Steps 4–6 run the same way. `/aidlc-status SEED-123` shows where a ticket is at any time.

Nothing is committed, pushed or posted to Jira by the agents unless you ask for that action.

## MCP tools

**jira** — `jira_check_connection`, `jira_get_issue` (Markdown with numbered ACs, links,
sub-tasks, comments, Figma links), `jira_search` (JQL), `jira_list_fields`,
`jira_add_comment` (only when `jira.allow_write: true`).

**figma** — `figma_check_connection`, `figma_parse_link`, `figma_get_file_outline`,
`figma_get_design` (compact node tree: auto-layout, colours, typography, components, plus a
palette/type summary), `figma_get_styles_and_components`, `figma_get_variables` (Enterprise),
`figma_get_comments`, `figma_export_images` (saves to `aidlc-docs/<KEY>/design/` and shows them inline).

The servers read `aidlc/config.yml` on every call, so config changes apply without a restart.

## Customise

- **Rules:** edit `aidlc/guidelines/*.md` — the agents read them every run.
- **Artifacts:** edit `aidlc/templates/*.md`.
- **Gates / commands:** `workflow` in `aidlc/config.yml`.
- **Agent tools:** the `tools:` list in each agent's front matter. If your VS Code build names
  built-in tools differently (`editFiles`, `runCommands`, `codebase`…), adjust them there; the
  Configure Tools picker in Chat shows the valid names.

## Test the MCP servers

```bash
npm --prefix aidlc/mcp-servers test
```

## Other Copilot surfaces

- **Copilot coding agent (github.com):** the same `.github/agents/*.agent.md` files are picked up;
  add the two MCP servers in the repository's *Settings → Copilot → Coding agent → MCP configuration*
  and the secrets as `COPILOT_MCP_*` environment secrets. Handoff buttons are VS Code only, so
  there you run each agent in turn.
- **Any other MCP client:** run `node aidlc/mcp-servers/jira/server.js` / `figma/server.js` over stdio.
