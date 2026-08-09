---
name: preview
argument-hint: "[widget.json] [--png out.png | --html out.html] [--theme dark]"
description: Renders a ChatKit widget JSON file to a PNG image or a self-contained HTML file locally. Use when the user wants to see a saved widget JSON, needs a shareable/openable HTML version of a widget, or wants a dark-mode PNG.
---

# Preview a widget file

Renders saved widget JSON (a bare tree or `{"name", "widget"}` — the format
`generate_widget`/`widget-generate --out` produces) without calling any API.

The CLI is `widget-render`, on PATH in plugin sessions (bare checkout:
`node scripts/render-widget.mjs` from the repo).

```bash
widget-render --in widget.json --png widget.png                # light PNG, 2x scale
widget-render --in widget.json --png widget-dark.png --theme dark
widget-render --in widget.json --html preview.html             # self-contained HTML, opens anywhere
```

- `--in -` reads stdin, so you can pipe edited JSON without a temp file.
- `--theme` affects PNGs only. The HTML output has no baked-in theme — it
  follows the viewer's system light/dark preference when opened.
- HTML output needs no dependencies; PNG needs playwright once — if it reports
  missing, install per the error message (use `$CLAUDE_PLUGIN_DATA` when set so
  it survives plugin updates), or run `/widget-studio:doctor`.
- Show the result: attach the PNG, or point the user at the HTML file.
