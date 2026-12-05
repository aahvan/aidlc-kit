# AIDLC kit for GitHub Copilot

A portable package of the **AI-Driven Development Lifecycle**: six GitHub Copilot custom agents
take a Jira ticket through requirements → UX design → plan → code → tests → docs, with the
developer's approval at every step. It also contains Jira and Figma MCP servers configured from
one `config.yml` file. Install it into any project with one command.

## What's in the kit

```
aidlc-kit/
├── install.js                      installer (copies template/ into a project)
├── package.json
├── snippets/
│   └── copilot-instructions.md     appended to the project's .github/copilot-instructions.md
└── template/                       ← mirrors the target project's root
    ├── .github/
    │   ├── agents/                 aidlc-requirements | -design | -planner | -developer | -tester | -documenter | -orchestrator
    │   ├── prompts/                /aidlc <KEY>, /aidlc-status <KEY>
    │   └── instructions/           rules applied to aidlc-docs/**
    ├── .vscode/mcp.json            registers the jira + figma MCP servers
    ├── aidlc/
    │   ├── config.yml              all connection + workflow settings (secrets via ${ENV})
    │   ├── env.aidlc.example
    │   ├── README.md               day-to-day usage guide (installed with the project)
    │   ├── guidelines/             workflow, coding, design patterns, UI/UX, testing, docs (samples)
    │   ├── templates/              one artifact template per step
    │   └── mcp-servers/            Node ES-module .js servers: jira/, figma/, lib/, test/, doctor.js
    ├── aidlc-docs/README.md        per-ticket artifacts land here
    └── documentation/              README.md index + CHANGELOG.md (Step 6 output)
```

## Install into a project

> **Full step-by-step guide:** [DEPLOYMENT.md](DEPLOYMENT.md) covers prerequisites, credentials,
> adapting the guidelines, verifying in VS Code, team rollout, the github.com coding agent,
> upgrades, uninstalling and troubleshooting.

Requires Node ≥ 20.10 and VS Code with GitHub Copilot Chat (custom agents + MCP support).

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
| `--skip-install` | Don't run `npm install` for the MCP servers |
| `--project-name <name>` | Name written into `aidlc/config.yml` (default: the target's `package.json` name, or the folder name) |

The installer:
- copies `template/` into the project, and **keeps** any file that already exists (unless `--force`);
- leaves an existing `.vscode/mcp.json` alone, writing `.vscode/mcp.aidlc.json` next to it for you to merge;
- appends the AIDLC section to `.github/copilot-instructions.md` once (between `<!-- aidlc:start/end -->` markers);
- adds `.env.aidlc` and `aidlc/mcp-servers/node_modules/` to `.gitignore`, and the AIDLC folders to `.dockerignore` if the project has one;
- runs `npm install` in `aidlc/mcp-servers/`.

Running the installer again is safe: identical files are skipped and snippets are only appended once.

## After installing

1. **`aidlc/config.yml`:** set the Jira API version (3 = Cloud, 2 = Data Center), the AC custom field,
   allowed projects and Figma files, and `workflow.commands` (this project's test/lint/typecheck commands).
2. **`aidlc/guidelines/*.md`:** these are samples written for a Next.js + Redux + Tailwind app.
   Rewrite them for the target project's stack, folder structure, design tokens and test runner.
   The agents follow whatever these files say.
3. **Credentials:** click **Start** on `jira` / `figma` in `.vscode/mcp.json` (VS Code prompts and stores
   them securely), or `cp aidlc/env.aidlc.example .env.aidlc` and fill it in.
4. **Check the connections:** `npm --prefix aidlc/mcp-servers run doctor`
5. **Use it:** in Copilot Chat, run `/aidlc PROJ-123`. See `aidlc/README.md` in the project for the full flow.

## Develop the kit

```bash
npm --prefix aidlc-kit/template/aidlc/mcp-servers install
npm --prefix aidlc-kit test          # MCP server unit tests (no network)
```

Edit files under `template/`, then reinstall into projects with `--force`.
