# Security Policy

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `0.7.x` | Yes |
| `0.5.x – 0.6.x` | Security fixes only |
| `< 0.5.0` | No — please upgrade to the latest `0.7.x` release |

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report vulnerabilities privately via GitHub's **Private Vulnerability Reporting** ("Security → Advisories → Report a vulnerability" on `KoriSeng/openchamber-whiteboard`) or email `kori.seng@icloud.com` with:

- Affected component (`plugin`, `service`, `panel`, `page`, or packaging)
- Reproduction steps or proof of concept
- Potential impact

You can expect an acknowledgment within 72 hours and a coordinated fix/advisory plan once verified.

## Extension Security Invariants

`openchamber-whiteboard` enforces the following boundaries:

- **Loopback Isolation:** `service/main.js` binds strictly to `127.0.0.1` and requires timing-safe `Authorization: Bearer <OPENCHAMBER_SERVICE_TOKEN>` verification on every endpoint.
- **No Shell Interpolation:** Git commands execute exclusively via `child_process.execFile("git", ...)` with strict ref validation (`isValidGitRef` rejects leading `-`, `..`, and control characters).
- **Path & Symlink Containment:** File snippet and diff filters validate relative paths and `fs.realpathSync` containment inside the active `projectDir`, returning `403 Forbidden` on traversal attempts.
- **Zero Direct Browser Loopback Access:** Guest iframes communicate solely through OpenChamber's authenticated `host.serviceRequest` bridge.
- **Single-File Inlined Guest Page (`SameSite=Lax` Proxy Safe):** `page/index.html` embeds its bundled CSS and JS inline with build-time `</style` / `</script` escaping so the extension runs behind cookie-authenticated proxies like Coder (`share = "owner"`, `SameSite=Lax`) without requiring `allow-same-origin` or weakened proxy cookie settings.
- **No Chat Transcript Access:** `openchamber-whiteboard` intentionally never requests OpenChamber's `transcript` or `conversation` capabilities (as a deliberate known limitation, Small Model **Quick Draft** only reads `git diff` and does not populate decisions). Optional **Live Loop** decision tracking uses `contributes.instructions` scoped strictly to the active workspace directory only while enabled by the user.

## Verifying Release Artifacts

Release ZIP archives (starting with `v0.4.2`) include GitHub SLSA Build Provenance attestations signed via Sigstore alongside `SHA256SUMS.txt`. You can verify any downloaded release ZIP with the GitHub CLI and `shasum`:

```bash
gh attestation verify openchamber-whiteboard-vX.Y.Z.zip -R KoriSeng/openchamber-whiteboard
shasum -a 256 -c SHA256SUMS.txt
```
