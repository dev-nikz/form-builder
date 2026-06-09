# Form Builder

A drag-and-drop form builder built with plain HTML, CSS and JavaScript — no
framework, no build step, no dependencies. Drag field types from the right-hand
palette onto the canvas, configure each one, reorder them, and export the result
as a JSON schema.

## Running it

There is nothing to install or compile. Either:

**Option A — open the file directly**

```
open index.html
```

**Option B — serve it (recommended, so localStorage behaves like a real site)**

```
# from inside this folder
python3 -m http.server 4173
# then visit http://localhost:4173
```

That's it. Any static file server works.

## Features

**Core**

- Drag field tiles from the palette onto the canvas.
- 19 field types across three groups (Input fields, Layout, Location).
- Each placed field is a card with a move handle + edit / duplicate / delete actions.
- Reorder fields by dragging the move handle. A blue insertion marker shows where it will land.
- Field Options panel adapts per field type: label, placeholder, min/max characters,
  options list (add/remove rows), default value, required toggle, CSS class.
- Live preview — edits in the options panel update the canvas instantly.
- Form title with a 200-character limit and a live counter, plus an editable submission URL.
- **Next** serializes the whole form to JSON (shown in a modal, logged to the console, copyable).

**Bonus (all implemented)**

- **Undo / redo** — `Ctrl/Cmd+Z` and `Ctrl/Cmd+Y` (or the toolbar arrows).
- **Preview mode** — the *Preview* button renders the schema as a real, fillable HTML form; submitting it alerts the collected values.
- **localStorage persistence** — the form survives a page refresh.
- **Inline delete confirmation** — the trash icon asks before removing a field.
- **Drag-over feedback** — the canvas highlights with a blue border while dragging over it.

## Drag-and-drop choice + rationale

**I used the native HTML5 Drag and Drop API — no library.**

Reasons:

1. **Zero dependencies / offline.** The whole app runs straight off the file
   system. Pulling in SortableJS, react-dnd, dnd-kit, etc. would mean a bundler
   or a CDN request for what is a fairly contained interaction.
2. **One mechanism for both gestures.** Palette→canvas drops and in-canvas
   reordering both flow through the same `dragstart` / `dragover` / `drop`
   handlers; a small `dragKind` flag (`'new'` vs `'move'`) is all that
   distinguishes them.
3. **Full control over the drop position.** Insertion index is computed from the
   cursor's Y position against each card's midpoint, and a marker element is
   moved into place during `dragover` — easy to do directly on the DOM.

Trade-off: native DnD has rougher touch support than a dedicated library. For a
production app targeting phones I'd reach for SortableJS or dnd-kit; for this
assignment the native API keeps things simple and transparent.

## Project structure

```
index.html        markup / layout shell
css/styles.css    all styling (design tokens at the top)
js/icons.js       inline SVG icon set
js/catalog.js     the field catalog — every type, its defaults and its canvas preview
js/app.js         state, drag & drop, options panel, undo/redo, persistence, preview, export
```

The field catalog (`js/catalog.js`) is the single source of truth. The palette,
the drop logic, the options panel and the JSON export all read from it, so adding
a new field type is a matter of adding one entry.

## Assumptions made

- The **Settings** tab is intentionally a placeholder — the brief said only the
  Form Editor needs to be functional.
- Field options are serialized as a simple array of strings (the option label
  doubles as its value). A separate label/value pair could be added if needed.
- `Cancel` resets the form (after a confirm). There is no backend to cancel to.
- "Title / Description / New Line / Page Break / Hidden / State / City" are
  treated as real, droppable field types (not just decoration) so the schema can
  represent a complete form.
- Hidden fields are shown as a labelled placeholder card on the canvas so they
  can still be selected and configured, even though they wouldn't be visible on
  the real rendered form.

## Sample JSON output

This is exactly what the **Next** button produces (copied from the modal):

```json
{
  "title": "Customer onboarding",
  "submitUrl": "/forms/submit",
  "fields": [
    {
      "id": "fmq6le7jynuli",
      "type": "text",
      "label": "Full name",
      "placeholder": "Jane Doe",
      "defaultValue": "",
      "minChars": null,
      "maxChars": null,
      "required": true
    },
    {
      "id": "fmq6le7k02kg2",
      "type": "email",
      "label": "Email Input",
      "placeholder": "name@example.com",
      "defaultValue": "",
      "required": false
    },
    {
      "id": "fmq6le7k2kap4",
      "type": "dropdown",
      "label": "Country",
      "options": ["United States", "India", "Germany"],
      "required": false
    },
    {
      "id": "fmq6le7k4nfju",
      "type": "checkbox",
      "label": "Checkboxes",
      "options": ["Option 1", "Option 2", "Option 3"],
      "required": false
    }
  ]
}
```

Only the keys relevant to a given field type are included (e.g. `options` only
appears on choice-based fields, `minChars`/`maxChars` only on text fields).
