## Summary

<!-- Describe what this PR changes and why. Link any related issue (`Closes #...`). -->

## Verification Checklist

- [ ] `npm run typecheck` passes with 0 errors
- [ ] `npm run build` executed and updated pre-bundled artifacts (`panel/`, `page/`, `service/`, `plugin/`) are committed
- [ ] `npm run check` passes (`Package is ready to add in Settings → Extensions.`)
- [ ] `npm test` passes with 0 failures
- [ ] `npm run notices` run if runtime dependencies changed (`THIRD_PARTY_NOTICES.md` updated)
- [ ] Tested inside OpenChamber UI (if UI/extension manifest changed)
