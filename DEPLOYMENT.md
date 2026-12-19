# Deploying the AIDLC kit into another project

This guide takes a project from "no AIDLC" to "a developer types `/aidlc PROJ-123` in Copilot
Chat and the six-step flow runs". Allow about 30 minutes, plus the time to adapt the guidelines
to the project.

- [1. What you are deploying](#1-what-you-are-deploying)
- [2. Prerequisites](#2-prerequisites)
- [3. Get the kit](#3-get-the-kit)
- [4. Run the installer](#4-run-the-installer)
- [5. Merge an existing MCP configuration](#5-merge-an-existing-mcp-configuration)
- [6. Configure `aidlc/config.yml`](#6-configure-aidlcconfigyml)
- [7. Sign in to the MCP servers](#7-sign-in-to-the-mcp-servers)
- [8. Verify the connections](#8-verify-the-connections)
- [9. Adapt the guidelines to the project](#9-adapt-the-guidelines-to-the-project)
- [10. Verify in VS Code](#10-verify-in-vs-code)
- [11. First run](#11-first-run)
- [12. Commit and roll out to the team](#12-commit-and-roll-out-to-the-team)
- [13. Copilot coding agent on github.com (optional)](#13-copilot-coding-agent-on-githubcom-optional)
- [14. Upgrading the kit](#14-upgrading-the-kit)
- [15. Uninstalling](#15-uninstalling)
- [16. Troubleshooting](#16-troubleshooting)
- [17. Security notes](#17-security-notes)

---

## 1. What you are deploying

Six GitHub Copilot custom agents, each one step of the AI-Driven Development Lifecycle. Each
step writes one artifact and stops until the developer replies `approve`.

| Step | Agent | Reads | Writes |
|------|-------|-------|--------|
| 1 | `aidlc-requirements` | Jira ticket (Atlassian Rovo MCP Server) | `aidlc-docs/<KEY>/01-requirements.md` |
| 2 | `aidlc-design` | Figma or Zeplin link the developer gives (Figma / Zeplin MCP) | `02-design-spec.md`, `design/*` assets |
| 3 | `aidlc-planner` | 01, 02, the codebase | `03-implementation-plan.md` (asks permission) |
| 4 | `aidlc-developer` | approved plan, guidelines | source code, `04-change-log.md` |
| 5 | `aidlc-tester` | ACs, changed code | tests, `05-test-report.md` |
| 6 | `aidlc-documenter` | 01–05, the code | `documentation/…`, `06-docs-summary.md` |
| — | `aidlc-orchestrator` | `aidlc-state.md` | nothing (shows status, routes) |

Files the installer puts into the target project:

```
<project>/
├── .github/
│   ├── agents/aidlc-*.agent.md          7 agents
│   ├── prompts/aidlc.prompt.md          /aidlc <KEY>
│   ├── prompts/aidlc-status.prompt.md   /aidlc-status <KEY>
│   ├── instructions/aidlc-artifacts.instructions.md
│   └── copilot-instructions.md          AIDLC section appended (created if missing)
├── .vscode/mcp.json                     atlassian + figma + zeplin MCP servers (or mcp.aidlc.json, see §5)
├── aidlc/
│   ├── config.yml                       workflow settings (Jira site, AC field, allowlists, commands)
│   ├── README.md                        day-to-day usage guide
│   ├── guidelines/*.md                  rules the agents follow (adapt these, §9)
│   └── templates/*.md                   artifact templates
├── aidlc-docs/README.md                 per-ticket artifacts go here
├── documentation/README.md, CHANGELOG.md
└── .dockerignore                        + AIDLC folders (only if the file exists)
```

Nothing in `src/`, `package.json` or CI is touched. The kit has no runtime effect on the
application, and it contains no MCP server code: it registers the vendors' own servers.

| Server | Official server | Auth |
|--------|-----------------|------|
| `atlassian` | [Atlassian Rovo MCP Server](https://support.atlassian.com/atlassian-ai-gateway/docs/get-started-with-the-atlassian-remote-mcp-server/), remote: `https://mcp.atlassian.com/v2/mcp` | OAuth 2.1 (browser) |
| `figma` | [Figma MCP server](https://developers.figma.com/docs/figma-mcp-server/), remote: `https://mcp.figma.com/mcp` (desktop alternative: `http://127.0.0.1:3845/mcp`) | OAuth (browser) |
| `zeplin` | [Zeplin MCP server](https://github.com/zeplin/mcp-server): `npx -y @zeplin/mcp-server@latest` | Personal access token |

## 2. Prerequisites

| Need | Version / detail | Check |
|------|------------------|-------|
| Node.js | 20.10 or newer (for the installer, and `npx` for the Zeplin server) | `node -v` |
| VS Code | recent stable, with **GitHub Copilot Chat** | Chat view → the agent picker lists custom agents |
| Copilot plan | one that allows agent mode and MCP servers (Business/Enterprise: an admin must enable the **MCP servers in Copilot** policy) | Chat → Configure Tools shows MCP servers |
| Jira | **Jira Cloud**, read access to the projects. Your Atlassian org admin may need to allow the Rovo MCP Server for the site. Jira Server / Data Center: see §16. | log in to Jira |
| Figma (if used) | an account that can open the design files. A Dev or Full seat on a paid plan is recommended: Starter / View seats get very few MCP calls. | figma.com |
| Zeplin (if used) | an account with access to the projects; a personal access token | app.zeplin.io |
| Network | VS Code can reach `mcp.atlassian.com`, `mcp.figma.com`, `api.zeplin.dev` and the npm registry (for `npx`) | `curl -I https://mcp.atlassian.com` |

## 3. Get the kit

Pick one way:

```bash
# A. Run it from the repository that already has it (no copy needed)
node /path/to/seedup/aidlc-kit/install.js /path/to/target-project

# B. Copy the kit somewhere shared (without node_modules)
rsync -a --exclude node_modules /path/to/seedup/aidlc-kit/ ~/tools/aidlc-kit/

# C. Zip it for another team
cd /path/to/seedup && zip -r aidlc-kit.zip aidlc-kit -x "*/node_modules/*"
```

Optionally confirm the kit is consistent before installing:

```bash
cd aidlc-kit
npm test                      # template checks, no network needed
```

## 4. Run the installer

Start from a clean working tree in the target project, so the installer's changes are easy to review:

```bash
cd /path/to/target-project
git status                    # should be clean
git switch -c chore/aidlc-setup
```

**Preview first.** Nothing is written:

```bash
node ~/tools/aidlc-kit/install.js . --dry-run
```

The output lists the files that would be **created**, **kept** (they already exist),
**merged manually** and **appended to**. Check that nothing important shows up under "Kept"
(for example a `documentation/README.md` you already own: the kit keeps yours, which is
what you want).

**Install:**

```bash
node ~/tools/aidlc-kit/install.js .
```

| Option | When to use |
|--------|-------------|
| `--dry-run` | Always first. |
| `--project-name <name>` | The name in `aidlc/config.yml`. Default: `package.json` name, else the folder name. |
| `--force` | Overwrite existing kit files (upgrades, see §14). **It also overwrites your edited guidelines**, so commit them first. |

The installer is idempotent: running it again creates nothing new and appends nothing twice.

> **Not a Node project?** That's fine. The kit only needs Node to run the installer and the
> Zeplin server (`npx`). The target can be Java, Python, .NET or anything else; just adapt the guidelines (§9)
> and `workflow.commands` (§6).

## 5. Merge an existing MCP configuration

If the project already had a `.vscode/mcp.json`, the installer leaves it untouched and writes
`.vscode/mcp.aidlc.json`. Copy the AIDLC parts into your file:

1. Copy the `zeplin-token` entry in `"inputs"` into your `"inputs"` array.
2. Copy the `"atlassian"`, `"figma"` and `"zeplin"` entries into your `"servers"` object. **Keep
   these server names**: the agents reference their tools as `atlassian/…`, `figma/…` and
   `zeplin/…`. If you already run one of these servers under another name, either rename it or
   update the `tools:` lists in `.github/agents/aidlc-*.agent.md` to match.
3. Delete `.vscode/mcp.aidlc.json`.

Only one design tool in the project? Delete the other server and set `design.tools` in
`aidlc/config.yml` (§6).

If the project ignores `.vscode/` in git, add an exception so the team shares the MCP config:

```gitignore
.vscode/*
!.vscode/mcp.json
```

## 6. Configure `aidlc/config.yml`

This file holds the workflow settings the agents read at the start of each step. It holds no
connection secrets: the MCP servers handle sign-in themselves.

| Setting | Set it to | Notes |
|---------|-----------|-------|
| `project.name` | the project | Set by the installer. |
| `project.artifacts_dir` / `documentation_dir` | keep `aidlc-docs` / `documentation` unless the project already has a docs folder | The agents and templates use these paths. If you change them, search the agents for the old name. |
| `jira.site` | `https://<site>.atlassian.net` | Picks the right `cloudId` when your account sees several sites. |
| `jira.allowed_projects` | e.g. `[PROJ, WEB]` | Recommended. The requirements agent refuses other projects. |
| `jira.fields.acceptance_criteria` | the AC custom field id, or `null` | `null` = ACs are parsed from the description ("Acceptance Criteria" heading or Given/When/Then). See below. |
| `jira.fields.extra` | other custom field ids to include | e.g. `[customfield_10050]` |
| `jira.allow_write` | `false` | `true` lets Step 6 post a completion comment, and only after the developer approves the text. |
| `design.tools` | `[figma]`, `[zeplin]` or both | The design agent accepts links for these tools. |
| `design.figma.allowed_files` | file keys of the product's design files | Recommended. A file key is the part after `/design/` in a Figma link. |
| `design.zeplin.allowed_projects` / `allowed_styleguides` | Zeplin project / styleguide ids | Recommended. The id is the part after `/project/` or `/styleguide/` in a Zeplin link. |
| `workflow.commands.test` / `lint` / `typecheck` | **this project's commands** | e.g. `mvn test`, `pytest`, `dotnet test`, `npm run lint`. The developer and tester agents run these. |
| `workflow.branch_pattern` | your naming convention | The agents only suggest a branch name; they never create one. |

The allowlists are rules the agents follow. The MCP servers themselves can reach anything
your account can, so also rely on account permissions (§17).

**Finding the acceptance-criteria field id:** after §7–8, ask in Copilot Chat:

```
@aidlc-requirements fetch PROJ-123 with getJiraIssue including all fields, and tell me which customfield holds the acceptance criteria
```

Put the `customfield_…` id in `jira.fields.acceptance_criteria`.

## 7. Sign in to the MCP servers

Each developer does this once on their own machine. Open `.vscode/mcp.json` and click **Start**
above each server:

| Server | What happens |
|--------|--------------|
| `atlassian` | VS Code opens the browser → sign in to Atlassian → choose the Jira site → **Accept**. The token stays in VS Code. |
| `figma` | VS Code opens the browser → sign in to Figma → **Allow access**. |
| `zeplin` | VS Code asks for the token. Create it in Zeplin → **Profile → Developer → Personal access tokens**. It is kept in VS Code's secret storage. |

**Figma desktop instead of remote:** in the Figma desktop app open a file, switch to Dev Mode
(Shift+D) and click **Enable desktop MCP server**, then change the `figma` server's `url` to
`http://127.0.0.1:3845/mcp`. The desktop server needs the app running, and `get_comments` is
not available there.

## 8. Verify the connections

1. Command Palette → **MCP: List Servers** → `atlassian`, `figma`, `zeplin` are **Running**.
   If one isn't, choose *Show Output* on it to see the error.
2. In Chat, pick `aidlc-requirements` and ask: `call atlassianUserInfo and getAccessibleAtlassianResources`.
   You should see your user and your Jira site.
3. Pick `aidlc-design` and ask: `call figma whoami` (Figma) or
   `call get_screen for <a Zeplin screen link>` (Zeplin).

The kit has no CLI health check any more: the servers sign in through VS Code, so VS Code is
where to test them.

## 9. Adapt the guidelines to the project

**This is the most important step.** The agents plan, code, test and document exactly as
`aidlc/guidelines/*.md` describe. The shipped files are samples written for a TypeScript web
app using Chakra UI v3 (the Robin design system); leaving them as they are in a different stack produces wrong plans.

| File | Used by | Replace with the project's… |
|------|---------|-----------------------------|
| `aidlc-workflow.md` | all agents | Usually keep as is. Change only to alter gates, ids or artifact names. |
| `coding-standards.md` | planner, developer | language rules, naming table, folder layout, error handling, API/security rules, dependency policy |
| `design-patterns.md` | planner, developer | architecture layers (e.g. controller → service → repository), state management, the patterns to follow and the anti-patterns to flag |
| `ui-ux-guidelines.md` | design, developer, tester | design-token table (Figma intent → token/class), component library and where it lives, responsive breakpoints, a11y bar, required UI states. Delete it for backend-only projects, and have developers answer "no design" at Step 2. |
| `testing-standards.md` | planner, tester | test framework, file naming and location, how to run one file, mocking rules, AC-naming convention |
| `documentation-standards.md` | documenter | docs location and structure, diagram style, index/changelog rules |

Tips:
- Point to **real files** in the project as examples ("follow `src/orders/OrderService.java`").
  The agents copy concrete examples far better than abstract rules.
- Keep each file short and specific; remove rules that don't apply.
- If the project already has a `CONTRIBUTING.md` or an architecture doc, link it from the
  guideline instead of duplicating it.
- Adjust `aidlc/templates/*.md` only if you want different artifact sections.

## 10. Verify in VS Code

1. Reload the window (*Developer: Reload Window*).
2. **MCP servers:** Command Palette → *MCP: List Servers* → `atlassian`, `figma` and `zeplin`
   are **Running**. If not, choose *Show Output* on the server to see the error.
3. **Tools:** Chat view → agent mode → **Configure Tools** → the three servers are listed and
   ticked. Each agent's `tools:` list then narrows them to what that step may call.
4. **Agents:** open the agent picker in Chat → the seven `aidlc-*` agents are listed.
5. **Tool names:** open `.github/agents/aidlc-requirements.agent.md` and `aidlc-design.agent.md`.
   VS Code flags any unknown name in a `tools:` list. Built-in names are GitHub's standard
   ones (`read`, `edit`, `search`, `execute`, `todo`); MCP tools are `<server>/<tool>`. If a
   vendor renamed a tool, or your VS Code build uses older built-in names (`editFiles`,
   `runCommands`, `codebase`…), fix the list.
6. **Smoke test:** §8 step 2.

## 11. First run

Use a small, real ticket with clear acceptance criteria.

1. Copilot Chat → `/aidlc PROJ-123`.
2. **Step 1** creates `aidlc-docs/PROJ-123/01-requirements.md` and `aidlc-state.md`. Read it,
   answer the `Q-n` questions, reply `approve`, then press **"✅ Approved → Step 2"**.
3. **Step 2** asks for the design link. Paste a Figma frame link (with `?node-id=`) or a
   Zeplin screen/component link, or reply `no design`. Review `02-design-spec.md`, especially the token and component mapping, then approve.
4. **Step 3** shows the change table with ⚠ high-impact items and asks for permission.
   You can reply `approve`, `approve, but skip P-3`, or ask for changes.
5. **Step 4** edits code, then runs lint, typecheck and the tests. Review with `git diff`, then approve.
6. **Step 5** writes and runs the tests and shows the AC traceability matrix. A failing AC
   sends you back to Step 4.
7. **Step 6** writes `documentation/<area>/<feature>.md` and updates the index and changelog.
   Approving it closes the ticket in `aidlc-state.md`.

`/aidlc-status PROJ-123` shows where any ticket is. The agents never commit, push or create
branches; you do that when you're ready.

Use what you learn on this first ticket to tighten the guidelines (§9).

## 12. Commit and roll out to the team

**Commit** (everything the installer created, plus your edits):

```
.github/agents/  .github/prompts/  .github/instructions/  .github/copilot-instructions.md
.vscode/mcp.json  aidlc/  aidlc-docs/README.md  documentation/  .gitignore  .dockerignore
```

There are no secrets in these files: OAuth tokens and the Zeplin token stay in each developer's VS Code.

**Per-ticket artifacts** (`aidlc-docs/<KEY>/`): committing them alongside the code change gives
reviewers the requirements, plan and test matrix in the merge request. Recommended. If you'd
rather not, add `aidlc-docs/*/` to `.gitignore` (keep `aidlc-docs/README.md`).

**Each developer then does once:**

```bash
git pull
# then in VS Code: open .vscode/mcp.json, Start atlassian + figma (browser sign-in) and zeplin (own token)
```

Add that to the project README's setup section.

## 13. Copilot coding agent on github.com (optional)

The coding agent on github.com also reads `.github/agents/*.agent.md`. The handoff buttons only
exist in VS Code, so there you start each step yourself. It cannot do an interactive OAuth
sign-in, which matters for the remote servers:

| Server | On the coding agent |
|--------|---------------------|
| `zeplin` | Works: a local server with the token as a secret (below). |
| `atlassian` | Needs Atlassian's API-token authentication for the Rovo MCP Server instead of OAuth (an admin must allow it). Configure it as an `http` server with the `Authorization` header Atlassian's docs give, the token from a `COPILOT_MCP_*` secret. |
| `figma` | The remote server uses OAuth only, so it isn't available. Run Step 2 in VS Code. |

1. Repository → **Settings → Copilot → Coding agent → MCP configuration**, e.g. for Zeplin:

   ```json
   {
     "mcpServers": {
       "zeplin": {
         "type": "local",
         "command": "npx",
         "args": ["-y", "@zeplin/mcp-server@latest"],
         "tools": ["*"],
         "env": { "ZEPLIN_ACCESS_TOKEN": "COPILOT_MCP_ZEPLIN_ACCESS_TOKEN" }
       }
     }
   }
   ```

2. Repository → **Settings → Environments → `copilot`**: add the secret
   `COPILOT_MCP_ZEPLIN_ACCESS_TOKEN` (and the Atlassian one if you set that up).

GitHub's and Atlassian's settings screens change from time to time; check their current MCP
documentation if something doesn't match.

## 14. Upgrading the kit

When the kit is improved:

```bash
git switch -c chore/aidlc-upgrade
node ~/tools/aidlc-kit/install.js . --dry-run      # see what differs
```

- Files you **haven't** customised (agents, templates, `.vscode/mcp.json`): upgrade with `--force`.
- Files you **have** customised (`aidlc/guidelines/*`, `aidlc/config.yml`, maybe agents):
  commit first, run with `--force`, then use `git diff` to restore your edits, or copy only
  the files you want from `aidlc-kit/template/` by hand.
- **Upgrading from a kit with bundled servers** (`aidlc/mcp-servers/`): the installer lists the
  leftovers. Delete `aidlc/mcp-servers/`, `aidlc/env.aidlc.example` and `.env.aidlc`, and the
  `.env.aidlc` / `aidlc/mcp-servers/node_modules/` lines in `.gitignore`. In `.vscode/mcp.json`
  replace the `jira` and `figma` servers and their inputs with the new `atlassian`, `figma` and
  `zeplin` entries. Move `jira.fields.acceptance_criteria` and `allowed_projects` into the new
  `config.yml` layout; the old `jira.base_url` / `auth` / `figma.access_token` settings are gone.

## 15. Uninstalling

```bash
rm -rf .github/agents/aidlc-*.agent.md .github/prompts/aidlc*.prompt.md \
       .github/instructions/aidlc-artifacts.instructions.md aidlc
```

Then by hand:
- remove the block between `<!-- aidlc:start -->` and `<!-- aidlc:end -->` in
  `.github/copilot-instructions.md`;
- remove the `atlassian` / `figma` / `zeplin` servers and the `zeplin-token` input from `.vscode/mcp.json`;
- remove the AIDLC lines from `.dockerignore`;
- keep or delete `aidlc-docs/` and `documentation/`. They hold your project's history.

## 16. Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| A server won't start | VS Code / network / Node | *MCP: List Servers* → the server → *Show Output*. |
| Atlassian: browser sign-in loops or "access denied" | Org admin hasn't allowed the Rovo MCP Server, or no Jira access | Ask the Atlassian admin to allow it for the site; check you can open the ticket in a browser. |
| Atlassian: `401` after it worked before | OAuth session expired | *MCP: List Servers* → `atlassian` → Restart, and sign in again. |
| Ticket not found | Wrong site (`cloudId`) or no access | Set `jira.site`; open the ticket in a browser as the same user. |
| "Project X is not allowed" | `jira.allowed_projects` | Add the project key. |
| ACs show "No acceptance criteria found" | ACs live in a custom field | Find the field (§6) and set `jira.fields.acceptance_criteria`. |
| **Jira Server / Data Center** | The Atlassian Rovo MCP Server supports Jira **Cloud** only | No official Atlassian MCP server covers Data Center. Use your company's approved Data Center MCP server, or the kit's earlier bundled `jira` server (`template/aidlc/mcp-servers` in git history). Then point the `atlassian/…` entries in the agents' `tools:` lists at that server's tools. |
| Figma: "no access" / node not found | Account can't open the file, or stale link | Sign in with the right account; use *Copy link to selection* again. |
| Figma: rate-limit errors | Starter plan or View/Collab seat | Use a Dev or Full seat on a paid plan. |
| Figma desktop server not reachable | App closed or server not enabled | Open Figma desktop → Dev Mode → *Enable desktop MCP server*. |
| Zeplin: `401` | Token revoked or mistyped | Create a new token; *MCP: Reset Cached Inputs*, then restart `zeplin`. |
| Zeplin: `npx` not found / old Node | Node missing in VS Code's PATH | Install Node 20+, restart VS Code. |
| Zeplin: `npx` can't download | Registry blocked | Configure the npm proxy/registry. |
| Agents missing from the picker | Old VS Code / Copilot Chat, or files not in `.github/agents/` | Update VS Code and Copilot Chat; check the path and the `.agent.md` suffix. |
| Agent never calls Jira/Figma/Zeplin tools | Server stopped, tools unticked, or server renamed | Start it; Configure Tools → tick it; keep the names `atlassian` / `figma` / `zeplin`. |
| Warning about unknown tool names in an agent file | Vendor renamed a tool, or your VS Code uses different built-in names | Edit the `tools:` list (§10.5). |
| Tests written by Step 5 fail to load (`import` error) | Project's tests aren't ES modules | Set the project's test convention in `testing-standards.md` (e.g. `.mjs`, or `"type": "module"`). |

## 17. Security notes

- No secrets live in the repository. Atlassian and Figma use OAuth; the Zeplin token sits in
  VS Code secret storage (or a `COPILOT_MCP_*` secret on github.com).
- The agents' `tools:` lists are the main guard: Step 1 has only read tools for Jira, Step 2
  only read tools for Figma/Zeplin, and only Step 6 has one Jira write tool
  (`addOrEditJiraIssueComment`), used only when `jira.allow_write: true` and the developer
  approved the exact text.
- The allowlists in `config.yml` are agent rules, not server-side limits. The servers can
  reach whatever the signed-in account can, so sign in with accounts that have only the access
  the work needs. Atlassian admins can also restrict the Rovo MCP Server per site.
- Zeplin assets are downloaded only into `aidlc-docs/<KEY>/design/`.
- The agents never commit, push, create branches, install packages or run destructive commands.
  The developer agent may run only the commands in `workflow.commands`, and only on files in the approved plan.
- Rotate the Zeplin token like any other credential; revoke OAuth access from your Atlassian /
  Figma account settings when someone leaves.
