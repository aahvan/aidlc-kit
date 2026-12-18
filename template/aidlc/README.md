# AIDLC — AI-Driven Development Lifecycle on GitHub Copilot

Six GitHub Copilot custom agents take a Jira ticket from requirements to documented, tested
code. **The developer approves every step before the next one starts.**

| Step | Agent (`.github/agents/`) | Does | Tools |
|------|---------------------------|------|-------|
| 1 | `aidlc-requirements` | Reads the Jira ticket, analyses requirements and ACs | Atlassian MCP (read) |
| 2 | `aidlc-design` | Asks for the Figma or Zeplin link, reads the design and guidelines, maps them to tokens/components | Figma MCP, Zeplin MCP |
| 3 | `aidlc-planner` | Plans file-by-file changes, highlights risks, **asks permission** | read-only |
| 4 | `aidlc-developer` | Implements the approved plan per `guidelines/`, lints, type-checks | edit, terminal |
| 5 | `aidlc-tester` | Writes unit tests per AC, runs them, builds the traceability matrix | edit, terminal |
| 6 | `aidlc-documenter` | Writes technical docs in `documentation/` | edit (+ one approved Jira comment) |
| — | `aidlc-orchestrator` | Shows status, routes to the next step | read-only |

Workflow rules, gates and ids: [guidelines/aidlc-workflow.md](guidelines/aidlc-workflow.md).

## Layout

```
.github/agents/*.agent.md        the 7 agents (handoff buttons chain the steps)
.github/prompts/aidlc*.prompt.md /aidlc <KEY>, /aidlc-status <KEY>
.vscode/mcp.json                 registers the atlassian, figma and zeplin MCP servers
aidlc/config.yml                 workflow settings: Jira site, AC field, allowlists, commands
aidlc/guidelines/*.md            coding, design patterns, UI/UX, testing, docs rules (samples)
aidlc/templates/*.md             artifact templates for each step
aidlc-docs/<KEY>/                per-ticket artifacts written by the agents
documentation/                   long-lived technical documentation (Step 6)
```

## MCP servers

The kit uses the vendors' own MCP servers only. Nothing to build or `npm install`.

| Server (`.vscode/mcp.json`) | What it is | Sign-in |
|-----------------------------|------------|---------|
| `atlassian` | [Atlassian Rovo MCP Server](https://support.atlassian.com/atlassian-ai-gateway/docs/get-started-with-the-atlassian-remote-mcp-server/), remote, `https://mcp.atlassian.com/v2/mcp` | OAuth 2.1 in the browser on first **Start**. Jira **Cloud** only. |
| `figma` | [Figma MCP server](https://developers.figma.com/docs/figma-mcp-server/), remote, `https://mcp.figma.com/mcp` | OAuth in the browser on first **Start**. Or use the desktop server `http://127.0.0.1:3845/mcp` (Figma desktop → Dev Mode → *Enable desktop MCP server*; needs a Dev or Full seat). |
| `zeplin` | [Zeplin MCP server](https://github.com/zeplin/mcp-server), `npx -y @zeplin/mcp-server@latest` (Node 20+) | Personal access token (Zeplin → Profile → Developer → *Personal access tokens*); VS Code asks once and keeps it in secret storage. |

Use only Figma or only Zeplin? Delete the other server from `.vscode/mcp.json` and set
`design.tools` in `aidlc/config.yml`.

### Tools the agents may call

Each agent's `tools:` list allows only these, so Step 1 cannot write to Jira and Step 2 cannot
change designs.

- **atlassian** — `getAccessibleAtlassianResources` (gives the `cloudId` every call needs),
  `atlassianUserInfo`, `getJiraIssue`, `searchJiraIssuesUsingJql`; Step 6 only:
  `addOrEditJiraIssueComment` (only when `jira.allow_write: true` and you approved the text).
- **figma** — `get_design_context`, `get_metadata`, `get_screenshot`, `get_variable_defs`,
  `get_code_connect_map`, `get_comments`, `whoami`.
- **zeplin** — `get_screen`, `get_component`, `get_design_tokens`, `download_layer_asset`
  (only into `aidlc-docs/<KEY>/design/`).

## Setup (once per developer)

1. **VS Code** with GitHub Copilot Chat, a version that supports custom agents (`.agent.md`) and MCP.
   Node 20+ for the Zeplin server.
2. Open `.vscode/mcp.json` and click **Start** on each server:
   - `atlassian` → browser opens → sign in → allow access to your Jira site;
   - `figma` → browser opens → sign in → allow access;
   - `zeplin` → paste your personal access token.
3. **Configure** `aidlc/config.yml` (once per project): `jira.site`, the AC custom field,
   allowed projects/files, `design.tools`, `workflow.commands`.
4. **Check:** Command Palette → *MCP: List Servers* → all three **Running**. Then in Chat pick
   `aidlc-requirements` and ask *"call atlassianUserInfo"*.
5. Find your acceptance-criteria field (if ACs aren't in the description): open a ticket in
   Jira, or ask `@aidlc-requirements` to fetch one ticket with all fields and look for the AC
   text, then set `jira.fields.acceptance_criteria` to that `customfield_…` id.

## Use

1. Copilot Chat → `/aidlc SEED-123` (or pick **aidlc-requirements** in the agent picker and type the key).
2. Review `aidlc-docs/SEED-123/01-requirements.md`, answer questions, reply `approve`.
3. Press the handoff button **"✅ Approved → Step 2"**; paste the Figma or Zeplin link when asked. Approve.
4. Step 3 shows the change table — approve, approve with exclusions, or ask for changes.
5. Steps 4–6 run the same way. `/aidlc-status SEED-123` shows where a ticket is at any time.

Nothing is committed, pushed or posted to Jira by the agents unless you ask for that action.

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Agent never calls Jira / Figma / Zeplin | *MCP: List Servers* → start the server; Chat → Configure Tools → tick it. Keep the names `atlassian`, `figma`, `zeplin`. |
| Atlassian: 401 / "no accessible resources" | Restart the server and sign in again; your Atlassian admin may need to allow the Rovo MCP Server for the site. |
| Jira Server / Data Center | The Atlassian Rovo MCP Server supports Jira Cloud only. See the kit's DEPLOYMENT.md. |
| Figma: "no access" / node not found | Sign in with an account that can open the file; copy a fresh *Copy link to selection*. |
| Figma: rate limited | Starter-plan / View-seat accounts get few calls per month; use a Dev or Full seat. |
| Zeplin: 401 | Create a new personal access token; *MCP: Reset Cached Inputs*, then restart `zeplin`. |
| Zeplin: `npx` not found | Install Node 20+ and restart VS Code. |
| Unknown tool name warnings in an agent file | The vendor renamed a tool: update the agent's `tools:` list (Configure Tools shows the current names). |

## Customise

- **Rules:** edit `aidlc/guidelines/*.md` — the agents read them every run.
- **Artifacts:** edit `aidlc/templates/*.md`.
- **Gates / commands:** `workflow` in `aidlc/config.yml`.
- **Agent tools:** the `tools:` list in each agent's front matter. If your VS Code build names
  built-in tools differently (`editFiles`, `runCommands`, `codebase`…), adjust them there; the
  Configure Tools picker in Chat shows the valid names.

## Other Copilot surfaces

- **Copilot coding agent (github.com):** the same `.github/agents/*.agent.md` files are picked up,
  but it cannot do an interactive OAuth sign-in. Zeplin works there (token as a `COPILOT_MCP_*`
  secret); see the kit's DEPLOYMENT.md for Atlassian and Figma. Handoff buttons are VS Code only.
- **Any other MCP client:** add the same three servers (URLs / command above).
