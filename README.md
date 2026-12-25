<div align="center">

# openchamber-whiteboard

**Code-anchored visual review canvas, swimlane sequence diagrams, verification coverage, and Tree-sitter semantic diffs — natively inside OpenChamber.**

**English** · [简体中文](./README.zh-CN.md)

[![CI](https://github.com/KoriSeng/openchamber-whiteboard/actions/workflows/ci.yml/badge.svg)](https://github.com/KoriSeng/openchamber-whiteboard/actions/workflows/ci.yml)
[![CodeQL](https://github.com/KoriSeng/openchamber-whiteboard/actions/workflows/codeql.yml/badge.svg)](https://github.com/KoriSeng/openchamber-whiteboard/actions/workflows/codeql.yml)
[![Release](https://img.shields.io/github/v/release/KoriSeng/openchamber-whiteboard)](https://github.com/KoriSeng/openchamber-whiteboard/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![OpenChamber](https://img.shields.io/badge/OpenChamber-%3E%3D%202.7.0-3b82f6.svg)](https://openchamber.dev)
[![OpenCode](https://img.shields.io/badge/OpenCode-%3E%3D%202.2.0-8b5cf6.svg)](https://opencode.ai)

<p>
  <img src="./docs/demo.gif" alt="openchamber-whiteboard interactive walkthrough demo" width="100%" />
</p>

[Static screenshot](./docs/hero.png) · [Technical Design Doc](./OPENCHAMBER_WHITEBOARD_TDD.md) · [Security & Attestation](./SECURITY.md) · [Report Issue](https://github.com/KoriSeng/openchamber-whiteboard/issues)

</div>

---

## Why `openchamber-whiteboard`?

Reviewing large AI-generated changes or unfamiliar modules inside remote **Coder workspaces** shouldn't require reverse SSH tunnels or trusting walls of prose. `openchamber-whiteboard` brings the visual verification workflow of [`devdotfast/whiteboard`](https://github.com/devdotfast/whiteboard) natively into [`openchamber/openchamber`](https://github.com/openchamber/openchamber):

- **Verify Claims Against Real Code:** Every node, edge, callout, and decision carries a `CodeAnchor` (`filePath`, `startLine`, `endLine`, `symbol`). Click any element to jump straight to its Git diff and line-numbered source snippet.
- **Zero Direct Loopback URLs (Coder-Safe):** All UI ↔ service calls route through OpenChamber's authenticated `host.serviceRequest` proxy—works out of the box behind Coder HTTPS web proxies and enterprise firewalls.
- **Zero-Config OpenCode Plugin:** Installing one extension automatically registers all `whiteboard_*` agent tools via `contributes.opencodePlugin` (zero external runtime npm dependencies).
- **Pre-Bundled Delivery:** Committed bundles (`page/index.html` as a self-contained single-file HTML bundle with inlined CSS & JS, `service/main.js`, `service/wasm/*.wasm`, `plugin/index.js`) load immediately with no runtime compile step.
- **Coder & `SameSite=Lax` Proxy Safe:** OpenChamber renders extension frames with `sandbox="allow-scripts"` (opaque `null` origin), which causes browsers to omit `SameSite=Lax` session cookies (such as Coder's `coder_signed_app_token`) on separate `.css`/`.js` subresource fetches. Because `page/index.html` inlines all CSS and JS with zero external asset requests, Whiteboard loads cleanly behind Coder `share = "owner"` proxies without weakening proxy or cookie settings.

---

## Key Features

| Feature | What It Does |
| :--- | :--- |
| **Direct-Render Panel & Multi-Project Page** | Click any review card in the **Whiteboard** rail panel to open its interactive diagram immediately in place (expanding seamlessly when maximized), or switch across projects from the global **Pages → Whiteboard Review** view (`GET /projects`). |
| **Review Tags & Tag View** | Optional review `tags` (`kind:value`) with automatic `project:` / `date:` / `session:` tags and inherited `.openchamber/whiteboard.json` `defaultTags`; panel **By Project / By Tags** views grouped by kind (auto: `task` first, else the busiest kind), inline chip add/remove, chip/title/current-tag filtering. The panel **By Tags** view shows only the current project (`GET /reviews?dir=&tag=`), while the full page (**Pages → Whiteboard Review**) keeps the cross-project **By Tags** view (`GET /all-reviews`, full page only). Also `GET /default-tags`, `POST /reviews/:id/tags`. |
| **Swimlane Sequence + ELK Graph Canvas** | Renders `sequence` diagrams as vertical-lifeline swimlanes (**Swimlane \| Graph** toggle) alongside deterministic React Flow + ELK + `@chenglou/pretext` auto-layout (`Compact \| Wide` density, MiniMap, **Prev / Next** Walkthrough bar). |
| **Verification & Unexplained-Changes Guard** | Track verified logic files across sessions, flag modified logic files not anchored anywhere in the review (`Unexplained` filter + 1-click **Ask Agent**), group files into **Diff Lenses**, and detect stale branches (`Stale (+N) • Refresh`). |
| **Multi-Language Tree-sitter AST & `.gitattributes`** | First-class WASMs for TypeScript, TSX, JavaScript, Python, Go, Rust, and Java plus linear-time heuristics for C#, Kotlin, Swift, Ruby, and more, alongside `.gitattributes` `linguist-generated` / `linguist-vendored` folding and Pseudocode Summaries. |
| **Callouts, Decision Log & Reverse Lookup** | Surfaces severity-coded `Callouts` (`security`, `breaking`, `warning`, `info`), `agent-autonomous` vs `user-directed` decisions, **Canvas** reverse-lookup highlights (`Diff → Diagram`), and `/` + `Escape` keyboard shortcuts. |
| **Forge-Agnostic Export (`Export ▾`) & Stacked Reviews** | Single **Export ▾** dropdown provides **Copy Markdown**, **Save Markdown (`.md`)** with Mermaid (`flowchart`, `sequenceDiagram`), and **Save Interactive HTML (`.html`)** (compact, self-contained SVG + diff/decision viewer safe inside sandboxed PR/MR iframes). Group multi-step work cleanly with `parentReviewId` / `stackOrder`. |
| **17-Language UI (Language setting)** | **Settings → Language** offers **Auto** plus every OpenChamber locale (English, 简体中文, 繁體中文, Deutsch, Français, Nederlands, Українська, Español, Português (Brasil), 한국어, Polski, 日本語, Türkçe, العربية, עברית, Italiano, Galego). **Auto** follows the OpenChamber app language, live. The UI, exported HTML and Markdown reports and service error messages follow the selected language; Arabic and Hebrew render right-to-left with code, diffs and diagrams kept left-to-right. All dictionaries except 简体中文 are **machine translated and not reviewed by native speakers**. Chat prompts for the agent are localized for English and 简体中文 only. English is the default. See [README.zh-CN.md](./README.zh-CN.md). |
| **Small Model Quick Draft, Bundled Skill & Auto-Review** | Generate reviews and per-file pseudocode summaries via OpenChamber's Small Model (**Quick Draft** / **Summarize**), ship the `whiteboard-review` skill (`contributes.skills`), and configure post-turn **Off \| Nudge \| Auto Draft** and **Decisions** preferences via the **Settings** button in Whiteboard's top bar and rail badge. |

---

## Architecture

```mermaid
flowchart LR
  Agent["OpenCode Agent<br/>(whiteboard_* tools)"] --> Plugin["OpenCode Plugin<br/>plugin/index.js"]
  Plugin --> Store[("Project JSON Store<br/>~/.config/openchamber/whiteboard/<hash>/")]
  Store <-->|"fs.watch + atomic JSON"| Service["Loopback Service<br/>127.0.0.1 + Bearer Auth<br/>git diff + web-tree-sitter"]
  Service <-->|"Authenticated Proxy"| Host["OpenChamber Host<br/>(Coder / Desktop / Web)"]
  Host <-->|"serviceRequest + postMessage"| UI["Sandboxed Guest UI<br/>Unified Rail Panel & Full-Screen Page"]
```

---

## Quick Start (Install in OpenChamber)

1. Open OpenChamber (`>= 2.7.0`) → **Settings → Extensions → Add**.
2. Install directly from Git URL:
   ```text
   https://github.com/KoriSeng/openchamber-whiteboard.git
   ```
   *(Or download `openchamber-whiteboard-v*.zip` from [GitHub Releases](https://github.com/KoriSeng/openchamber-whiteboard/releases), verify via `gh attestation verify`, or select your local cloned folder.)*
3. Approve the requested capabilities (`files`, `model`, `service`, `opencodePlugin`, `skills`, `instructions`).
4. In any workspace:
   - Click **Quick Draft** in the workspace bar for an instant Small Model review *(git diff only — does not capture chat decisions)*,
   - Click **Explain Flow** to trace any subsystem live via `fs.watch`,
   - Click **Review in Chat** / **"Explain changes in Whiteboard"** from a session menu for full agent-grounded diagrams and decision logs, or
   - Click **Settings** in Whiteboard's top bar *(OpenChamber's **Settings → Extensions** only manages capability approvals; Whiteboard stores its own preferences here)* to choose **Off | Nudge | Auto Draft** after multi-file turns and **On Demand | Live Loop** for decision tracking.
5. Click any review in the rail panel to view it directly, or open **Pages → Whiteboard Review** for full multi-project split-pane review.

---

## Decision Tracking Modes (On Demand vs. Live Loop) & Known Limitations

You can toggle how Whiteboard captures `agent-autonomous` vs. `user-directed` decisions under **Settings → Decisions** in Whiteboard's top bar:

<p>
  <img src="./docs/settings.gif" alt="Whiteboard Settings bar showing Post-turn automation (Off, Nudge, Auto Draft), Live Loop decision tracking, and the Quick Draft known limitation notice" width="100%" />
</p>

| Mode | How it works | Reads chat transcripts? | Captures Decisions? |
| :--- | :--- | :--- | :--- |
| **On Demand** *(Default — Review in Chat)* | Logs decisions retrospectively when you click **Review in Chat** inside the same coding session where changes were made (the agent still holds the conversation in context). Zero mid-loop tool overhead. | **No** | **Yes** *(when run in the coding session)* |
| **Live Loop** *(`Settings → Decisions: Live Loop`)* | Uses OpenChamber's `contributes.instructions` (`setInstructions`) to ask the agent to log major autonomous trade-offs mid-task via `whiteboard_add_decision` into the active branch review. Switching back to **On Demand** clears the instruction immediately. | **No** | **Yes** *(logged in-loop as the agent works)* |
| **Quick Draft** *(Small Model / Auto Draft — Known Limitation)* | Sends only `git diff` + AST symbol metadata to OpenChamber's stateless Small Model (`host.generate()`). Fast and cheap, **but cannot capture decision entries** (`decisions` will always be empty). | **No** | **No — Known Limitation by design** |

> [!NOTE]
> **Why Quick Draft cannot capture decisions (known limitation):** `openchamber-whiteboard` intentionally does **not** request OpenChamber's `transcript` or `conversation` capabilities, so the extension never reads your chat history. Because **Quick Draft** (and **Auto Draft**) only sees `git diff`, it cannot tell what the user directed vs. what the agent chose autonomously. Use **Review in Chat** (in the active coding session) or enable **Settings → Decisions: Live Loop** whenever you want decision logs populated.

---

## Agent Tools (`whiteboard_*`)

| Tool | Purpose |
| :--- | :--- |
| `whiteboard_create_review` | Creates a `diff` (`baseRef` → `headRef`, capturing `headSha`) or `explain` review, with optional `parentReviewId` and `stackOrder` for stacked reviews and optional `tags` (`kind:value`; auto `project:` / `date:` tags and `.openchamber/whiteboard.json` `defaultTags` are merged). |
| `whiteboard_add_diagram` | Adds an `architecture`, `sequence`, or `er` diagram with validated node/edge IDs, sequence `order`, and `CodeAnchor`s. |
| `whiteboard_annotate_diff` | Attaches or upserts readable `pseudocode` summaries (`high` / `medium` / `low` importance) per modified symbol. |
| `whiteboard_add_decision` | Records `agent-autonomous` or `user-directed` decisions with `rationale`, `alternativesConsidered`, and code `anchors`. |
| `whiteboard_set_lenses` | Organizes changed files into named topic chapters (**Diff Lenses**) with path/glob patterns. |
| `whiteboard_add_callout` | Adds severity-coded callouts (`info`, `warning`, `breaking`, `security`) anchored to source lines. |
| `whiteboard_export_artifact` | Exports a review on request to self-contained interactive `.html` or `.md` + Mermaid inside the review store or a safe project-relative path. |
| `whiteboard_list_reviews` | Lists saved reviews for the active project directory; supports an exact `tag` filter. |

---

## Sharing Reviews (PR / MR Artifacts & Offline)

Whiteboard intentionally stays forge-agnostic (zero GitHub/GitLab OAuth tokens or extra extension capabilities). Because OpenChamber renders extension iframes with `sandbox="allow-scripts"` (without `allow-downloads`, which silently blocks `<a download>` links on Web/Coder), **Export ▾ → Save** writes artifacts cleanly outside your repo to `~/.config/openchamber/whiteboard/<hash>/exports/<review-id>.<ext>` (matching `whiteboard_export_artifact` so `git status` stays clean) and shows a persistent toast with a one-click **Copy** button for the saved path:

- **GitHub Pull Request Artifacts (Public Preview):** Click **Export ▾ → Save Interactive HTML (`.html`)**, copy the path from the toast, and publish it from your terminal (or ask your agent via `whiteboard_export_artifact` + GitHub MCP `pull_request_artifacts`):
  ```bash
  gh pr-artifact publish <pr-number> --file <copied-export-path> --name "Whiteboard Review"
  ```
  *(Or choose **Copy Markdown** to paste Mermaid diagrams, callouts, and decisions directly into any PR description or comment—works on every GitHub plan and Enterprise/EMU org even without PR Artifacts enabled.)*
- **GitLab Merge Requests:** Save `.html` and expose it from `.gitlab-ci.yml` via `artifacts:expose_as` (adds a **"View exposed artifact"** link directly on the MR widget) or a GitLab Pages / Review App preview URL, or paste **Copy Markdown** into the MR description/notes.
- **Bitbucket / Forgejo / Offline Reviews:** Open the saved `.html` file directly in any browser (zero external requests, zero `localStorage`, safe inside `sandbox="allow-scripts"` iframes) or share the `.md` summary.

---

## Development & Verification

```bash
npm install
npm run typecheck
npm run build
npm run notices
npm run check
npm test
```

See [OPENCHAMBER_WHITEBOARD_TDD.md](./OPENCHAMBER_WHITEBOARD_TDD.md) for the initial architecture spec and [CHANGELOG.md](./CHANGELOG.md) for release notes.

## Credits & License

- Built for [`openchamber/openchamber`](https://github.com/openchamber/openchamber) (`@openchamber/sdk`)
- Inspired by [`devdotfast/whiteboard`](https://github.com/devdotfast/whiteboard)
- Simplified Chinese localization by [@smdd-laj](https://github.com/smdd-laj) ([#11](https://github.com/KoriSeng/openchamber-whiteboard/pull/11))
- Released under the [MIT License](./LICENSE)
- Third-party runtime dependencies bundled into pre-built artifacts (React Flow, ELK.js under EPL-2.0, `@chenglou/pretext`, React, D3 modules, `@openchamber/sdk`, `web-tree-sitter`, and Tree-sitter grammar WASMs) are attributed in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)
