# iFlow Visualizer (sapvibecode)

Upload an SAP Cloud Integration (CPI) iFlow and see it drawn as an interactive, animated diagram that looks like the CPI editor. No AI and no backend: the file is parsed in your browser and never leaves it.

## What it shows

- Pools for the integration process and the local integration processes, laid out with the coordinates stored in the iFlow
- Every step, colored by category (transformation, script, mapping, routing, external call, process call, persistence) with an icon, plus the script file or mapping name under it
- Routers with their route names, conditions, and the default route
- Sender and receiver systems, with adapter channels (HTTPS, OData, HTTP, ProcessDirect, SFTP and others) as colored dashed links
- Exception subprocesses
- Click any step to see its details: Groovy/JS source with a Copy button, Content Modifier header and property tables, Write Variables, router conditions, called processes, and channel settings with `{{externalized}}` parameters resolved from `parameters.prop`
- A summary sidebar: processes, step types (click to highlight), channels, scripts used, unused scripts, and parameters
- Search (`/`), animated message flow, zoom and pan, and Export to SVG
- Values whose names look like secrets (token, password, secret, API key) are masked

## Supported inputs

- An iFlow export `.zip` (from *Download* in CPI), or a package `.zip` that contains iFlow zips
- A single `.iflw` file, optionally with its scripts selected alongside it

## Run locally

It is a static site with no build step. Open `index.html` in a recent Chrome, Edge, Firefox or Safari, or serve the folder:

```bash
npx serve .
```

Add `#demo` to the URL to load the built-in demo iFlow.

## Deploy

Any static host works. On Vercel, import the repository with the framework preset set to **Other**, leave the build command empty, and keep the output directory as the repository root.

## Files

| File | Role |
| --- | --- |
| `js/zip.js` | Minimal ZIP reader (stored and deflate, nested zips) |
| `js/parser.js` | iFlow BPMN XML parser into a model |
| `js/renderer.js` | SVG renderer: shapes, icons, edges, animation |
| `js/app.js` | UI: upload, pan and zoom, details panel, search, export |
| `js/demo.js` | Synthetic demo iFlow (no customer data) |
