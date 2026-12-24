# Contributing to `openchamber-whiteboard`

Thank you for helping improve `openchamber-whiteboard`!

## Development Setup

Requirements: Node.js `>= 22` and npm.

```bash
git clone https://github.com/KoriSeng/openchamber-whiteboard.git
cd openchamber-whiteboard
npm install
npm run typecheck
npm run build
npm run check
npm test
```

## Architecture & Important Rules

1. **Pre-Bundled Delivery:** OpenChamber installs extensions without running `npm install` or compiling TypeScript. Whenever you edit files under `src/`, you **must** run `npm run build` and commit the updated bundles (`panel/main.js`, `page/main.js`, `page/main.css`, `service/main.js`, `service/wasm/*.wasm`, `plugin/index.js`). CI enforces zero drift via `git diff --exit-code`.
2. **Zero External Imports in `plugin/index.js`:** OpenCode loads `plugin/index.js` via bare ESM `import()`. It may import **only** `node:*` built-ins.
3. **Coder-Safe Proxy Communication:** Guest frames (`src/panel/`, `src/page/`) must communicate with `src/service/` exclusively through `host.serviceRequest(...)`—never fetch `127.0.0.1` directly.
4. **Service Security Invariants:** Keep `127.0.0.1` loopback binding, timing-safe `Authorization: Bearer` validation, strict Git ref regex checks with `execFile` (no shell interpolation), and `resolveSafeProjectPath` traversal checks.
5. **Third-Party Notices:** If you add or update runtime dependencies, run `npm run notices` to regenerate `THIRD_PARTY_NOTICES.md`.

## Pull Requests

- Keep PRs focused and well-tested (add coverage in `tests/`).
- Ensure all checks in `.github/pull_request_template.md` pass before requesting review.
- By contributing, you agree that your contributions will be licensed under the [MIT License](./LICENSE).

## Crediting Contributors

We credit everyone whose work ships, including when a maintainer has to build on a contributor's PR.

- **Keep authorship in git.** When we take over, stack on, or fix up a contributor's PR, keep their original commits unchanged in the history. Add a `Co-authored-by: Name <email>` trailer to any follow-up commit that builds on their work. Do not squash their commits into ours without keeping the trailer.
- **CHANGELOG.** Name the contributor by GitHub handle and link their PR in the entry for the change (`Contributed by [@handle](https://github.com/handle) in [#N](...)`).
- **README.** Add notable contributions to the *Credits & License* section.
- **Thank them on the PR.** If their PR is closed in favor of a stacked or replacement PR, say so in a comment and link the merged PR.

## Translations

- `README.md` is the canonical English README. Translated READMEs (`README.<locale>.md`, for example `README.zh-CN.md`) link back to it and say that English wins if they disagree.
- Add or change a translation only if you (or a reviewer on the PR) read the language natively. We do not merge unreviewed machine translations.
- **Exception (v0.9.3, internal use):** the 15 dictionaries in `src/shared/locales/` other than `zh-CN.ts` were machine translated and have not been reviewed by native speakers. Each file says so in its header. Corrections from native speakers are welcome and, once a file is reviewed, its header should be updated. The exception does not apply to READMEs or to new languages.
- When you change `README.md`, update the translations in the same PR, or open an issue labelled `translation` listing what is out of date.
- UI strings live in `src/shared/i18n.ts` (English) and `src/shared/locales/<tag>.ts` (one file per language, `import type` only, `satisfies Record<MessageKey, string>`). Use the exact UI labels from that file when a README names a button or setting.
