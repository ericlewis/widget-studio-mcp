# widget-studio

An agent capability for creating and displaying rich UI widgets (cards, dashboards,
task lists, charts, forms, tables) **inline in conversations** — packaged as a
Claude Code plugin, an Agent Skill, standalone CLI scripts, and an MCP server with
[MCP Apps](https://github.com/modelcontextprotocol/ext-apps) support. Widgets use the
ChatKit widget JSON format, generated either directly by the model or via
[Widget Studio](https://widgets.chatkit.studio)'s hosted designer.

## Architecture

MCP is one delivery mechanism, not the core. The capability is layered so each host
gets the richest rendering it supports:

| Layer | What it provides | Who uses it |
| --- | --- | --- |
| **Skills** ([skills/](skills/)) | `/widget-studio:make` — how to *prompt* the generator well; `:tweak` — instant JSON edits + re-display; `:preview` — render saved JSON to PNG/HTML; `:doctor` — install/render/API health checks | Any skills-capable agent |
| **Reference** ([references/chatkit-widgets.md](skills/make/references/chatkit-widgets.md)) | ChatKit component schema for reading and making small edits to generated widgets before re-display | The model, on demand |
| **Scripts** ([scripts/](scripts/), [bin/](bin/)) | `widget-generate` (prompt → widget via hosted API) and `widget-render` (JSON → PNG / standalone HTML) — self-locating, on PATH in plugin sessions | Fallback for sessions without MCP |
| **MCP server** ([src/](src/)) | `generate_widget` + `display_widget` tools; interactive MCP Apps iframe in capable hosts, automatic PNG fallback elsewhere | Claude Desktop, claude.ai, ChatGPT, Codex |
| **Evals** ([evals/](evals/)) | Deterministic golden-render suite (`npm run eval`) + skill-creator-format LLM eval cases ([skills/make/evals/evals.json](skills/make/evals/evals.json)) | CI / skill iteration |

### Rendering paths

- **MCP Apps hosts** (Claude Desktop, claude.ai, ChatGPT): interactive iframe via the
  standard `_meta.ui.resourceUri` → `ui://widget-studio/widget.html`, a fully
  self-contained HTML renderer (CSP-safe, light/dark, actions post back to chat).
  Legacy `openai/outputTemplate` alias included for older ChatGPT builds.
- **Non-UI MCP clients** (Claude Code CLI, others): the server detects the missing
  MCP Apps capability at initialize and attaches a **PNG image** of the widget to the
  tool result instead (headless Chromium via optional `playwright` dep).
  Override with `WIDGET_STUDIO_IMAGE=auto|always|never`.
- **No MCP at all**: `scripts/render-widget.mjs` produces the same PNG or a
  self-contained HTML preview from a widget JSON file.

## Install

### As a Claude Code plugin (recommended)

```
/plugin marketplace add ericlewis/widget-studio-mcp
/plugin install widget-studio@widget-studio
```

The plugin registers the MCP server, puts `widget-generate`/`widget-render` on
PATH, and installs the skill family: `/widget-studio:make` (prompt the
generator), `:tweak` (instant JSON edits), `:preview` (render saved JSON), and
`:doctor` (health checks). `dist/` ships self-contained bundles, so a fresh
plugin install works with no `npm install` — only optional PNG rendering needs
playwright (the doctor skill installs it into `$CLAUDE_PLUGIN_DATA` on first
use so it survives plugin updates).

### As an MCP server only

```bash
npm install && npm run build
claude mcp add widget-studio -- node /absolute/path/to/widget-studio-mcp/dist/index.js
```

Claude Desktop (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "widget-studio": {
      "command": "node",
      "args": ["/absolute/path/to/widget-studio-mcp/dist/index.js"]
    }
  }
}
```

Codex CLI (`~/.codex/config.toml`):

```toml
[mcp_servers.widget-studio]
command = "node"
args = ["/absolute/path/to/widget-studio-mcp/dist/index.js"]
```

ChatGPT and other remote-only hosts need the HTTP transport behind a tunnel/deploy:

```bash
node dist/index.js --http 3400   # POST /mcp
```

### PNG rendering (optional)

```bash
npm install playwright && npx playwright install chromium
```

Without it, interactive hosts still get the full iframe UI; text-only hosts get a
text summary with install instructions.

## Develop

```bash
npm run build   # typecheck + bundle the iframe app and self-contained server into dist/
npm test        # protocol smoke test (incl. one real API generation)
npm run eval    # render golden fixtures to PNG + offline protocol checks
```

Manual preview of any widget JSON:

```bash
node scripts/render-widget.mjs --in evals/golden/sales-dashboard.json --png dashboard.png
node scripts/render-widget.mjs --in evals/golden/sales-dashboard.json --html dashboard.html
```

`dist/` is committed on purpose: plugin installs copy the repo without running
`npm install`, so the bundles must ship prebuilt. Rebuild before committing
changes under `src/`.

## Notes

- The Widget Studio API is the unauthenticated hosted service behind the public
  editor; requests carry a stable random user ID (`WIDGET_STUDIO_USER_ID` to pin).
- The renderer covers the full ChatKit component set; unknown components degrade to
  rendering their children. External images are blocked by host CSP in interactive
  mode (placeholder shown) but fine in PNG/HTML output.
- Claude Code CLI cannot render MCP Apps iframes; that's exactly what the PNG
  fallback and scripts are for.
