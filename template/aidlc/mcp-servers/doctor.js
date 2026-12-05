#!/usr/bin/env node
// Checks aidlc/config.yml and both connections:  npm --prefix aidlc/mcp-servers run doctor
import { loadConfig } from "./lib/config.js";
import { createJiraClient } from "./lib/jira-client.js";
import { createFigmaClient } from "./lib/figma-client.js";

let failed = 0;
const check = async (label, fn) => {
  try {
    console.log(`✔ ${label}: ${JSON.stringify(await fn())}`);
  } catch (e) {
    failed++;
    console.log(`✘ ${label}: ${e.message}`);
  }
};

const config = loadConfig();
console.log(`Config: ${config.__path}`);
await check("Jira", () => createJiraClient(config).myself());
await check("Figma", () => createFigmaClient(config).me());
process.exit(failed ? 1 : 0);
