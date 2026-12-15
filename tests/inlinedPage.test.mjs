import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');

describe('Self-contained inlined page/index.html (Coder SameSite=Lax proxy safe)', () => {
  it('inlines all CSS and JS with zero external subresource links and proper tag escaping', () => {
    const pageDir = path.join(ROOT, 'page');
    const htmlPath = path.join(pageDir, 'index.html');
    assert.ok(fs.existsSync(htmlPath), 'page/index.html must exist');

    const html = fs.readFileSync(htmlPath, 'utf8');

    // No external script src or link href subresources (which fail under opaque sandboxed origins behind SameSite=Lax proxies)
    assert.equal(/<script[^>]*\ssrc=/i.test(html), false);
    assert.equal(/<link[^>]*\shref=/i.test(html), false);

    // Must contain bundled React Flow styles and Whiteboard UI bundle
    assert.ok(html.includes('.react-flow'));
    assert.ok(html.includes('Whiteboard Review'));

    // Proper </script> escaping means exactly one closing </script> tag at EOF and zero inside the bundle
    const closeScripts = html.match(/<\/script>/gi) ?? [];
    assert.equal(closeScripts.length, 1);
    const bodyIdx = html.indexOf('<script>');
    assert.ok(bodyIdx > 0);
    assert.equal(html.indexOf('</script>'), html.lastIndexOf('</script>'));
    assert.ok(html.lastIndexOf('</script>') > bodyIdx);

    // No stale external page bundles left alongside index.html
    assert.equal(fs.existsSync(path.join(pageDir, 'main.js')), false);
    assert.equal(fs.existsSync(path.join(pageDir, 'main.css')), false);
  });
});
