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
- [7. Set up credentials](#7-set-up-credentials)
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
| 1 | `aidlc-requirements` | Jira ticket (Jira MCP) | `aidlc-docs/<KEY>/01-requirements.md` |
| 2 | `aidlc-design` | Figma link the developer gives (Figma MCP) | `02-design-spec.md`, `design/*.png` |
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
├── .vscode/mcp.json                     jira + figma MCP servers (or mcp.aidlc.json, see §5)
├── aidlc/
│   ├── config.yml                       all connection + workflow settings
│   ├── env.aidlc.example                template for local secrets
│   ├── README.md                        day-to-day usage guide
│   ├── guidelines/*.md                  rules the agents follow (adapt these, §9)
│   ├── templates/*.md                   artifact templates
│   └── mcp-servers/                     Jira + Figma MCP servers (Node, ES-module .js)
├── aidlc-docs/README.md                 per-ticket artifacts go here
├── documentation/README.md, CHANGELOG.md
├── .gitignore                           + .env.aidlc, aidlc/mcp-servers/node_modules/
└── .dockerignore                        + AIDLC folders (only if the file exists)
```

Nothing in `src/`, `package.json` or CI is touched. The kit has no runtime effect on the
application.

## 2. Prerequisites

| Need | Version / detail | Check |
|------|------------------|-------|
| Node.js | 20.10 or newer (for the installer and the MCP servers) | `node -v` |
| npm | any recent | `npm -v` |
| VS Code | recent stable, with **GitHub Copilot Chat** | Chat view → the agent picker lists custom agents |
| Copilot plan | one that allows agent mode and MCP servers (Business/Enterprise: an admin must enable the **MCP servers in Copilot** policy) | Chat → Configure Tools shows MCP servers |
| Jira | Cloud (API token) or Server/Data Center (personal access token), with read access to the projects | log in to Jira |
| Figma | an account that can open the design files; a personal access token | figma.com → Settings → Security |
| Network | the machine running VS Code can reach the Jira site and `api.figma.com` | `curl -I https://api.figma.com` |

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

Optionally confirm the kit is healthy before installing:

```bash
cd aidlc-kit
npm --prefix template/aidlc/mcp-servers install
npm test                      # 20 tests, no network needed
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
| `--skip-install` | No network / you'll run `npm --prefix aidlc/mcp-servers install` later. |
| `--force` | Overwrite existing kit files (upgrades, see §14). **It also overwrites your edited guidelines**, so commit them first. |

The installer is idempotent: running it again creates nothing new and appends nothing twice.

> **Not a Node project?** That's fine. The kit only needs Node to run the installer and the
> MCP servers. The target can be Java, Python, .NET or anything else; just adapt the guidelines (§9)
> and `workflow.commands` (§6).

## 5. Merge an existing MCP configuration

If the project already had a `.vscode/mcp.json`, the installer leaves it untouched and writes
`.vscode/mcp.aidlc.json`. Copy the AIDLC parts into your file:

1. Copy the four entries in `"inputs"` (`jira-base-url`, `jira-email`, `jira-api-token`,
   `figma-token`) into your `"inputs"` array. Skip any ids you already have.
2. Copy the `"jira"` and `"figma"` entries into your `"servers"` object. **Keep these server
   names**: the agents reference their tools as `jira/*` and `figma/*`. If you must rename
   them, update the `tools:` lists in `.github/agents/aidlc-*.agent.md` to match.
3. Delete `.vscode/mcp.aidlc.json`.

If the project ignores `.vscode/` in git, add an exception so the team shares the MCP config:

```gitignore
.vscode/*
!.vscode/mcp.json
```

## 6. Configure `aidlc/config.yml`

This file holds every connection and workflow setting. Secrets are never written in it. Values
like `${JIRA_API_TOKEN}` are read from the environment, and `${VAR:-default}` supplies a default.

| Setting | Set it to | Notes |
|---------|-----------|-------|
| `project.name` | the project | Set by the installer. |
| `project.artifacts_dir` / `documentation_dir` | keep `aidlc-docs` / `documentation` unless the project already has a docs folder | The agents and templates use these paths. If you change them, search the agents for the old name. |
| `jira.api_version` | `3` Jira Cloud · `2` Server/Data Center | Or env `JIRA_API_VERSION`. |
| `jira.auth.type` | `basic` Cloud (email + API token) · `bearer` Data Center PAT | Or env `JIRA_AUTH_TYPE`. |
| `jira.allowed_projects` | e.g. `[PROJ, WEB]` | Recommended: the agents can read only these projects. |
| `jira.fields.acceptance_criteria` | the AC custom field id, or `null` | `null` = ACs are parsed from the description ("Acceptance Criteria" heading or Given/When/Then). See below. |
| `jira.fields.story_points` / `epic_link` | your site's field ids | Defaults are the common Cloud ids. |
| `jira.fields.extra` | other custom field ids to include | e.g. `[customfield_10050]` |
| `jira.allow_write` | `false` | `true` lets Step 6 post a completion comment, and only after the developer approves the text. |
| `figma.allowed_files` | file keys of the product's design files | Recommended. A file key is the part after `/design/` in a Figma link. |
| `figma.max_depth` / `max_nodes` | `8` / `600` | Lower them if very large frames make responses slow. |
| `workflow.commands.test` / `lint` / `typecheck` | **this project's commands** | e.g. `mvn test`, `pytest`, `dotnet test`, `npm run lint`. The developer and tester agents run these. |
| `workflow.branch_pattern` | your naming convention | The agents only suggest a branch name; they never create one. |

**Finding the acceptance-criteria field id:** after §7–8, ask in Copilot Chat:

```
@aidlc-requirements call jira_list_fields with filter "acceptance"
```

Put the `customfield_…` id in `config.yml` or in `JIRA_AC_FIELD`.

## 7. Set up credentials

### Create the tokens

| Token | How | Scopes / permissions |
|-------|-----|----------------------|
| Jira Cloud API token | https://id.atlassian.com/manage-profile/security/api-tokens → *Create API token* | Same access as your Jira user; use an account that can read the projects. |
| Jira Data Center PAT | Jira → profile → *Personal Access Tokens* → *Create token* | Read access to the projects. Set `JIRA_AUTH_TYPE=bearer`, `JIRA_API_VERSION=2`. |
| Figma PAT | Figma → Settings → Security → *Personal access tokens* → *Generate new token* | `file_content:read`, `file_comments:read`, `library_content:read` (add `file_variables:read` on Enterprise). |

### Give them to the servers: choose one

**Option A: VS Code prompts (recommended for developers).**
Open `.vscode/mcp.json` and click **Start** above `jira` and `figma`. VS Code asks for the
Jira URL, email, API token and Figma token once, then keeps them in its secret storage. Each
developer does this on their own machine.

**Option B: `.env.aidlc` file (CLI, other MCP clients, Data Center settings).**

```bash
cp aidlc/env.aidlc.example .env.aidlc     # at the project root; it's gitignored
# edit .env.aidlc
```

Both can be combined: a value VS Code passes in wins, and an empty value falls back to
`.env.aidlc`. Use `.env.aidlc` for the non-secret extras (`JIRA_API_VERSION`,
`JIRA_AUTH_TYPE`, `JIRA_AC_FIELD`). On Data Center, leave the email prompt empty.

## 8. Verify the connections

```bash
npm --prefix aidlc/mcp-servers run doctor
```

Expected:

```
Config: /path/to/project/aidlc/config.yml
✔ Jira: {"name":"Jane Dev","email":"jane@company.com","site":"https://company.atlassian.net","apiVersion":"3"}
✔ Figma: {"handle":"Jane Dev","email":"jane@company.com"}
```

The doctor reads `.env.aidlc` and your shell environment. It can't see the values you typed
into VS Code prompts, so if you only use Option A, check from VS Code instead (§10).

Also run the servers' unit tests in the project once:

```bash
npm --prefix aidlc/mcp-servers test        # expect: pass 20, fail 0
```

## 9. Adapt the guidelines to the project

**This is the most important step.** The agents plan, code, test and document exactly as
`aidlc/guidelines/*.md` describe. The shipped files are samples written for a Next.js + Redux +
Tailwind app; leaving them as they are in a different stack produces wrong plans.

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
2. **MCP servers:** Command Palette → *MCP: List Servers* → `jira` and `figma` are **Running**.
   If not, choose *Show Output* on the server to see the error.
3. **Tools:** Chat view → agent mode → **Configure Tools** → under `jira` and `figma`, the tools
   are listed and ticked (5 Jira tools, 8 Figma tools).
4. **Agents:** open the agent picker in Chat → the seven `aidlc-*` agents are listed.
5. **Tool names:** open an agent file such as `.github/agents/aidlc-developer.agent.md`. VS Code
   flags any unknown name in its `tools:` list. The kit uses GitHub's standard names (`read`,
   `edit`, `search`, `execute`, `todo`). If your VS Code build uses older names (`editFiles`,
   `runCommands`, `codebase`…), change them in the `tools:` list of each agent.
6. **Smoke test:** pick `aidlc-requirements` and type
   `call jira_check_connection`. It should answer with your Jira user.

## 11. First run

Use a small, real ticket with clear acceptance criteria.

1. Copilot Chat → `/aidlc PROJ-123`.
2. **Step 1** creates `aidlc-docs/PROJ-123/01-requirements.md` and `aidlc-state.md`. Read it,
   answer the `Q-n` questions, reply `approve`, then press **"✅ Approved → Step 2"**.
3. **Step 2** asks for the Figma link. Paste a link to a frame (with `?node-id=`), or reply
   `no design`. Review `02-design-spec.md`, especially the token and component mapping, then approve.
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

**Never commit:** `.env.aidlc`, `aidlc/mcp-servers/node_modules/` (both already gitignored).

**Per-ticket artifacts** (`aidlc-docs/<KEY>/`): committing them alongside the code change gives
reviewers the requirements, plan and test matrix in the merge request. Recommended. If you'd
rather not, add `aidlc-docs/*/` to `.gitignore` (keep `aidlc-docs/README.md`).

**Each developer then does once:**

```bash
git pull
npm --prefix aidlc/mcp-servers install
# then in VS Code: start jira + figma in .vscode/mcp.json and enter their own tokens
```

Add those two lines to the project README's setup section.

## 13. Copilot coding agent on github.com (optional)

The coding agent on github.com also reads `.github/agents/*.agent.md`. The handoff buttons only
exist in VS Code, so there you start each step yourself. To give it the MCP servers:

1. Repository → **Settings → Copilot → Coding agent → MCP configuration**:

   ```json
   {
     "mcpServers": {
       "jira": {
         "type": "local",
         "command": "node",
         "args": ["aidlc/mcp-servers/jira/server.js"],
         "tools": ["*"],
         "env": {
           "JIRA_BASE_URL": "COPILOT_MCP_JIRA_BASE_URL",
           "JIRA_EMAIL": "COPILOT_MCP_JIRA_EMAIL",
           "JIRA_API_TOKEN": "COPILOT_MCP_JIRA_API_TOKEN"
         }
       },
       "figma": {
         "type": "local",
         "command": "node",
         "args": ["aidlc/mcp-servers/figma/server.js"],
         "tools": ["*"],
         "env": { "FIGMA_ACCESS_TOKEN": "COPILOT_MCP_FIGMA_ACCESS_TOKEN" }
       }
     }
   }
   ```

2. Repository → **Settings → Environments → `copilot`**: add the secrets
   `COPILOT_MCP_JIRA_BASE_URL`, `COPILOT_MCP_JIRA_EMAIL`, `COPILOT_MCP_JIRA_API_TOKEN` and
   `COPILOT_MCP_FIGMA_ACCESS_TOKEN`.
3. Install the servers' dependencies in the agent's environment with
   `.github/workflows/copilot-setup-steps.yml`:

   ```yaml
   name: Copilot setup steps
   on: workflow_dispatch
   jobs:
     copilot-setup-steps:
       runs-on: ubuntu-latest
       permissions:
         contents: read
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-node@v4
           with:
             node-version: 22
         - run: npm --prefix aidlc/mcp-servers ci
   ```

GitHub's settings screens and field names change from time to time; check the current
*Copilot coding agent → MCP* documentation if something doesn't match.

## 14. Upgrading the kit

When the kit is improved:

```bash
git switch -c chore/aidlc-upgrade
node ~/tools/aidlc-kit/install.js . --dry-run      # see what differs
```

- Files you **haven't** customised (agents, MCP servers, templates): upgrade with `--force`.
- Files you **have** customised (`aidlc/guidelines/*`, `aidlc/config.yml`, maybe agents):
  commit first, run with `--force`, then use `git diff` to restore your edits, or copy only
  the files you want from `aidlc-kit/template/` by hand.
- Re-run `npm --prefix aidlc/mcp-servers install` and `npm --prefix aidlc/mcp-servers test`.

## 15. Uninstalling

```bash
rm -rf .github/agents/aidlc-*.agent.md .github/prompts/aidlc*.prompt.md \
       .github/instructions/aidlc-artifacts.instructions.md aidlc .env.aidlc
```

Then by hand:
- remove the block between `<!-- aidlc:start -->` and `<!-- aidlc:end -->` in
  `.github/copilot-instructions.md`;
- remove the `jira` / `figma` servers and their inputs from `.vscode/mcp.json`;
- remove the AIDLC lines from `.gitignore` / `.dockerignore`;
- keep or delete `aidlc-docs/` and `documentation/`. They hold your project's history.

## 16. Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| `Jira is not configured: missing base_url, auth.api_token…` | Env vars not reaching the server | Start the server from `.vscode/mcp.json` and enter the values, or fill `.env.aidlc`. Restart the server after changes. |
| `401 Unauthorized` from Jira | Wrong email/token pair, or a Cloud token used with `bearer` | Cloud: `basic` + account email + API token. Data Center: `bearer` + PAT, `api_version: 2`. |
| `404` on `jira_get_issue` | Ticket doesn't exist or the account can't see it | Open the ticket in a browser as the same user. |
| `Project X is not in jira.allowed_projects` | Allowlist in `config.yml` | Add the project key. |
| Jira search fails on Data Center | `api_version` still 3 | Set `JIRA_API_VERSION=2`. |
| ACs show "No acceptance criteria found" | ACs live in a custom field | Find the id with `jira_list_fields`, then set `JIRA_AC_FIELD`. |
| `403` from Figma | Token lacks the scope or file access | Regenerate the token with the read scopes; make sure the account can open the file. |
| `figma_get_variables` says unavailable | The Variables API is Enterprise-only | Expected. The design agent uses styles and components instead. |
| `Node 1:2 not found` | Link points at a deleted frame or the wrong file | Copy a fresh link (*Copy link to selection*). |
| Design responses truncated | Very large frame | Link a smaller frame, or raise `figma.max_nodes` / pass `depth`. |
| Agents missing from the picker | Old VS Code / Copilot Chat, or files not in `.github/agents/` | Update VS Code and Copilot Chat; check the path and the `.agent.md` suffix. |
| Agent never calls Jira/Figma tools | Server stopped, tools unticked, or server renamed | *MCP: List Servers* → start it; Configure Tools → tick it; keep the names `jira` / `figma`. |
| Warning about unknown tool names in an agent file | Your VS Code uses different built-in tool names | Edit the `tools:` list (§10.5). |
| `Cannot use import statement outside a module` | `aidlc/mcp-servers/package.json` missing or edited | It must contain `"type": "module"`. Reinstall with `--force`. |
| Tests written by Step 5 fail to load (`import` error) | Project's tests aren't ES modules | Set the project's test convention in `testing-standards.md` (e.g. `.mjs`, or `"type": "module"`). |
| `npm install` fails in a restricted network | Registry blocked | Configure the npm proxy/registry, or copy `node_modules` from a machine that can install. |

## 17. Security notes

- Tokens live only in VS Code secret storage, `.env.aidlc` (gitignored) or CI secrets, never
  in `config.yml` or in git. Error messages from the servers strip credentials from URLs.
- The Jira server is **read-only** unless `jira.allow_write: true`, and even then Step 6 posts only text
  the developer approved.
- Restrict `jira.allowed_projects` and `figma.allowed_files` to the product's projects and files.
- Figma images are saved only inside `aidlc-docs/<KEY>/design/`; the servers refuse any path
  outside it.
- The agents never commit, push, create branches, install packages or run destructive commands.
  The developer agent may run only the commands in `workflow.commands`, and only on files in the approved plan.
- Use tokens from accounts with the least access that works. Rotate them like any other credential.
