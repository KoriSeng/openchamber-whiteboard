---
name: whiteboard-review
description: Create grounded, code-anchored Whiteboard visual reviews and data-flow walkthroughs using whiteboard_* tools, and offer a brief review prompt after substantial multi-file changes.
---

# Whiteboard Review & Visual Walkthroughs

Use OpenChamber Whiteboard's native `whiteboard_*` tools (`whiteboard_create_review`, `whiteboard_add_diagram`, `whiteboard_annotate_diff`, `whiteboard_add_decision`, `whiteboard_set_lenses`, `whiteboard_add_callout`, `whiteboard_export_artifact`, `whiteboard_list_reviews`) whenever the user wants to visually understand a codebase flow or inspect a branch/PR diff.

## Core Grounding Rule

Diagrams and summaries are **claims to be verified**, never unverified assertions:
- Every modified diagram `node` and `edge` should include an `anchor` (`filePath`, `startLine`, optional `endLine`, optional `symbol`) pointing to real lines you actually read.
- Use clear component names (`service`, `component`, `database`, `actor`, `function`, `entity`) and concise factual `summary` text.
- Record autonomous design choices (`agent-autonomous` vs `user-directed`) and rejected alternatives in `whiteboard_add_decision`.

## Workflow 1: Branch / PR Visual Review (`mode: "diff"`)

1. Run read-only `git diff` / `git log` to inspect what changed against the base branch (e.g. `main` or `HEAD~1`).
2. When Live Loop decision tracking is active (or a branch review already exists), call `whiteboard_list_reviews` first and reuse the existing branch review ID instead of creating duplicate reviews per decision; otherwise call `whiteboard_create_review` with `mode: "diff"`, `baseRef`, `headRef` (defaults to `"HEAD"`), and a factual `summary`. Pass known grouping `tags` (see [Tags](#tags)) when the task, PR/MR, or repo is known.
3. Call `whiteboard_add_diagram` (`architecture`, `sequence`, or `er`) with `changeStatus` (`added`, `modified`, `deleted`, `unchanged`) and accurate `anchor`s on nodes and edges.
4. For large or non-obvious modified functions, call `whiteboard_annotate_diff` with short pseudocode gists so the reviewer can read intent before expanding the raw diff.
5. Call `whiteboard_add_decision` for key implementation trade-offs or assumptions, and `whiteboard_add_callout` for breaking changes, migrations, or security invariants. Optionally call `whiteboard_set_lenses` to group large diffs into logical review chapters.

## Workflow 2: Explain Codebase Data Flow (`mode: "explain"`)

When asked to explain how an existing flow or subsystem works:
1. Read the actual call chain across files first.
2. Call `whiteboard_create_review` with `mode: "explain"` and `summary: "Data flow: <topic>"` (leave `baseRef` empty). Pass known grouping `tags` (see [Tags](#tags)) when relevant.
3. Call `whiteboard_add_diagram` (`type: "sequence"` or `"architecture"`) with sequential `order` (`1, 2, 3...`) on edges and exact `anchor`s on every node and edge.

## Tags

`whiteboard_create_review` accepts optional `tags` (`"<kind>:<value>"`, up to 32 per review):
- **Automatic tags:** the tool always adds `project:<directory basename>` and `date:<local YYYY-MM-DD>`, plus `session:<id>` when the tool context exposes a session id. Do not hand-write these.
- **Kinds:** conventions are `task`, `pr`, `repo`, `session`, `project`, `date`, `user`; custom kinds must match `[a-z][a-z0-9-]{0,15}`, and values cannot contain control characters, `:` or `\` (max 120 chars; `date` must be `YYYY-MM-DD`).
- **Pass known sources explicitly:** task/work item → `task:<id>`, PR/MR → `pr:<n>`, repository → `repo:<name>`, session → `session:<id>`. When the tool context does not expose the session id, pass `session:<id>` yourself.
- **Project defaults:** `<projectDir>/.openchamber/whiteboard.json` may define `defaultTags: string[]` (read-only, max 16, 64 KB cap); they are merged automatically on create. Merge order is explicit tags → `defaultTags` → auto tags, deduped first-wins, and auto tags are always kept.
- **Listing:** `whiteboard_list_reviews` accepts `tag: "<kind>:<value>"` to filter, and `allProjects: true` to scan every project store.
- **Note:** `project:` uses the directory basename, so different directories sharing the same basename (for example `/a/app` and `/b/app`) group together.

## Post-Implementation Offer (Substantial Changes Only)

After you finish an implementation, refactor, or worktree task that modifies **3 or more logic files** (excluding trivial edits, pure Q&A, or docs/test-only updates) and no Whiteboard review was created during the task:
- Append **one brief closing sentence** offering to create a Whiteboard visual review (for example: *"Want me to map these changes onto a Whiteboard visual review with code anchors?"*).
- Do **not** auto-generate a review unasked, and do **not** ask after small 1–2 file edits.

## Exporting for PR / MR Artifacts (On Request Only)

Only when the user asks to export, download, or attach a review for a PR/MR or offline review, call `whiteboard_export_artifact` (`format: "html"` or `"markdown"`) instead of hand-writing HTML or Markdown.
