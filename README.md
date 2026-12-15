# openchamber-whiteboard

Native [OpenChamber](https://openchamber.dev) extension (`@openchamber/sdk`) providing a read-only visual review canvas, code-anchored architecture/sequence/ER diagrams, `web-tree-sitter` AST-aware semantic diffs, pseudocode folding, and an autonomous decision log for reviewing AI-generated changes inside local or remote Coder workspaces.

Inspired by [`devdotfast/whiteboard`](https://github.com/devdotfast/whiteboard) and built for [`openchamber/openchamber`](https://github.com/openchamber/openchamber).

## Core Principles

- **Read-Only Claim Verification:** Every diagram node, edge, and decision entry carries `CodeAnchor`s (`filePath`, `startLine`, `endLine`, `symbol`) so reviewers can click any element to inspect the real code diff and line-numbered source snippet.
- **Coder-Safe Proxy Architecture:** The UI never fetches loopback `127.0.0.1` URLs directly. All UI ↔ service requests route through OpenChamber's authenticated `host.serviceRequest` proxy.
- **Zero-Config Agent Integration:** Bundles a native `contributes.opencodePlugin` (`plugin/index.js`) with zero external runtime dependencies, exposing `whiteboard_create_review`, `whiteboard_add_diagram`, `whiteboard_annotate_diff`, `whiteboard_add_decision`, and `whiteboard_list_reviews`.
- **Pre-Bundled Delivery:** Committed bundles (`panel/main.js`, `page/main.js`, `page/main.css`, `service/main.js`, `service/wasm/*.wasm`, `plugin/index.js`) load directly without runtime compilation.

## Architecture

| Component | Path | Bundle Format | Role |
| :--- | :--- | :--- | :--- |
| **OpenCode Plugin** | `plugin/index.js` | Bare ESM (Node built-ins only) | Registers all 5 `whiteboard_*` tools for reviews, diagrams, pseudocode gists, and decisions |
| **Background Service** | `service/main.js` + `service/wasm/*.wasm` | ESM Node bundle + WASM | Loopback HTTP server (`127.0.0.1`, Bearer auth), safe `execFile` Git diffs, `web-tree-sitter` AST hunk symbol mapping, hunk classification |
| **Rail Panel** | `panel/main.js` | Browser IIFE | Sidebar review list, session action handler, attachment chip & selection persistence |
| **Full-Screen Page** | `page/main.js` + `page/main.css` | Browser IIFE + CSS | Resizable split-pane React Flow + ELK.js canvas (wrapped edge labels, dynamic node cards), Diff Drawer (filter pills, pseudocode folding, AST chips), Decision Log, and one-click "Ask Agent About This" |

Reviews are stored per project hash at `~/.config/openchamber/whiteboard/<sha256(projectDir).slice(0,16)>/<reviewId>.json`.

## Installation in OpenChamber

1. Open OpenChamber (`>= 2.7.0`) and go to **Settings → Extensions → Add**.
2. Select this repository folder (or install from its Git URL / ZIP).
3. Approve the requested capabilities (`files`, `service`, `opencodePlugin`).
4. Use **"Explain changes in Whiteboard"** from a session menu or inside the Whiteboard panel/page, select a review, and open **Whiteboard Review** from the Extension pages menu.

## Development

```bash
npm install
npm run typecheck
npm run build
npm run check
npm test
```

## Implemented Milestones

- **v0.1 (MVP):** End-to-end plugin tools, authenticated loopback Git diff service, rail panel, and split-pane React Flow + ELK.js canvas with click-to-verify code snippets.
- **v0.2:** Semantic diff pseudocode folding (`whiteboard_annotate_diff` + **"Show Raw Diff"** toggle), category filter pills (`All`, `Logic Only`, `Tests`, `Docs`), and `web-tree-sitter` AST symbol mapping (TypeScript, TSX, JavaScript, Python, Go, plus heuristic fallback).
- **v0.3:** Autonomous Decision Log (`whiteboard_add_decision` + `DecisionLog` tab with clickable `CodeAnchor` chips) and **"Ask Agent About This"** claim challenge loop via `host.attach` + `host.compose`.
- **v0.4:** **Explain Data Flow** mode (no Git diff required), live `fs.watch` mid-turn canvas refresh, step-by-step **Prev/Next** flow walkthrough, full plain-English node labels (`Component`, `Service`, `Entity`, etc.), and fixed MiniMap, auto-fit, and themed React Flow controls.

## License

MIT — see [LICENSE](./LICENSE).
