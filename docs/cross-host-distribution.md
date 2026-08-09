# Cross-host distribution: research and alignment

How capabilities like this one ship across Claude, Codex/ChatGPT, Cursor, Gemini,
and the rest of the agent ecosystem (researched August 2026 against primary
sources: repos, manifests, registry APIs), and what this repo adopted from it.

## The converged playbook

Studied exemplars: `microsoft/playwright-mcp`, `upstash/context7`,
`github/github-mcp-server`, `getsentry/sentry-mcp`, Linear MCP,
`chrome-devtools-mcp`, `huggingface/skills`, `vercel-labs/skills`.

1. **Dual-track transport.** npm-stdio local (`npx <pkg>@latest`) for CLI/IDE
   hosts + hosted streamable-HTTP remote (OAuth 2.1 or bearer) for ChatGPT-class
   hosts. SSE is dead. `npx -y mcp-remote <url>` is the documented bridge for
   stdio-only clients reaching remotes.
2. **README as a per-host install matrix.** One collapsible `<details>` per host
   with a copy-paste one-liner (`claude mcp add`, `codex mcp add`,
   `code --add-mcp`, `.cursor/mcp.json`, `~/.codex/config.toml`, …), plus
   one-click deeplink badges (`cursor.com/en/install-mcp?config=<base64>`,
   `insiders.vscode.dev/redirect/mcp/install`, `lmstudio.ai/install-mcp`).
3. **`server.json` in-repo, CI-published to registry.modelcontextprotocol.io.**
   The registry is still preview; the real discovery surfaces are host-curated
   directories (Claude connectors, VS Code MCP gallery, github.com/mcp, Docker
   MCP Catalog). Smithery is marginal; mcp-get is archived.
4. **One canonical content tree, N thin manifests.** Multi-host repos never fork
   content per host. They commit `.claude-plugin/`, `.cursor-plugin/`,
   `.codex-plugin/`, `gemini-extension.json`, `server.json` side by side, all
   pointing at the same payload. **Agent Plugins 1.0** (agent-plugins.org,
   published 2026-08-06 by AWS/Cursor/Microsoft/OpenAI/Vercel) is the new
   portable envelope — root `plugin.json` + `skills/` + `mcp.json` — loaded
   natively by ChatGPT/Codex, Cursor, VS Code/Copilot, and Kiro. Anthropic is
   absent from it, so `.claude-plugin/` stays the Claude entry point.
5. **Skills are the cheapest cross-host unit.** SKILL.md loads unchanged in
   Claude Code, Codex, ChatGPT, Gemini CLI, Cursor, and VS Code — if the
   frontmatter sticks to the agentskills.io spec fields
   (name/description/license/compatibility/metadata/allowed-tools). Vendor
   extras (`argument-hint`, `context: fork`, `${CLAUDE_SKILL_DIR}`) don't
   travel and can hard-fail strict loaders. `.agents/skills/` is the emerging
   vendor-neutral path; installer CLIs (`npx skills`, `gh skill`) symlink one
   canonical copy everywhere.
6. **Version stamping is the discipline that separates the tidy repos from the
   drifted ones.** chrome-devtools-mcp rewrites all seven manifests in one
   release PR; context7 has four different committed versions. One source of
   truth, stamped at build time.

## MCP Apps reality check (the UI layer)

- Eleven hosts tick the official support matrix, but rendering reliability
  varies; the spec MUSTs a **meaningful text content block** on every UI tool —
  that text is all some hosts (LibreChat, pydantic-ai, smolagents) ever surface.
- **Capability gating fails over stateless HTTP** — the ui extension is declared
  at initialize, which per-request servers never see. The proven pattern
  (flint-chart-connector) is: always register the app tool, always attach the
  fallback; widget-mounting hosts ignore the extra image.
- **Codex drops `content[]` when `structuredContent` is present** — a server that
  always emits structuredContent silently loses its text and PNG on Codex.
- Server-side PNG fallback (what this repo does) is near-unique prior art;
  flint-chart-connector is the only other found.
- Dual-targeting converged on standard `_meta.ui.resourceUri` + legacy
  `openai/outputTemplate` alias; robust clients read every key form.

## What this repo adopted

| Playbook item | Where |
| --- | --- |
| Registry manifest | [server.json](../server.json) (npm/stdio; `mcpName` in package.json) |
| Agent Plugins 1.0 envelope | [plugin.json](../plugin.json) + [mcp.json](../mcp.json) |
| Per-host manifests | [gemini-extension.json](../gemini-extension.json), [.cursor-plugin/](../.cursor-plugin/plugin.json), [.codex-plugin/](../.codex-plugin/plugin.json), [.agents/plugins/marketplace.json](../.agents/plugins/marketplace.json), [.mcp.json](../.mcp.json) |
| Claude plugin (unchanged entry point) | [.claude-plugin/](../.claude-plugin/plugin.json) |
| README host matrix + badges | [README.md](../README.md) |
| Version stamping | [scripts/stamp-version.mjs](../scripts/stamp-version.mjs) (runs in `npm run build`) |
| Spec-clean skill frontmatter | [skills/](../skills/) (vendor-specific fields removed) |
| Meaningful text on UI tools | text digests in tool results |
| Codex `structuredContent` hazard | omitted for clients without the ui capability |
| Stateless-HTTP gating hazard | `--http` mode always attaches the PNG |

## Deliberately deferred

- **npm publish** (unlocks every `npx` install path, the badges, and registry
  publication via `mcp-publisher` + GitHub OIDC) — external publish, needs a go.
- **Hosted remote endpoint** (ChatGPT one-URL install; would add `remotes` to
  server.json and the `_meta.ui.domain` = `<sha256-prefix>.claudemcpcontent.com`
  workaround for reliable Claude web mounting).
- **`.mcpb` bundle** for Claude Desktop on GitHub Releases (context7 pattern).
- **Curated directory submissions** (ChatGPT/Codex portal, cursor.com/marketplace,
  geminicli.com/extensions, Docker MCP Catalog).
- **`npx widget-studio setup` installer CLI** (context7's `ctx7 setup` pattern)
  if the README matrix proves too long-tail to maintain.
