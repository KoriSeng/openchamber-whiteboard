# openchamber-whiteboard

Native [OpenChamber](https://openchamber.dev) extension (`@openchamber/sdk`) providing a read-only visual review canvas, code-anchored architecture/sequence/ER diagrams, and classified Git diffs for reviewing AI-generated changes inside local or remote Coder workspaces.

Inspired by [`devdotfast/whiteboard`](https://github.com/devdotfast/whiteboard) and built for [`openchamber/openchamber`](https://github.com/openchamber/openchamber).

## Core Principles

- **Read-Only Claim Verification:** Every diagram node and edge can carry a `CodeAnchor` (`filePath`, `startLine`, `endLine`, `symbol`) so reviewers can click any element to inspect the real code diff and line-numbered source snippet.
- **Coder-Safe Proxy Architecture:** The UI never fetches loopback `127.0.0.1` URLs directly. All UI ↔ service requests route through OpenChamber's authenticated `host.serviceRequest` proxy.
- **Zero-Config Agent Integration:** Bundles a native `contributes.opencodePlugin` (`plugin/index.js`) with zero external runtime dependencies, automatically exposing `whiteboard_*` tools to OpenCode.
- **Pre-Bundled Delivery:** Committed bundles (`panel/main.js`, `page/main.js`, `page/main.css`, `service/main.js`, `plugin/index.js`) load directly without runtime compilation.

## Architecture

| Component | Path | Bundle Format | Role |
| :--- | :--- | :--- | :--- |
| **OpenCode Plugin** | `plugin/index.js` | Bare ESM (Node built-ins only) | Registers `whiteboard_create_review`, `whiteboard_add_diagram`, `whiteboard_list_reviews` |
| **Background Service** | `service/main.js` | ESM Node bundle | Loopback HTTP server (`127.0.0.1`, Bearer auth), safe `execFile` Git diffs, hunk classification |
| **Rail Panel** | `panel/main.js` | Browser IIFE | Sidebar review list, session action handler, selection persistence |
| **Full-Screen Page** | `page/main.js` + `page/main.css` | Browser IIFE + CSS | Split-pane React Flow + ELK.js canvas and classified diff/snippet drawer |

Reviews are stored per project hash at `~/.config/openchamber/whiteboard/<sha256(projectDir).slice(0,16)>/<reviewId>.json`.

## Installation in OpenChamber

1. Open OpenChamber (`>= 2.7.0`) and go to **Settings → Extensions → Add**.
2. Select this repository folder (or install from its Git URL / ZIP).
3. Approve the requested capabilities (`files`, `service`, `opencodePlugin`).
4. Use **"Explain changes in Whiteboard"** from a session menu (or ask the agent to create a Whiteboard review), select a review in the **Whiteboard** rail panel, and open **Whiteboard Review** from the Extension pages menu.

## Development

```bash
npm install
npm run typecheck
npm run build
npm run check
npm test
```

## Roadmap

- **v0.1 (MVP):** End-to-end plugin tools, authenticated loopback Git diff service, rail panel, and split-pane React Flow + ELK.js canvas with click-to-verify code snippets.
- **v0.2:** Semantic diff pseudocode folding (`whiteboard_annotate_diff`), category filter pills, and AST symbol mapping (`web-tree-sitter`).
- **v0.3:** Autonomous decision log (`whiteboard_add_decision`) and one-click "Ask Agent About This" claim challenge loop.

## License

MIT — see [LICENSE](./LICENSE).
