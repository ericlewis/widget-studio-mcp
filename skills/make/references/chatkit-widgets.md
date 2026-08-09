# ChatKit widget JSON reference

For **reading and tweaking** widgets returned by the Widget Studio generator —
fixing a label, adjusting a color, updating a value before re-displaying. New
widgets and layout changes should go through the generator (see SKILL.md).

Widgets are declarative JSON trees. Every node is `{"type": "<Name>", ...props}`.
Optional on every node: `key` (list reconciliation), `id` (stable identity).
Omit props you don't need — unknown/extra props are ignored.

**Root must be one of:** `Card` (framed panel), `ListView` (row list), `Basic` (bare layout).

## Units & shared values

- `gap`, `padding`, `margin`, `spacing`: numbers are spacing units (~4 px each); CSS strings pass through.
- `width`/`height`/`size`/`minSize`/`maxWidth`…: numbers are **px**; CSS strings pass through.
- `radius`: `"2xs"|"xs"|"sm"|"md"|"lg"|"xl"|"2xl"|"3xl"|"4xl"|"full"|"none"`.
- `align`: `"start"|"center"|"end"|"baseline"|"stretch"`; `justify`: `"start"|"center"|"end"|"between"|"around"|"evenly"|"stretch"`.
- Spacing/border objects: `{top, right, bottom, left, x, y}` per-side variants are accepted.
- `border`: number (px, default color) or `{size, color?, style?}`.

### Colors

Anywhere a color is accepted, use one of:
- Text tokens: `prose, primary, emphasis, secondary, tertiary, success, warning, danger, info, discovery`
- Surface tokens (backgrounds): `surface, surface-secondary, surface-tertiary, surface-elevated, surface-elevated-secondary`
- Border tokens: `default, subtle, strong`
- Palette: `{hue}-{100..900}` — hues: red orange amber yellow lime green emerald teal cyan sky blue indigo violet purple fuchsia pink rose gray slate zinc neutral stone (e.g. `blue-500`, `red-100`)
- Raw CSS (`"#0f6dd8"`, `"white"`) or theme pair `{"light": "...", "dark": "..."}`

## Components

### Layout

- **Card** (root): `children[]`, `size: "sm"|"md"|"lg"|"full"` (max-width ~360/480/640/none), `padding`, `background`, `status: {text, icon?|favicon?}` (header strip; `text` is one string — concatenate multiple facts with " · "), `collapsed`, `confirm/cancel: {label, action}` (footer buttons), `asForm`, `theme: "light"|"dark"` (force).
- **ListView** (root): `children: ListViewItem[]`, `limit` (show-more after N), `status`, `theme`.
- **ListViewItem**: `children[]`, `gap`, `align`, `onClickAction`.
- **Basic** (root): `children[]`, `direction: "row"|"col"` (default col), `gap`, `padding`, `align`, `justify` — bare layout, no card chrome.
- **Row** / **Col** / **Box**: flexbox containers — `children[]`, `gap`, `align`, `justify`, `wrap`, `flex`, `padding`, `border`, `background`, `radius`, `width/height/size`, `aspectRatio`, `margin`. `Box` adds `direction` (default col). Rows center-align children by default. `flex` is a CSS flex value: numbers are grow ratios (two siblings with `flex: 130` and `flex: 225` split space 130:225 — useful for progress bars).
- **Form**: Box props + `onSubmitAction`. All named fields inside are merged into every action payload fired within (dotted names nest: `"todo.title"` → `payload.todo.title`).
- **Divider**: `color`, `size` (px), `spacing`, `flush` (bleed to card edge).
- **Spacer**: `minSize` — flexes to push siblings apart (use between items in a Row for left/right split).
- **Transition**: single `children` node; animates layout changes.

### Content

- **Text**: `value` (req), `size: "xs"|"sm"|"md"|"lg"|"xl"`, `weight: "normal"|"medium"|"semibold"|"bold"`, `color`, `textAlign`, `italic`, `lineThrough`, `truncate`, `maxLines`, `minLines`, `width`, `editable: {name, placeholder?, required?, pattern?}` (makes it an inline form field).
- **Title**: `value` (req), `size: "sm".."5xl"`, `weight`, `color`, `textAlign`, `truncate`, `maxLines`.
- **Caption**: `value` (req), `size: "sm"|"md"|"lg"`, muted secondary text.
- **Markdown**: `value` (req) — markdown source (headings, bold, lists, links, code).
- **Badge**: `label` (req), `color: "secondary"|"success"|"danger"|"warning"|"info"|"discovery"`, `variant: "solid"|"soft"|"outline"` (default soft), `size: "sm"|"md"|"lg"`, `pill` (default true).
- **Icon**: `name` (req), `size: "xs".."3xl"`, `color`. Names: agent analytics atom batch bolt book-open book-closed book-clock bug calendar chart check check-circle check-circle-filled chevron-left chevron-right circle-question clock compass confetti cube desktop document dot dots-horizontal dots-vertical empty-circle external-link globe images info keys lab lifesaver lightbulb mail map-pin maps mobile name notebook notebook-pencil page-blank phone play plus profile profile-card reload search settings-slider sparkle sparkle-double square-code square-image square-text star star-filled suitcase user wreath write write-alt.
- **Image**: `src` (req), `alt`, `size/width/height`, `radius`, `fit: "cover"|"contain"|...`, `frame`, `background`, `flush`. Note: in MCP Apps hosts, external image URLs are usually blocked by CSP (a placeholder shows); prefer Icon-in-Box art (see patterns) unless rendering to PNG locally.
- **Chart**: `data: [{...}]` (req), `series: [{type: "bar"|"line"|"area", label, dataKey, color?, stack?}]` (req), `xAxis: "field"` or `{dataKey, hide?, labels?: {value: label}}` (req), `showYAxis`, `showLegend`, `height`. Series colors: `blue purple orange green red yellow pink` (auto-assigned if omitted).
- **Table**: `children: Table.Row[]`; **Table.Row**: `children: Table.Cell[]`, `header: true` for header rows; **Table.Cell**: `children[]`, `align`, `colSpan`, `rowSpan`, `width`. Rows draw separator lines automatically (don't add Dividers between/after rows); first/last columns sit flush with sibling content.

### Controls (interactive)

- **Button**: `label` (optional — `iconStart` alone makes a clean icon-only button), `onClickAction`, `submit` (submits nearest Form), `style: "primary"|"secondary"`, `color: "primary"|"secondary"|"success"|"warning"|"danger"|"discovery"`, `variant: "solid"|"soft"|"outline"|"ghost"`, `size: "3xs".."3xl"`, `iconStart`, `iconEnd`, `pill`, `block` (full width), `disabled`.
- **Input**: `name` (req), `inputType: "text"|"number"|"email"|"password"|"tel"|"url"`, `placeholder`, `defaultValue`, `required`, `pattern`, `size`.
- **Textarea**: `name` (req), `rows`, `placeholder`, `defaultValue`, `required`.
- **Select**: `name` (req), `options: [{value, label, disabled?}]` (req), `placeholder`, `defaultValue`, `onChangeAction`, `block`.
- **Checkbox**: `name` (req), `label`, `defaultChecked`, `onChangeAction`.
- **RadioGroup**: `name` (req), `options: [{label, value}]`, `defaultValue`, `direction`, `onChangeAction`.
- **DatePicker**: `name` (req), `defaultValue` (ISO date), `min`, `max`, `onChangeAction`.
- **Label**: `value` (req), `fieldName` (req) — caption for a named field.

### Actions

Attached at `onClickAction` / `onChangeAction` / `onSubmitAction` / `Card.confirm.action`:

```json
{"type": "your_action_name", "payload": {"any": "json"}}
```

`type` is a free string you define. Form field values are merged into the payload
(explicit payload keys win). When the user activates a control, the host inserts a
user message describing the action, so you (the assistant) can react in the next turn.

## Patterns

Icon-in-colored-circle (avatar/art without external images):

```json
{"type": "Box", "size": 40, "background": "blue-500", "radius": "full",
 "align": "center", "justify": "center",
 "children": [{"type": "Icon", "name": "bolt", "size": "xl", "color": "white"}]}
```

Left/right row split: `{"type": "Row", "children": [{...left}, {"type": "Spacer"}, {...right}]}`

Stat block: Col with `{"type":"Caption","value":"Revenue"}` over `{"type":"Title","value":"$12.4k","size":"2xl"}`.

Complete example:

```json
{"type": "Card", "size": "sm", "children": [
  {"type": "Row", "gap": 3, "align": "center", "children": [
    {"type": "Box", "size": 40, "background": "yellow-300", "radius": "full",
     "align": "center", "justify": "center",
     "children": [{"type": "Icon", "name": "sparkle", "size": "xl", "color": "white"}]},
    {"type": "Col", "gap": 0, "children": [
      {"type": "Text", "value": "San Francisco", "size": "sm", "color": "secondary"},
      {"type": "Title", "value": "72°F", "size": "3xl"},
      {"type": "Caption", "value": "Sunny"}]}]}]}
```

Progress bar (two flex-ratio Boxes; here 130 s elapsed of 355 s):

```json
{"type": "Row", "gap": 0, "children": [
  {"type": "Box", "flex": 130, "height": 5, "background": "blue-500", "radius": "full"},
  {"type": "Box", "flex": 225, "height": 5, "background": "surface-tertiary", "radius": "full"}]}
```

## Authoring tips

- Prefer `size: "sm"` or `"md"` cards; keep trees shallow and scannable.
- Use semantic color tokens over raw hex so light/dark themes both look right.
  Palette tokens (`green-600`) are valid on text too, not just backgrounds.
- Badges for status, Caption for secondary detail, Spacer for edge alignment.
- Real data beats placeholders — put the user's actual numbers/names in `value`s.
- 3-7 items for lists unless the user asks for more; use ListView `limit` for long lists.
- No icon exists for some concepts (no plane, music note, arrow): pick the nearest
  glyph (compass/maps for travel, play/sparkle for media) or an Icon-in-Box with a
  letter Text instead.
