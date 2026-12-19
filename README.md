# AIDLC kit for GitHub Copilot

A portable package of the **AI-Driven Development Lifecycle**: six GitHub Copilot custom agents
take a Jira ticket through requirements → UX design → plan → code → tests → docs, with the
developer's approval at every step. Jira, Figma and Zeplin are reached through the vendors' own
MCP servers (Atlassian Rovo MCP Server, Figma MCP server, Zeplin MCP server), so the kit ships no
server code and needs no `npm install`. Install it into any project with one command.

## What's in the kit

```
aidlc-kit/
├── install.js                      installer (copies template/ into a project)
├── package.json
├── test/kit.test.js                consistency checks for template/ (npm test)
├── snippets/
│   └── copilot-instructions.md     appended to the project's .github/copilot-instructions.md
└── template/                       ← mirrors the target project's root
    ├── .github/
    │   ├── agents/                 aidlc-requirements | -design | -planner | -developer | -tester | -documenter | -orchestrator
    │   ├── prompts/                /aidlc <KEY>, /aidlc-status <KEY>
    │   └── instructions/           rules applied to aidlc-docs/**
    ├── .vscode/mcp.json            registers the atlassian, figma and zeplin MCP servers (vendor-hosted / official)
    ├── aidlc/
    │   ├── config.yml              workflow settings: Jira site, AC field, allowlists, commands (no secrets)
    │   ├── README.md               day-to-day usage guide (installed with the project)
    │   ├── guidelines/             workflow, coding, design patterns, UI/UX, testing, docs (samples)
    │   └── templates/              one artifact template per step
    ├── aidlc-docs/README.md        per-ticket artifacts land here
    └── documentation/              README.md index + CHANGELOG.md (Step 6 output)
```

## Install into a project

> **Full step-by-step guide:** [DEPLOYMENT.md](DEPLOYMENT.md) covers prerequisites, credentials,
> adapting the guidelines, verifying in VS Code, team rollout, the github.com coding agent,
> upgrades, uninstalling and troubleshooting.

Requires Node ≥ 20.10 (installer and the Zeplin server) and VS Code with GitHub Copilot Chat
(custom agents + MCP support).

```bash
# preview what will change
node aidlc-kit/install.js /path/to/other-project --dry-run

# install
node aidlc-kit/install.js /path/to/other-project
```

| Option | Effect |
|--------|--------|
| `--dry-run` | Show what would be created, kept or appended; write nothing |
| `--force` | Overwrite files that already exist (use to upgrade the kit, after checking your custom guideline edits) |
| `--project-name <name>` | Name written into `aidlc/config.yml` (default: the target's `package.json` name, or the folder name) |

The installer:
- copies `template/` into the project, and **keeps** any file that already exists (unless `--force`);
- leaves an existing `.vscode/mcp.json` alone, writing `.vscode/mcp.aidlc.json` next to it for you to merge;
- appends the AIDLC section to `.github/copilot-instructions.md` once (between `<!-- aidlc:start/end -->` markers);
- adds the AIDLC folders to `.dockerignore` if the project has one;
- lists leftovers of older kit versions (`aidlc/mcp-servers/`, `.env.aidlc`) for you to delete.

Running the installer again is safe: identical files are skipped and snippets are only appended once.

## MCP servers

| Server | Official server | Auth |
|--------|-----------------|------|
| `atlassian` | Atlassian Rovo MCP Server, `https://mcp.atlassian.com/v2/mcp` (Jira Cloud) | OAuth 2.1, browser sign-in |
| `figma` | Figma MCP server, `https://mcp.figma.com/mcp` (or the desktop app's `http://127.0.0.1:3845/mcp`) | OAuth, browser sign-in |
| `zeplin` | `npx -y @zeplin/mcp-server@latest` | Zeplin personal access token (VS Code prompts, stores securely) |

Each agent's `tools:` list allows only the tools it needs: Step 1 reads Jira, Step 2 reads
Figma/Zeplin, and only Step 6 can post one Jira comment (after you approve its text, and only
when `jira.allow_write: true`).

## After installing

1. **`aidlc/config.yml`:** set `jira.site`, the AC custom field, allowed projects, Figma files /
   Zeplin projects, `design.tools`, and `workflow.commands` (this project's test/lint/typecheck commands).
2. **`aidlc/guidelines/*.md`:** these are samples written for a TypeScript web app using Chakra UI v3 (the Robin design system).
   Rewrite them for the target project's stack, folder structure, design tokens and test runner.
   The agents follow whatever these files say.
3. **Sign in:** open `.vscode/mcp.json` and click **Start** on `atlassian` and `figma` (browser
   OAuth) and `zeplin` (paste a personal access token).
4. **Check:** Command Palette → *MCP: List Servers* → all three are **Running**.
5. **Use it:** in Copilot Chat, run `/aidlc PROJ-123`. See `aidlc/README.md` in the project for the full flow.

## Develop the kit

```bash
npm --prefix aidlc-kit test          # template consistency checks (no network)
```

Edit files under `template/`, then reinstall into projects with `--force`.
