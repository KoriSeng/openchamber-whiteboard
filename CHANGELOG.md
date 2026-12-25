# Changelog

All notable changes to `openchamber-whiteboard` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **Review tags (`tags?: string[]`):** Optional `<kind>:<value>` tags on review JSON (whitelisted kinds `task`, `pr`, `repo`, `session`, `project`, `date`, `user`, custom kinds matching `[a-z][a-z0-9-]{0,15}`, max 32 tags per review), validated in shared `src/shared/tags.ts` and persisted only when non-empty. Old reviews without `tags` remain valid with zero migration.
- **Auto tags, project defaults & tag editing:** `whiteboard_create_review` and `POST /reviews` accept `tags` and `sessionId`, always merge auto `project:<basename>` and `date:<local YYYY-MM-DD>` (plus `session:<id>` when available) with read-only `.openchamber/whiteboard.json` `defaultTags` (max 16, 64 KB cap), keeping auto tags reserved under the 32-tag cap. New service routes `GET /default-tags?dir=`, `GET /all-reviews[?tag=]` (full-page cross-project tag view only — the sidebar panel stays on `GET /reviews?dir=&tag=`), `POST /reviews/:id/tags?dir=` (add/remove with 32-tag limit and project-dir equality check), `GET /reviews?dir=&tag=`, and the 25th service error code `INVALID_TAGS` with messages in all 17 locales.
- **Panel By Project / By Tags views:** The panel persists `listViewMode` and `groupKind` in `host.storage`, groups the current project's reviews by kind in the By Tags view (`task` first, otherwise the kind with the most tagged reviews, ties lexicographic; unassigned group last — following the active directory without switching projects), and adds tag chips with inline add/remove, chip/title filtering, an "only current" default-tag filter, group collapse/stats, read-only chips in the project list, and a full-width list on narrow pages. The full page (**Pages → Whiteboard Review**) keeps the cross-project By Tags grouping, source-project pills and project counts; the panel hides the source-project pill and the project count (showing only the review count).
- **Plugin tools:** `whiteboard_list_reviews` gained `tag`; `whiteboard_create_review` gained `tags` and returns the merged `tags`; `whiteboard_list_reviews` summaries include `tags`.

## [0.9.3] - 2026-12-24

### Added
- **All 17 OpenChamber locales:** English, 简体中文, 繁體中文, Deutsch, Français, Nederlands, Українська, Español, Português (Brasil), 한국어, Polski, 日本語, Türkçe, العربية, עברית, Italiano and Galego, one dictionary per language in `src/shared/locales/`. The **Language** selector lists every locale by its own name. **The 15 new dictionaries are machine translated and have not been reviewed by native speakers**; each file says so in its header. 简体中文 stays as contributed in [#11](https://github.com/KoriSeng/openchamber-whiteboard/pull/11).
- **Right-to-left support for Arabic and Hebrew:** the page and the HTML export set `dir="rtl"`; code, diffs, file paths and the diagram canvas stay left-to-right.
- Dictionary tests: exact key set and order, no empty values, matching placeholders, protected product and code terms kept verbatim, and a type-only import rule.

### Fixed
- **`Auto` language now follows the OpenChamber app language:** `Auto` used to read only the browser's language tags. It now uses the host language (`HostReadyContext.locale`) and updates live when the user changes it (`host.onLocale`), falling back to browser tags on hosts that send none. The sidebar tab label and page title come from the manifest and are not affected (host limitation).

### Changed
- **Locale ids:** locales are now OpenChamber BCP 47 tags (`zh-CN`, `zh-TW`, `pt-BR`, ...). A stored legacy `zh` preference loads as `zh-CN`; unknown stored values become `Auto`. Traditional Chinese hosts (`zh-TW`, `zh-HK`, `zh-MO`, `zh-Hant*`) now get `zh-TW` instead of falling back to English, and `iw` maps to `he`.
- `Auto` falls back from a regional tag to its base language (`de-AT` to `de`), and `pt-*` to `pt-BR`.

### Known limits
- The sidebar tab label ("Whiteboard") and page title ("Whiteboard Review") come from the extension manifest, which OpenChamber treats as static text, so they stay English.
- Composer prompts sent to the agent are localized for English and 简体中文 only; other locales get the English prompts.
- Agent-tool exports from the OpenCode plugin (`whiteboard_export_artifact`) stay English.
- Right-to-left layout has not been checked visually.

## [0.9.2] - 2026-12-24

### Added
- **Simplified Chinese (`zh`) locale:** Shared EN/ZH message catalogue (`src/shared/i18n.ts`), a **Language** selector (`Auto | English | 简体中文`) persisted in `host.storage` as `uiLocale`, localized panel/canvas/Diff drawer/decision log/callouts/toasts, locale-aware HTML and Markdown exports, localized composer prompts, and stable service error `code`/`params` alongside the unchanged English `error` text. Default locale stays English. Contributed by [@smdd-laj](https://github.com/smdd-laj) in [#11](https://github.com/KoriSeng/openchamber-whiteboard/pull/11).
- **Simplified Chinese README (`README.zh-CN.md`)** with an `English · 简体中文` switcher in both READMEs, and a *Translations* policy in `CONTRIBUTING.md`.

### Fixed
- **Status bar emphasis and Markdown export labels under localization:** The logic-file count and git refs render in `<strong>` / `<code>` again, and Markdown callout severity and decision autonomy badges follow the locale.

### Changed
- Bumped `@openchamber/sdk` from 2.10.1 to 2.10.2 (runtime dependency, bundled into the pre-built artifacts) and `typescript` from 7.0.x to 7.1.2 (dev dependency).

## [0.9.1] - 2026-12-17

### Fixed
- **Sandbox-Safe File Exports in OpenChamber Web / Coder (`POST /reviews/:id/export`):** OpenChamber guest frames run with `sandbox="allow-scripts"` (without `allow-downloads`), causing browsers to silently block `<a download>` links for `.html` and `.md` exports. Replaced client-side Blob downloads with `POST /reviews/:id/export` (plus `writeExportArtifact` in `src/shared/storage.ts` and numeric-only `sanitizeExportLayouts` for UI ELK coordinates), writing directly to `~/.config/openchamber/whiteboard/<hash>/exports/<reviewId>.<ext>` outside the repo and showing a persistent toast with a one-click **Copy** button for the saved path. Updated `Export ▾` labels to **Save Markdown (`.md`)** and **Save Interactive HTML (`.html`)**.

## [0.9.0] - 2026-12-16

### Added
- **Self-Contained Interactive HTML Artifact Export (`src/shared/exportHtml.ts`):** Generates a compact, standalone `.html` reviewer page (pre-laid-out interactive SVG diagrams + Swimlane sequences, Light/Dark theme, coverage/unexplained counters, Callouts, Decision Log filters, Diff Lenses, Pseudocode Summaries, and raw diffs) with strict `<meta>` CSP, XSS-safe DOM rendering (zero `innerHTML`, zero `localStorage`, zero network calls), and zero local path leakage—ready for GitHub PR Artifacts (`gh pr-artifact`), GitLab MR artifacts (`artifacts:expose_as`), or offline review.
- **Unified `Export ▾` Top-Bar Menu (`src/page/main.tsx`):** Consolidated `Copy MD` and `Export .md` into a single **Export ▾** dropdown offering **Copy Markdown**, **Download Markdown (`.md`)**, and **Download Interactive HTML (`.html`)** using pre-computed ELK layouts.
- **Service Endpoint & Agent Tool:** Added `GET /reviews/:id/export?dir=...&format=html|markdown` in `src/service/main.ts` and opt-in `whiteboard_export_artifact` tool in `src/plugin/index.ts` (enforcing relative path-traversal and symlink checks), plus PR/MR sharing documentation in `README.md` and `skills/whiteboard-review/SKILL.md`.

## [0.8.0] - 2026-12-15

### Added
- **Toggleable Decision Tracking (`On Demand` vs. `Live Loop`):** Added `contributes.instructions: true`, `POST /instructions` (`createServiceHost().setInstructions`), renamed Whiteboard's header **Auto** button to **Settings**, and added a **Decisions: `On Demand | Live Loop`** toggle inside the **Settings** bar (`host.storage`) so OpenCode can optionally log non-trivial `agent-autonomous` decisions mid-session via `whiteboard_add_decision` without requesting `transcript` or `conversation` capabilities.
- **Explicit Known-Limitation Docs for Quick Draft:** Documented across `README.md`, `SECURITY.md`, the **Settings** bar, **Quick Draft** tooltips, and the `DecisionLog` empty state that Small Model **Quick Draft** only inspects `git diff` and cannot capture chat decisions by design.

### Security
- **Strict Server-Side `POST /reviews` Sanitization:** Added field-by-field sanitization (`sanitizeIncomingDiagrams`, `sanitizeIncomingDecisions`, `sanitizeIncomingCallouts`, `sanitizeIncomingAnchor`, `sanitizeIncomingOverrides`) rejecting traversal anchors (`..`/absolute paths), dropping dangling edges, and bounding sizes before atomic review persistence.

## [0.7.2] - 2026-12-15

### Fixed
- **Coder `SameSite=Lax` Proxy Compatibility (`page/index.html` Inlining):** Bundled the React Flow + ELK UI CSS and JS directly into a single self-contained `page/index.html` (with build-time `</style` / `</script` escaping and stale `page/main.js` / `page/main.css` cleanup). This eliminates all iframe subresource HTTP fetches that browsers block under OpenChamber's opaque-origin `sandbox="allow-scripts"` iframe when behind `SameSite=Lax` cookie-authenticated proxies like Coder (`share = "owner"`).

### Changed
- **Build & Packaging Validation:** Updated `scripts/check.mjs` to enforce zero external subresource links in `page/index.html`, added `tests/inlinedPage.test.mjs`, updated CodeQL `paths-ignore` to `page/index.html`, and documented the single-file proxy invariant in `README.md` and `SECURITY.md`.

## [0.7.1] - 2026-12-15

### Added
- **OpenChamber Small Model Integration:** Added `capabilities: ["model"]`, **Quick Draft** (`host.generate` + `GET /diff-preview` + `POST /reviews` with grounded anchor/edge validation and `onLateGenerateResult` recovery), and per-file **Summarize (Small Model)** / **Re-summarize** (`POST /reviews/:id/overrides`) in `DiffDrawer`.
- **Bundled OpenCode Skill (`contributes.skills`):** Added `skills/whiteboard-review/SKILL.md` so OpenCode naturally uses all 7 `whiteboard_*` tools and offers a brief review prompt after substantial multi-file work (3+ logic files).
- **Post-Turn Auto-Review Setting & Unified Workspace Bar:** Added `GET /change-status`, `Off` / `Nudge` / `Auto Draft` settings with configurable `minLogicFiles` threshold (`host.storage`), rail icon badge (`host.setBadge`), and consolidated the header into a single morphing workspace bar (`status` / `explain` / `settings`) with calm vs amber nudge states.

### Fixed
- **Fork-Safe CodeQL Workflow:** Gated `CodeQL` in `.github/workflows/codeql.yml` on public repos (and upstream schedule) or `vars.ENABLE_CODEQL == 'true'` so private/internal Enterprise mirrors without GHAS stay green.

## [0.7.0] - 2026-12-15

### Added
- **Forge-Agnostic Markdown + Mermaid Export:** Added `exportReviewToMarkdown` (`src/shared/exporter.ts`) plus **Copy MD** and **Export .md** header actions rendering fenced Mermaid `flowchart` / `sequenceDiagram` blocks, callouts, decisions, and lens-grouped file diff summaries ready for any Git forge or doc.
- **Stacked Reviews:** Added `parentReviewId` and `stackOrder` on `whiteboard_create_review`, cycle-safe `orderStackedReviews` helper in storage, and indented stack hierarchy rendering in both the rail list view and review selector.
- **Marketplace Readiness & Updated Visuals:** Updated `README.md`, `SECURITY.md`, `docs/hero.png`, and `docs/demo.gif` for full `v0.7.0` OpenChamber Marketplace release readiness.

## [0.6.0] - 2026-12-15

### Added
- **Direct-Render Rail Panel & Multi-Project Page Switcher:** Unified `contributes.panel` and `contributes.page` onto the responsive canvas bundle so clicking any review in the sidebar opens its interactive diagram immediately in place without requiring an extra page switch. Added `GET /projects` (`listProjects()`) and a header project selector on the top-level **Whiteboard Review** page while keeping the session-scoped right rail strictly pinned to the active workspace.
- **Swimlane Sequence View (`SequenceCanvas`):** True vertical-lifeline sequence renderer with **Swimlane | Graph** toggle for `sequence` diagrams, sticky participants, self-call loops, and zero-overlap horizontal step rows with Walkthrough controls.
- **Callouts & Risk Cards:** Added `whiteboard_add_callout` (`info` / `warning` / `breaking` / `security`) and collapsible `CalloutsBanner` with clickable code anchors.
- **Reverse Lookup & Keyboard Ergonomics:** Added `Canvas` highlight toggles in `DiffDrawer` to light up referencing nodes/edges on the canvas, symbol/file quick filter, and `/` + `Escape` keyboard shortcuts.
- **Language-Neutral AST & `.gitattributes`:** Added Tree-sitter Rust & Java WASMs alongside TS/TSX/JS/Python/Go, expanded linear-time heuristics for C#, Kotlin, Swift, Ruby, and other languages, and added `.gitattributes` `linguist-generated` / `linguist-vendored` classification support.

## [0.5.0] - 2026-12-15

### Added
- **Verification Progress Tracking:** Per-file checkmarks and `Verify Logic` / `Reset` controls in `DiffDrawer` persisted across sessions via `host.storage`.
- **Unexplained Changes Detection:** Automatically cross-references modified logic files against every diagram node, edge, decision, and pseudocode override, flagging unreferenced logic files with an `Unexplained` filter pill and one-click `Ask Agent` follow-up.
- **Stale-Review Detection:** Records `headSha` during `whiteboard_create_review` and displays an outdated commit counter (`Stale (+N commits) • Refresh`) with a one-click refresh prompt when the branch advances.
- **Diff Lenses:** Added `whiteboard_set_lenses` plugin tool and lens chapter pills in `DiffDrawer` using linear-time path/glob matching.

### Fixed
- Prevented parallel edge label overlap while dragging nodes by using canonical pair-normal directions and angle-aware, measured label clearance in `buildCurvedParallelPath`.

## [0.4.2] - 2026-12-15

### Added
- Exact single-pass node card and edge label sizing via `@chenglou/pretext`, with deterministic character-count fallback in non-canvas environments.
- GitHub SLSA Build Provenance Attestation (`actions/attest@v4`) for release ZIP archives, plus verification instructions in `SECURITY.md`.
- Grouped Dependabot configuration covering production dependencies, development dependencies, and GitHub Actions.

### Fixed
- Eliminated TOCTOU file reads in `src/service/git.ts` and `src/service/ast.ts` by introducing single file-descriptor reads (`readSafeProjectFile`).
- Upgraded CodeQL Action to `@v4` with `paths-ignore` for pre-bundled outputs (resolving all code scanning alerts).
- Upgraded `@xyflow/react`, `elkjs`, `esbuild`, `typescript`, `@types/node`, and GitHub Actions dependencies.

## [0.4.1] - 2026-12-15

### Fixed
- Rendered true ELK.js orthogonal edge routes (`sections`) and collision-free label placements (`labels[0]`), fixing overlaps on parallel and back-edges.
- Switched edge label wrapping to `wordBreak: 'normal'` with `overflowWrap: 'break-word'` so long identifiers do not split trailing letters.
- Tightened layer margins in ELK to eliminate unnecessarily wide horizontal gaps.

### Added
- **Compact | Wide** layout density toggle in the review header (persisted via `host.storage`).
- Parallel-edge label separation and density sizing regression tests in `tests/v04.test.mjs`.
- `THIRD_PARTY_NOTICES.md` generated from bundled `esbuild` metafiles (`npm run notices`).
- GitHub Actions CI, CodeQL security scanning, automated release ZIP packaging, Dependabot, issue/PR templates, `CONTRIBUTING.md`, `SECURITY.md`, and `CODE_OF_CONDUCT.md`.

## [0.4.0] - 2026-12-15

### Added
- **Explain Data Flow** mode (`mode: 'explain'` in `whiteboard_create_review` without requiring `baseRef`), plus **Explain Flow…** prompt inputs in the panel and page.
- Floating **Walkthrough (Prev / Next / Reset)** bar on the canvas and `FlowWalkthrough` side drawer tab.
- Live `fs.watch` refresh in `service/main.js` (200 ms debounced) emitting `whiteboard:refresh` mid-turn as the agent writes diagrams.

### Fixed
- Added explicit top-level numeric `width` / `height` on React Flow nodes and `onNodesChange` wiring so `<MiniMap>` renders color-coded node thumbnails and viewport outline.
- Added `ViewportController` auto-`fitView` after async ELK layout and themed React Flow zoom controls (`src/page/canvas.css`).
- Replaced `CMP`/`SVC`/`DB`/`ACT`/`FN`/`ENT` abbreviations with full plain-English kind badges.

## [0.3.0] - 2026-12-15

### Added
- **v0.2 Semantic Diffs:** `whiteboard_annotate_diff` plugin tool, `web-tree-sitter` WASM AST hunk symbol mapper (`service/wasm/*.wasm` for TypeScript, TSX, JavaScript, Python, Go + heuristic fallback), category filter pills, and **Pseudocode Summary** cards with **Show Raw Diff** toggle.
- **v0.3 Decision Log & Claim Challenge:** `whiteboard_add_decision` plugin tool, `DecisionLog` drawer tab with autonomy filter pills and clickable anchor chips, and **Ask Agent** / **Ask Agent About This** pushback loop via `host.attach` + `host.compose`.
- Resizable split-pane divider and two-row scrollable diagram header.

## [0.1.0] - 2026-12-15

### Added
- Initial OpenChamber extension MVP: `whiteboard_create_review`, `whiteboard_add_diagram`, `whiteboard_list_reviews`, authenticated loopback Git diff service, rail panel, and split-pane React Flow + ELK.js page.
